/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { SystemPolicyName } from '@authup/core-kit';
import { ValidationError } from '@authup/errors';
import type { Policy } from '@authup/core-kit';
import type { IPermissionPolicyRepository } from '../../../entities/permission-policy/types.ts';
import type { IPolicyRepository } from '../../../entities/index.ts';
import type { IPathRepository } from '../../../entities/path/types.ts';
import { POLICY_KEYS } from '../../../entities/policy/attributes-validator.ts';
import { assertPolicyTreeOwner } from '../../../entities/policy/ownership.ts';
import { assertPolicyResource } from '../../../entities/policy/resource.ts';
import type { PolicyProvisioningEntity } from '../../entities/policy/index.ts';
import { BaseProvisioningSynchronizer } from '../base.ts';
import { resolveRelationPath } from '../path/relation.ts';
import type { PolicyProvisioningSynchronizerContext } from './types.ts';

export class PolicyProvisioningSynchronizer extends BaseProvisioningSynchronizer<PolicyProvisioningEntity> {
    protected repository: IPolicyRepository;

    protected permissionPolicyRepository: IPermissionPolicyRepository;

    protected pathRepository?: IPathRepository;

    constructor(ctx: PolicyProvisioningSynchronizerContext) {
        super();

        this.repository = ctx.repository;
        this.permissionPolicyRepository = ctx.permissionPolicyRepository;
        this.pathRepository = ctx.pathRepository;
    }

    async synchronizeMany(input: PolicyProvisioningEntity[]): Promise<PolicyProvisioningEntity[]> {
        // a client's policies are declared under its client entry, which
        // stamps the owner; a top-level one is global
        const owned = input.find((entity) => !!entity.attributes.clientId);

        if (owned) {
            throw new ValidationError(
                `The top-level policy ${owned.attributes.name} must not name a client: declare it under the client entry.`,
            );
        }

        const output = await super.synchronizeMany(input);

        // Prune stale TOP-LEVEL built-in system policies (e.g. a system policy removed
        // from the source). cleanupStaleChildren handles removed CHILDREN of a synced
        // parent; this is its top-level counterpart so the provisioner — not a migration
        // — owns the policy-graph shape. Realm-scoped (realmId != null) policies are out
        // of scope. Safe: the only caller passes the complete global top-level set.
        await this.cleanupStaleTopLevel(input.map((entity) => entity.attributes.name));

        return output;
    }

    /**
     * Realm- and client-owned policies. Never prunes: the top-level cleanup
     * assumes it is handed the complete global set.
     */
    async synchronizeOwned(input: PolicyProvisioningEntity[]): Promise<PolicyProvisioningEntity[]> {
        const output: PolicyProvisioningEntity[] = [];

        for (const entity of input) {
            output.push(await this.synchronize(entity));
        }

        return output;
    }

