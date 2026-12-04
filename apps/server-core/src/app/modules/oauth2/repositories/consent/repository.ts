/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Consent } from '@authup/core-kit';
import { isUUID } from '@authup/kit';
import type { IQuery } from '@rapiq/core';
import { EntityType, IdentityType } from '@authup/core-kit';
import type { EntityRepositoryFindManyResult } from '@authup/server-kit';
import { buildRecordTag, buildScopedTag } from '@rapiq/cache';
import type { DataSource, Repository } from 'typeorm';
import type { IQueryCache } from '../../../database/cache/index.ts';
import { QUERY_CACHE_SCOPED_VALUE_NORMALIZER } from '../../../database/cache/index.ts';
import { applyQuery, fetchMany } from '../../../database/repositories/query.ts';
import { ConsentEntity } from '../../../../../adapters/database/domains/index.ts';
import { isDatabaseUniqueViolationError } from 'typeorm-extension';
import type {
    ConsentFindManyOptions,
    ConsentOwner,
    IConsentRepository,
} from '../../../../../core/index.ts';
import { applyRealmScopeSelect } from '../../../database/repositories/helpers.ts';

export class ConsentRepositoryAdapter implements IConsentRepository {
    protected repository: Repository<ConsentEntity>;

    protected cache: IQueryCache;

    constructor(dataSource: DataSource, cache: IQueryCache) {
        this.repository = dataSource.getRepository(ConsentEntity);
        this.cache = cache;
    }

    async findMany(
        query: IQuery,
        options: ConsentFindManyOptions = {},
    ): Promise<EntityRepositoryFindManyResult<Consent>> {
        const qb = this.repository.createQueryBuilder('consent');

        const { pagination, hydrate } = applyQuery(qb, query);

        applyRealmScopeSelect(qb, 'consent', ['sub', 'subKind']);

        // Always expose only a client SUMMARY (id / name / displayName /
        // builtIn / baseUrl), NEVER the full ClientEntity: redirectUri +
        // post-logout patterns are the trusted-origin set, and grantTypes,
        // backchannelLogoutUri, the secret-storage flags and accessPolicyId
        // are admin-only configuration. `client` is deliberately absent from
        // relations.allowed so a raw ?include=client cannot force the
        // full-column join; the self-service Applications page still gets
        // the display name and the home link from this fixed projection.
        qb.leftJoin('consent.client', 'client')
            .addSelect([
                'client.id',
                'client.name',
                'client.displayName',
                'client.builtIn',
                'client.baseUrl',
            ]);

        if (options.owner) {
            // mandatory constraint — not overridable by a rapiq filter
            qb.andWhere('consent.sub = :ownerSub AND consent.subKind = :ownerSubKind', {
                ownerSub: options.owner.sub,
                ownerSubKind: options.owner.subKind,
            });
        }

        if (options.realmId) {
            // nested `/realms/:realmId/consents` mount — mandatory constraint,
            // not overridable by a rapiq filter
            qb.andWhere('consent.realmId = :realmId', { realmId: options.realmId });
        }

        const { data: entities, total } = await fetchMany(qb, query, hydrate);

        return {
            data: entities,
            meta: {
                total,
                ...pagination,
            },
        };
    }

    async findOneById(id: string): Promise<Consent | null> {
        if (!isUUID(id)) {
            return null;
        }

        return this.repository.findOneBy({ id });
    }

    async findAllBySubjectClient(input: string, owner: ConsentOwner): Promise<Consent[]> {
        // one spelling for the key, the query and the tag: the writer bumps the normalized value.
        const clientId = input.toLowerCase();

        return this.cache.remember(
            `consent/${clientId}/${owner.subKind}/${owner.sub}`,
            (rows) => [
                buildScopedTag(
                    EntityType.CONSENT,
                    'clientId',
                    QUERY_CACHE_SCOPED_VALUE_NORMALIZER(EntityType.CONSENT, 'clientId', clientId),
                ),
                ...rows.map((row) => buildRecordTag(EntityType.CONSENT, row.id)),
            ],
            () => this.repository.createQueryBuilder('consent')
                .where('consent.clientId = :clientId AND consent.sub = :sub AND consent.subKind = :subKind', {
                    clientId,
                    sub: owner.sub,
                    subKind: owner.subKind,
                })
                .getMany(),
        );
    }

    async insertMissing(input: {
        clientId: string,
        realmId: string,
        owner: ConsentOwner,
        scopes: string[]
    }): Promise<void> {
        // uncached read — the diff must see the latest rows, and the covering
        // cache entry must not be refreshed on the write path.
        const existing = await this.repository.createQueryBuilder('consent')
            .where('consent.clientId = :clientId AND consent.sub = :sub AND consent.subKind = :subKind', {
                clientId: input.clientId,
                sub: input.owner.sub,
                subKind: input.owner.subKind,
            })
            .getMany();

        const existingTokens = new Set(existing.map((row) => row.scope));
        const missing = input.scopes.filter((token) => !existingTokens.has(token));

        // save-per-row (never a raw qb insert): entity-manager saves fire the
        // ConsentEntitySubscriber — covering-cache invalidation, realtime
        // destinations and audit mirroring depend on it. A duplicate-key
        // violation is the benign race outcome under the unique index.
        // Set the userId FK only when the subject is a user, so a user
        // deletion cascade-drops its consent rows; non-user subjects leave it
        // null (the row is still cleaned up when its client/realm is deleted).
        const userId = input.owner.subKind === IdentityType.USER ?
            input.owner.sub :
            null;

        for (const scope of missing) {
            const entity = this.repository.create({
                clientId: input.clientId,
                realmId: input.realmId,
                userId,
                sub: input.owner.sub,
                subKind: input.owner.subKind,
                scope,
                expiresAt: null,
            });

            try {
                await this.repository.save(entity);
            } catch (e) {
                if (!isDatabaseUniqueViolationError(e)) {
                    throw e;
                }
            }
        }
    }

    async remove(entity: Consent): Promise<void> {
        await this.repository.remove(entity as ConsentEntity);
    }
}
