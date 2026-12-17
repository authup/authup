/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ReadScope } from '@authup/access';
import {
    BuiltInPolicyType,
    appendQueryConditions,
    evaluateRecord,
    evaluateRecordOneOf,
    reachesRecordOneOf,
    scopeReadQuery,
} from '@authup/access';
import { eq } from '@rapiq/core';
import type { IQuery } from '@rapiq/core';
import type { TrustAnchor } from '@authup/core-kit';
import {
    EntityType,
    EventName,
    EventScope,
    PermissionName,
    TrustAnchorValidator,
} from '@authup/core-kit';
import { EntityConflictError, EntityNotFoundError, ValidationError } from '@authup/errors';
import { ValidatorGroup } from '@authup/kit';
import type { ActorContext, EntityRepositoryFindManyResult } from '@authup/server-kit';
import {
    AbstractEntityService,
    assertRowUnchanged,
    retryOnStaleRow,
} from '@authup/server-kit';
import { buildEntityDiff } from '../event/index.ts';
import type { EventRequestContext, IEventService } from '../event/index.ts';
import { parseCertificateChain } from '../../key/index.ts';
import type {
    ITrustAnchorRepository,
    ITrustAnchorService,
    TrustAnchorServiceReadOptions,
} from './types.ts';
import {
    decodeQuery,
    readResponseAttributeNames,
    trimReachCheckFields,
    widenToSchema,
} from '../../query/index.ts';
import { assertTokenExchangeAuthority } from '../client-token-exchange-capability/helpers.ts';
import type { IClientTokenExchangeCapabilityRepository } from '../client-token-exchange-capability/types.ts';
import { trustAnchorSchema } from './schema.ts';
import type { RealmReadOptions } from '../realm/types.ts';

export type TrustAnchorServiceContext = {
    repository: ITrustAnchorRepository,
    tokenExchangeCapabilityRepository: Pick<IClientTokenExchangeCapabilityRepository, 'findManyBy'>,
    eventService?: IEventService,
    requestContext?: () => EventRequestContext | undefined,
};

const PERMISSION_NAMES = [
    PermissionName.KEY_READ,
    PermissionName.KEY_UPDATE,
    PermissionName.KEY_DELETE,
];

export class TrustAnchorService extends AbstractEntityService implements ITrustAnchorService {
    protected repository: ITrustAnchorRepository;

    protected tokenExchangeCapabilityRepository: Pick<IClientTokenExchangeCapabilityRepository, 'findManyBy'>;

    protected validator: TrustAnchorValidator;

    protected eventService?: IEventService;

    protected requestContext?: () => EventRequestContext | undefined;

    constructor(ctx: TrustAnchorServiceContext) {
        super();
        this.repository = ctx.repository;
        this.tokenExchangeCapabilityRepository = ctx.tokenExchangeCapabilityRepository;
        this.validator = new TrustAnchorValidator();
        this.eventService = ctx.eventService;
        this.requestContext = ctx.requestContext;
    }

