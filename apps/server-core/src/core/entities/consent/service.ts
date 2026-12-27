/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    BuiltInPolicyType,
    appendQueryConditions,
    compileQueryReach,
    evaluateRecord,
    isPermissionAttributesError,
    omitRecordAttributes,
    reachesRecord,
} from '@authup/access';
import {
    and,
    eq,
    inArray,
    or,
} from '@rapiq/core';
import { EntityNotFoundError } from '@authup/errors';
import { PermissionName } from '@authup/core-kit';
import type { Consent } from '@authup/core-kit';
import { unwrapOAuth2Scope } from '@authup/specs';
import { AbstractEntityService } from '@authup/server-kit';
import type { ActorContext } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';
import {
    CONSENT_SCOPE_MAX_LENGTH,
} from './types.ts';
import type {
    ConsentCoveringInput,
    ConsentRecordInput,
    ConsentServiceReadOptions,
    IConsentRepository,
    IConsentService,
} from './types.ts';
import {
    decodeQuery,
    readRecordAttributeNames,
    readRequestAttributeNames,
    trimReachCheckFields,
    widenSparseRootProjection,
} from '../../query/index.ts';
import { consentSchema } from './schema.ts';

export type ConsentServiceContext = {
    repository: IConsentRepository,
};

export class ConsentService extends AbstractEntityService implements IConsentService {
    protected repository: IConsentRepository;

    constructor(ctx: ConsentServiceContext) {
        super();
        this.repository = ctx.repository;
    }

    protected isOwnedBy(consent: Consent, actor: ActorContext): boolean {
        return this.mayActOnOwnAccount(actor) &&
            !!actor.identity &&
            consent.sub === actor.identity.data.id &&
            consent.subKind === actor.identity.type;
    }

    protected normalizeScopeTokens(scope: string | string[] | null): string[] {
        const tokens = unwrapOAuth2Scope(scope ?? [])
            // Drop empty tokens and any token that does not fit the scope
            // column (varchar 128). An over-long token — only reachable via a
            // non-standard scope riding the `global` verifier bypass — is
            // simply not persisted (never remembered), rather than aborting
            // the whole write and losing the sibling tokens ordered after it.
            .filter((token) => token.length > 0 && token.length <= CONSENT_SCOPE_MAX_LENGTH);

        return Array.from(new Set(tokens));
    }

    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
        options: ConsentServiceReadOptions = {},
    ): Promise<EntityRepositoryFindManyResult<Consent>> {
        const parsed = await decodeQuery(query, { schema: consentSchema, actor });

        let canReadAll = true;

        try {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.CONSENT_READ });
        } catch (e) {
            if (!this.mayActOnOwnAccount(actor)) {
                throw e;
            }

            canReadAll = false;
        }

        if (!canReadAll) {
            // self-service: only the actor's own consents
            return this.repository.findMany(parsed, {
                owner: {
                    sub: actor.identity!.data.id,
                    subKind: actor.identity!.type,
                },
                ...(options.realmId ? { realmId: options.realmId } : {}),
            });
        }

        const ownership = actor.identity && this.mayActOnOwnAccount(actor) ?
            and(eq('sub', actor.identity.data.id), eq('subKind', actor.identity.type)) :
            null;

        // Compile CONSENT_READ into a row condition (#3286 phase 3). Own rows are
        // always readable, so ownership composes as an OR-alternative — the whole
        // gate runs as WHERE and pagination/totals stay exact. A non-expressible
        // policy falls back to the per-row loop below.
        const compiled = await compileQueryReach(
            parsed,
            actor.permissionEvaluator,
            { name: PermissionName.CONSENT_READ },
        );

        if (compiled.verdict !== 'post') {
            let scoped = parsed;

            if (compiled.verdict === 'deny') {
                scoped = appendQueryConditions(parsed, ownership ?? inArray('id', []));
            } else if (compiled.verdict === 'conditional') {
                scoped = appendQueryConditions(
                    parsed,
                    ownership ? or(ownership, compiled.condition) : compiled.condition,
                );
            }

            return this.repository.findMany(scoped, { ...(options.realmId ? { realmId: options.realmId } : {}) });
        }

        // the rows are evaluated one by one, each on its whole default row
        const widened = widenSparseRootProjection(parsed, consentSchema, ['realmId', 'sub', 'subKind']);
        const { data: entities, meta } = await this.repository.findMany(widened, { ...(options.realmId ? { realmId: options.realmId } : {}) });

        const data: Consent[] = [];

        for (const entity of entities) {
            if (this.isOwnedBy(entity, actor)) {
                data.push(entity);

                continue;
            }

            const reached = await reachesRecord(actor.permissionEvaluator, {
                name: PermissionName.CONSENT_READ,
                realm: entity.realmId,
                data: {
                    [BuiltInPolicyType.ATTRIBUTES]: entity,
                    [BuiltInPolicyType.ATTRIBUTE_NAMES]: readRequestAttributeNames(entity, consentSchema, widened),
                },
            });

            if (!reached) {
                continue;
            }

            data.push(entity);
        }

        trimReachCheckFields(data, widened);

        return {
            data,
            meta,
        };
    }

    async getOne(id: string, actor: ActorContext, options: ConsentServiceReadOptions = {}): Promise<Consent> {
        let entity = await this.repository.findOneById(id);

        if (!entity || (options.realmId && entity.realmId !== options.realmId)) {
            // A realm mismatch on the nested mount fails as not-found (no
            // cross-realm existence oracle).
            throw new EntityNotFoundError();
        }

        if (!this.isOwnedBy(entity, actor)) {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.CONSENT_READ });

            try {
                await evaluateRecord(actor.permissionEvaluator, {
                    name: PermissionName.CONSENT_READ,
                    realm: entity.realmId,
                    data: {
                        [BuiltInPolicyType.ATTRIBUTES]: entity,
                        [BuiltInPolicyType.ATTRIBUTE_NAMES]: readRecordAttributeNames(entity, consentSchema),
                    },
                });
            } catch (e) {
                if (!isPermissionAttributesError(e)) {
                    throw e;
                }

                entity = omitRecordAttributes(entity, e.names);
            }
        }

        return entity;
    }

    async delete(id: string, actor: ActorContext, options: ConsentServiceReadOptions = {}): Promise<Consent> {
        const entity = await this.repository.findOneById(id);

        if (!entity || (options.realmId && entity.realmId !== options.realmId)) {
            throw new EntityNotFoundError();
        }

        if (!this.isOwnedBy(entity, actor)) {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.CONSENT_DELETE });
            await evaluateRecord(actor.permissionEvaluator, {
                name: PermissionName.CONSENT_DELETE,
                realm: entity.realmId,
                data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
            });
        }

        const { id: entityId } = entity;

        await this.repository.remove(entity);
        entity.id = entityId;

        return entity;
    }

    async record(input: ConsentRecordInput): Promise<void> {
        const tokens = this.normalizeScopeTokens(input.scope);

        if (tokens.length === 0) {
            return;
        }

        await this.repository.insertMissing({
            clientId: input.clientId,
            realmId: input.realmId,
            owner: input.owner,
            scopes: tokens,
        });
    }

    async isCovering(input: ConsentCoveringInput): Promise<boolean> {
        const tokens = this.normalizeScopeTokens(input.scope);

        if (tokens.length === 0) {
            return true;
        }

        const rows = await this.repository.findAllBySubjectClient(input.clientId, input.owner);
        const now = new Date().toISOString();

        return tokens.every((token) => rows.some(
            (row) => row.scope === token &&
                (row.expiresAt === null || row.expiresAt > now),
        ));
    }
}