    async synchronize(input: PolicyProvisioningEntity): Promise<PolicyProvisioningEntity> {
        this.canonicalizeName(input.attributes);

        let entity = await this.repository.findOneBy({
            name: input.attributes.name,
            realmId: input.attributes.realmId || null,
            clientId: input.attributes.clientId || null,
        });

        if (input.attributes.parentId) {
            const parent = await this.repository.findOneById(input.attributes.parentId);

            if (parent) {
                assertPolicyTreeOwner(parent, { clientId: input.attributes.clientId ?? null });
            }
        }

        // an option never reaches a column of the policy
        const options = Object.fromEntries(
            Object.entries(input.extraAttributes || {})
                .filter(([key]) => !POLICY_KEYS.has(key)),
        );

        // checked on the merged declaration, the set that is stored
        // the api trims it too: a padded name would skip the check
        if (typeof options.resource === 'string') {
            options.resource = options.resource.trim();
        }

        assertPolicyResource(input.attributes.type, options);

        // Left out of the write when no folder is declared, so that a policy
        // filed by hand stays where it is.
        const pathId = await resolveRelationPath(
            this.pathRepository,
            input.relations,
            input.attributes.realmId || null,
        );
        const filing: Partial<Policy> = pathId ? { pathId } : {};

        if (entity) {
            // Only assign `invert` when the source declares it explicitly.
            // TypeORM's `merge` is a plain assign and would otherwise clobber
            // an existing flag with `undefined` (turning `invert: true` into
            // `null`/`false` on every reprovisioning pass).
            const mergeData: Partial<Policy> = {
                type: input.attributes.type,
                builtIn: input.attributes.builtIn,
                parentId: input.attributes.parentId,
                parent: input.attributes.parent,
                ...filing,
            };

            if (typeof input.attributes.invert !== 'undefined') {
                mergeData.invert = input.attributes.invert;
            }

            // the declared options replace the stored ones
            entity = this.repository.merge(entity, { ...options, ...mergeData });
            await this.repository.save(entity);
        } else {
            entity = this.repository.create({
                ...options,
                ...input.attributes,
                ...filing,
            });
            await this.repository.save(entity);
        }

        await this.synchronizeChildren(entity, input.children || []);

        return {
            ...input,
            attributes: entity,
        };
    }

    private async synchronizeChildren(
        parent: Policy,
        children: PolicyProvisioningEntity[] = [],
    ): Promise<void> {
        const parentId = parent.id;

        await children.reduce(async (prev, child) => {
            await prev;
            child.attributes.clientId = parent.clientId ?? null;
            child.attributes.realmId = parent.realmId ?? null;
            child.attributes.parentId = parentId;
            child.attributes.parent = { id: parentId } as any;
            await this.synchronize(child);
        }, Promise.resolve());

        // derived AFTER synchronize() so the names are canonicalized —
        // a pre-sync snapshot would misidentify mixed-case children as stale
        const declaredNames = children.map((c) => c.attributes.name);

        await this.cleanupStaleChildren(parentId, declaredNames);
    }

    private async cleanupStaleChildren(
        parentId: string,
        declaredNames: (string | undefined)[],
    ): Promise<void> {
        const existingChildren = await this.repository.findManyBy({ parentId });

        const staleChildren = existingChildren.filter(
            (child) => !declaredNames.includes(child.name),
        );

        await staleChildren.reduce(async (prev, child) => {
            await prev;
            await this.cleanupStaleChild(child);
        }, Promise.resolve());
    }

    private async cleanupStaleTopLevel(declaredNames: (string | undefined)[]): Promise<void> {
        // Sentinel guard: only prune when the authoritative system source is present.
        // `system.default` is always declared by DefaultProvisioningSource; if it is
        // absent the caller passed a partial/non-system set (e.g. a file-only source via a
        // bare ProvisionerModule), so pruning would wrongly delete real system policies.
        if (!declaredNames.includes(SystemPolicyName.DEFAULT)) {
            return;
        }

        const existing = await this.repository.findManyBy({
            parentId: null,
            realmId: null,
            builtIn: true,
        });

        const stale = existing.filter((policy) => !declaredNames.includes(policy.name));

        await stale.reduce(async (prev, policy) => {
            await prev;
            await this.cleanupStaleChild(policy);
        }, Promise.resolve());
    }

    private async cleanupStaleChild(stale: Policy): Promise<void> {
        // read with its options, which the detaching save would otherwise drop
        const child = await this.repository.findOneById(stale.id) ?? stale;

        const referencingJunctions = await this.permissionPolicyRepository.findManyBy({ policyId: child.id });
        const descendants = await this.repository.findDescendants(child);
        const uses = await this.repository.countUses([child, ...descendants].map((policy) => policy.id));

        if (uses === 0 && referencingJunctions.length === 0) {
            await this.repository.deleteFromTree(child);
        } else {
            const detached = this.repository.merge(child, {
                parentId: null,
                parent: null,
                builtIn: false,
            });

            await this.repository.save(detached);
        }
    }
}
