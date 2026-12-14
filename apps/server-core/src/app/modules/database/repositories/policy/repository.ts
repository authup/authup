/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Policy, Realm } from '@authup/core-kit';
import type { Repository } from 'typeorm';
import { In } from 'typeorm';
import type { IPolicyRepository } from '../../../../../core/index.ts';
import {
    ClientEntity,
    ClientPermissionEntity,
    PermissionPolicyEntity,
    PolicyEntity,
    RealmEntity,
    RolePermissionEntity,
    UserPermissionEntity,
} from '../../../../../adapters/database/domains/index.ts';
import { isRowLockSupported } from 'typeorm-extension';
import { POLICY_ATTRIBUTE_STORE, carryAttributeStoreKeys, saveWithAttributeStore } from '../attribute/store.ts';
import { EntityRepositoryAdapter, removeAuditedEntityDependents } from '../entity/index.ts';
import { createRealmNameResolver } from '../realm/repository.ts';
import { updateClosureTable } from './closure.ts';
import { PolicyRepository } from './tree.ts';

/**
 * Well below the 65535 bound parameters postgres allows per statement.
 */
const DESCENDANT_CHUNK_SIZE = 500;

export type PolicyRepositoryAdapterContext = {
    repository: PolicyRepository,
    realmRepository: Repository<Realm>,
};

export type PolicyRepositoryAdapterOptions = {
    lockRows?: boolean,
};

export class PolicyRepositoryAdapter extends EntityRepositoryAdapter<Policy, PolicyRepository> implements IPolicyRepository {
    constructor(ctx: PolicyRepositoryAdapterContext, options: PolicyRepositoryAdapterOptions = {}) {
        super(ctx.repository, {
            alias: 'policy',
            target: PolicyEntity,
            entity: 'policy',
            // the per-row realm gate reads `realmId` (issue #3574)
            realmRepository: createRealmNameResolver(ctx.realmRepository),
            lockRows: options.lockRows,
            attributes: POLICY_ATTRIBUTE_STORE,
        });
    }

    /**
     * A listed policy carries every option, like a policy read by id or name,
     * and so does every child an include loaded onto it.
     */
    protected override async extendMany(entities: Policy[]): Promise<void> {
        const nodes : Policy[] = [];
        const visit = (items: Policy[]) => {
            for (const item of items) {
                nodes.push(item);

                if (Array.isArray(item.children)) {
                    visit(item.children);
                }
            }
        };

        visit(entities);

        await this.hydrateKeyValues(nodes);
    }

    /**
     * typeorm builds each nested child from columns and relations alone:
     * the options of every node are carried over, not only the root's.
     */
    protected override carryAttributeStore(entity: Policy, data: Partial<Policy>): Policy {
        carryAttributeStoreKeys(this.repository.manager, POLICY_ATTRIBUTE_STORE, entity, data);

        if (Array.isArray(entity.children) && Array.isArray(data.children)) {
            for (const [i, child] of entity.children.entries()) {
                if (child && data.children[i]) {
                    this.carryAttributeStore(child, data.children[i]);
                }
            }
        }

        return entity;
    }

    /**
     * Every node of the tree is saved on its own with its options (REPLACE:
     * an option the node does not carry is deleted), never by cascade. On
     * mysql and postgres the tree is written in one transaction; on
     * better-sqlite3 node by node, since that driver shares one query runner.
     */
    override async save(entity: Policy): Promise<Policy> {
        const { manager } = this.repository;

        const write = async (repository: PolicyRepository) => {
            await this.saveNode(repository, entity);
            await updateClosureTable(repository, entity, repository.manager);
        };

        await this.persist(() => (manager.queryRunner?.isTransactionActive || !isRowLockSupported(manager) ?
            write(this.repository) :
            manager.transaction((transaction) => write(new PolicyRepository(transaction)))));

        return entity;
    }