    async scopeRead(query: IQuery, actor: ActorContext): Promise<ReadScope> {
        return scopeReadQuery(query, actor.permissionEvaluator, { names: PERMISSION_NAMES, widen: widenToSchema(trustAnchorSchema) });
    }

    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
        options: TrustAnchorServiceReadOptions = {},
    ): Promise<EntityRepositoryFindManyResult<TrustAnchor>> {
        let parsed = await decodeQuery(query, { schema: trustAnchorSchema, actor });

        if (options.realmId) {
            parsed = appendQueryConditions(parsed, eq('realmId', options.realmId));
        }

        // the list's gate, shared with the entity's statistic (scopeRead):
        // a reach that lowers runs as WHERE, so pagination and totals stay
        // exact; a non-expressible policy falls back to the per-row loop below
        const scope = await this.scopeRead(parsed, actor);
        const { data: entities, meta } = await this.repository.findMany(scope.query);

        if (!scope.post) {
            return { data: entities, meta };
        }

        const data: TrustAnchor[] = [];

        for (const entity of entities) {
            const reached = await reachesRecordOneOf(actor.permissionEvaluator, {
                name: PERMISSION_NAMES,
                realm: entity.realmId,
                data: {
                    [BuiltInPolicyType.ATTRIBUTES]: entity,
                    [BuiltInPolicyType.ATTRIBUTE_NAMES]: readResponseAttributeNames(entity, scope.query),
                },
            });

            if (!reached) {
                continue;
            }

            data.push(entity);
        }

        trimReachCheckFields(data, scope.query);

        return {
            data,
            meta,
        };
    }

    async getOne(
        idOrName: string,
        actor: ActorContext,
        options?: RealmReadOptions,
    ): Promise<TrustAnchor> {
        await actor.permissionEvaluator.preEvaluateOneOf({ name: PERMISSION_NAMES });

        const entity = await this.repository.findOneByIdOrName(idOrName, options);

        if (!entity) {
            throw new EntityNotFoundError();
        }

        await evaluateRecordOneOf(actor.permissionEvaluator, {
            name: PERMISSION_NAMES,
            realm: entity.realmId,
            data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
        });

        return entity;
    }

    async create(
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<TrustAnchor> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.KEY_CREATE });

        const validated = await this.validator.run(data, { group: ValidatorGroup.CREATE });

        if (!validated.realmId && actor.identity) {
            const actorRealmId = this.getActorRealmId(actor);

            if (actorRealmId) {
                validated.realmId = actorRealmId;
            }
        }

        if (!validated.realmId) {
            throw new ValidationError('A realm must be specified.');
        }

        await this.repository.validateJoinColumns(validated);

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.KEY_CREATE,
            realm: validated.realmId,
            data: { [BuiltInPolicyType.ATTRIBUTES]: validated },
        });

        await this.assertTokenExchangeAuthority(validated.realmId, actor);

        await this.repository.checkUniqueness(validated);

        const chain = parseCertificateChain(validated.certificate as string);

        if (!chain[0] || !chain[0].ca) {
            throw new ValidationError('A trust anchor must contain a CA certificate.');
        }

        if (typeof validated.enabled !== 'boolean') {
            validated.enabled = true;
        }

        let entity = this.repository.create(validated);

        entity = await this.repository.save(entity);

        await this.recordEvent(EventName.CREATED, entity, actor);

        return entity;
    }

    async update(
        idOrName: string,
        data: Record<string, any>,
        actor: ActorContext,
        options?: RealmReadOptions,
    ): Promise<TrustAnchor> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.KEY_UPDATE });

        let entity = await this.repository.findOneByIdOrName(idOrName, options);

        if (!entity) {
            throw new EntityNotFoundError();
        }

        const validated = await this.validator.run(data, { group: ValidatorGroup.UPDATE });

        const { id } = entity;

        let previous = this.pickAuditFields(entity);

        // The write refuses a row that moved since its authorization, or an
        // echoed `enabled` would undo a disable that landed in between.
        entity = await retryOnStaleRow({
            row: entity,
            reread: () => this.repository.findOneBy({ id }),
        }, async (stored) => {
            const before = { ...stored };

            await this.evaluateUpdate(
                actor,
                PermissionName.KEY_UPDATE,
                before,
                { ...before, ...validated },
                { realm: (row) => row.realmId },
            );

            // Only turning an anchor on trusts anything new: its certificate
            // is immutable, and the console echoes `enabled` on every save.
            if (validated.enabled === true && !before.enabled) {
                await this.assertTokenExchangeAuthority(before.realmId, actor);
            }

            if (validated.name && validated.name !== before.name) {
                await this.repository.checkUniqueness({
                    name: validated.name,
                    realmId: before.realmId,
                }, before);
            }

            previous = this.pickAuditFields(before);

            return this.repository.transaction(async (repository) => {
                const current = await repository.findOneBy({ id });

                if (!current) {
                    throw new EntityNotFoundError();
                }

                assertRowUnchanged(before, current);

                return repository.save(repository.merge(current, validated));
            });
        });

        const diff = buildEntityDiff(this.pickAuditFields(entity), previous);

        await this.recordEvent(EventName.UPDATED, entity, actor, { ...(Object.keys(diff).length > 0 ? { diff } : {}) });

        return entity;
    }

    async delete(
        id: string,
        actor: ActorContext,
    ): Promise<TrustAnchor> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.KEY_DELETE });

        const entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        const { id: entityId } = entity;

        const deleted = await retryOnStaleRow({
            row: entity,
            reread: () => this.repository.findOneBy({ id: entityId }),
        }, async (stored) => {
            const before = { ...stored };

            await evaluateRecord(actor.permissionEvaluator, {
                name: PermissionName.KEY_DELETE,
                realm: before.realmId,
                data: { [BuiltInPolicyType.ATTRIBUTES]: before },
            });

            await this.repository.transaction(async (repository) => {
                const current = await repository.findOneBy({ id: entityId });

                if (!current) {
                    throw new EntityNotFoundError();
                }

                assertRowUnchanged(before, current);

                // Creating an identity takes the lock held here, so none can
                // be added between the count and the cascade.
                const uses = await repository.countUses(entityId);

                if (uses > 0) {
                    throw new EntityConflictError(`The trust anchor is still in use (${uses} reference${uses === 1 ? '' : 's'}).`);
                }

                await repository.remove(current);
            });

            return stored;
        });

        await this.recordEvent(EventName.DELETED, deleted, actor);

        return deleted;
    }

    // ------------------------------------------------------------------

    /**
     * An anchor vouches for a certificate naming any client of its realm, so
     * trusting one more CA is taking over the realm's `tls` exchange clients.
     */
    protected async assertTokenExchangeAuthority(realmId: string, actor: ActorContext): Promise<void> {
        await assertTokenExchangeAuthority(
            actor,
            await this.tokenExchangeCapabilityRepository.findManyBy({ realmId }),
        );
    }

    /**
     * Metadata-only audit trail for trust-anchor lifecycle operations
     * (issue #3269) — trust anchors have no entity subscriber, so the
     * security-relevant mutations (an enabled CA anchor turns on mTLS client
     * auth for a realm) are recorded explicitly. The payload never carries
     * certificate bytes.
     */
    protected async recordEvent(
        name: `${EventName}`,
        entity: TrustAnchor,
        actor: ActorContext,
        data: Record<string, any> = {},
    ): Promise<void> {
        const requestContext = this.requestContext ?
            this.requestContext() :
            undefined;

        await this.eventService?.record({
            scope: EventScope.ENTITY,
            name,
            refType: EntityType.TRUST_ANCHOR,
            refId: entity.id,
            references: [],
            realmId: entity.realmId ?? null,
            actorType: actor.identity?.type ?? null,
            actorId: actor.identity?.data.id ?? null,
            actorName: actor.identity?.data.name ?? null,
            sessionId: requestContext?.sessionId ?? null,
            requestPath: requestContext?.requestPath ?? null,
            requestMethod: requestContext?.requestMethod ?? null,
            requestIpAddress: requestContext?.requestIpAddress ?? null,
            requestUserAgent: requestContext?.requestUserAgent ?? null,
            data: {
                name: entity.name,
                enabled: entity.enabled,
                ...data,
            },
        });
    }

    protected pickAuditFields(entity: TrustAnchor): Record<string, any> {
        return {
            name: entity.name,
            enabled: entity.enabled,
        };
    }
}