    private async saveNode(repository: PolicyRepository, entity: Policy, parent?: Policy): Promise<void> {
        const { children } = entity;

        delete (entity as Partial<Policy>).children;

        try {
            if (parent) {
                entity.parent = parent;
                entity.parentId = parent.id;
            }

            await saveWithAttributeStore(repository, POLICY_ATTRIBUTE_STORE, entity, { replace: true });

            if (parent) {
                delete (entity as Partial<Policy>).parent;
            }

            if (Array.isArray(children)) {
                for (const child of children) {
                    await this.saveNode(repository, child, entity);
                }
            }
        } finally {
            if (typeof children !== 'undefined') {
                entity.children = children;
            }
        }
    }

    /**
     * Walks parent_id, the column the delete cascade follows, so the set is
     * exactly what a delete of the entity removes. Under a transaction()
     * repository the entity and every descendant are locked FOR UPDATE, never
     * FOR NO KEY UPDATE: the subtree is about to be deleted, and only the
     * exclusive lock blocks a child insert referencing one of its rows until
     * commit, which the cascade would otherwise remove unevaluated.
     */
    async findDescendantsTree(entity: Policy): Promise<Policy> {
        return this.repository.findDescendantsTree(entity);
    }

    async findDescendants(entity: Policy): Promise<Policy[]> {
        const output: Policy[] = [];
        const seen = new Set<string>([entity.id]);

        if (this.options.lockRows) {
            await this.repository.manager
                .getRepository(PolicyEntity)
                .createQueryBuilder('policy')
                .where('policy.id = :id', { id: entity.id })
                .setLock('pessimistic_write')
                .getOne();
        }

        let frontier = [entity.id];

        while (frontier.length > 0) {
            const next: string[] = [];

            for (let i = 0; i < frontier.length; i += DESCENDANT_CHUNK_SIZE) {
                const qb = this.repository.manager
                    .getRepository(PolicyEntity)
                    .createQueryBuilder('policy')
                    .where('policy.parentId IN (:...ids)', { ids: frontier.slice(i, i + DESCENDANT_CHUNK_SIZE) });

                if (this.options.lockRows) {
                    qb.setLock('pessimistic_write');
                }

                const children = (await qb.getMany()).filter((child) => !seen.has(child.id));

                for (const child of children) {
                    seen.add(child.id);
                    next.push(child.id);
                }

                output.push(...children);
            }

            frontier = next;
        }

        return output;
    }

    async countUses(ids: string[]): Promise<number> {
        const { manager } = this.repository;

        let total = 0;

        for (let i = 0; i < ids.length; i += DESCENDANT_CHUNK_SIZE) {
            const part = In(ids.slice(i, i + DESCENDANT_CHUNK_SIZE));

            const counts = await Promise.all([
                manager.getRepository(RolePermissionEntity).countBy({ policyId: part }),
                manager.getRepository(UserPermissionEntity).countBy({ policyId: part }),
                manager.getRepository(ClientPermissionEntity).countBy({ policyId: part }),
                manager.getRepository(PermissionPolicyEntity).countBy({ policyId: part }),
                manager.getRepository(ClientEntity).countBy({ accessPolicyId: part }),
            ]);

            total += counts.reduce((sum, count) => sum + count, 0);
        }

        return total;
    }

    /**
     * Removes the subtree deepest first, each policy after its own
     * dependents, so no row of it is left to the database cascade.
     */
    async deleteFromTree(entity: Policy): Promise<void> {
        const { manager } = this.repository;
        const treeRepository = manager.getTreeRepository(PolicyEntity);
        const descendants = await this.findDescendants(entity);

        for (const node of [...descendants].reverse().concat(entity)) {
            await removeAuditedEntityDependents(manager, PolicyEntity, node.id);
            await treeRepository.remove(node);
        }
    }

    async transaction<R>(fn: (repository: IPolicyRepository) => Promise<R>): Promise<R> {
        const dataSource = this.repository.manager.connection;

        if (!isRowLockSupported(dataSource)) {
            // better-sqlite3: no FOR UPDATE, and the driver shares one query
            // runner, so a transaction here would nest inside whatever else
            // runs on it (the removeGuarded rule)
            return fn(this);
        }

        return dataSource.transaction((manager) => fn(new PolicyRepositoryAdapter({
            repository: new PolicyRepository(manager),
            realmRepository: manager.getRepository(RealmEntity),
        }, { lockRows: true })));
    }
}
