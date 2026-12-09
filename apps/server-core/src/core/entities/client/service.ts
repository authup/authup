/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ReadScope } from '@authup/access';
import {
    BuiltInPolicyType,
    evaluateRecord,
    evaluateRecordOneOf,
    hasUnboundedReach,
    reachesRecordOneOf,
    scopeReadQuery,
} from '@authup/access';
import { OAuth2TokenGrant } from '@authup/specs';
import { ValidatorGroup, isPropertySet, isUUID } from '@authup/kit';
import { EntityNotFoundError, InternalError, ValidationError } from '@authup/errors';
import {
    CLIENT_RESERVED_NAMES,
    ClientAuthMethod,
    ClientSecretMode,
    ClientSecretRotateValidator,
    ClientValidator,
    EntityType,
    EventName,
    EventScope,
    PermissionName,
    getClientSecretMode,
} from '@authup/core-kit';
import type { Client } from '@authup/core-kit';
import type { ActorContext, EntityRepositoryFindManyResult  } from '@authup/server-kit';
import type { IRealmRepository } from '../realm/types.ts';
import type { IPathRepository } from '../path/types.ts';
import type { IPermissionRepository } from '../permission/types.ts';
import type { IPolicyRepository } from '../policy/types.ts';
import type { EventRequestContext, IEventService } from '../event/index.ts';
import {
    AbstractEntityService,
    assertRowUnchanged,
    retryOnStaleRow,
} from '@authup/server-kit';
import { ClientCredentialsService } from '../../authentication/credential/entities/client/module.ts';
import { isRealmCipherBlob, isRealmCipherBlobError } from '../../key/index.ts';
import type { IRealmCipher } from '../../key/index.ts';
import type { ClientSecretRotateResult, IClientRepository, IClientService } from './types.ts';
import { CLIENT_READ_PERMISSIONS } from './constants.ts';
import {
    decodeQuery,
    readResponseAttributeNames,
    redactUnreachedRelations,
    widenSparseRootProjection,
    widenToSchema,
} from '../../query/index.ts';
import { assertTokenExchangeAuthority } from '../client-token-exchange-capability/helpers.ts';
import type { IClientTokenExchangeCapabilityRepository } from '../client-token-exchange-capability/types.ts';
import { clientSchema } from './schema.ts';
import { isRealmReachable } from '../realm/helpers.ts';
import { assertPolicyReachableByOwner } from '../policy/ownership.ts';
import type { IQuery } from '@rapiq/core';
import type { ISessionManager } from '../../authentication/session/types.ts';
import { findOneByIdOrNameKey } from '../id-or-name.ts';

/**
 * What decides who can present a client at the token endpoint and whether it
 * may use the exchange grant there.
 */
const TOKEN_EXCHANGE_AUTHENTICATION_KEYS = [
    'authMethod',
    'grantTypes',
    'secret',
    'secretEncrypted',
    'secretHashed',
    'tokenBindingMethod',
] as const satisfies readonly (keyof Client)[];

export type ClientServiceContext = {
    repository: IClientRepository;
    realmRepository: IRealmRepository;
    /**
     * Required, so no wiring can leave a capability-bearing client's
     * authentication open to a plain client update.
     */
    tokenExchangeCapabilityRepository: Pick<IClientTokenExchangeCapabilityRepository, 'findManyBy'>;
    /**
     * Optional so a caller that never writes a `pathId` needs no folder
     * repository. A supplied `pathId` without it is refused, never accepted
     * unchecked.
     */
    pathRepository?: IPathRepository;
    /**
     * The realm cipher behind the encrypted storage mode. Without it that
     * mode is refused and an encrypted value is never revealed.
     */
    cipher?: IRealmCipher;
    eventService?: IEventService;
    requestContext?: () => EventRequestContext | undefined;
    /**
     * Ends the client's sessions when it is deactivated.
     */
    sessionManager?: ISessionManager;
    /**
     * With both, deleting a client removes the permissions and policy trees
     * it owns first, so the RESTRICT keys never trip.
     */
    permissionRepository?: IPermissionRepository;
    policyRepository?: IPolicyRepository;
};

export class ClientService extends AbstractEntityService implements IClientService {
    protected repository: IClientRepository;

    protected realmRepository: IRealmRepository;

    protected pathRepository?: IPathRepository;

    protected tokenExchangeCapabilityRepository: Pick<IClientTokenExchangeCapabilityRepository, 'findManyBy'>;

    protected validator: ClientValidator;

    protected secretValidator: ClientSecretRotateValidator;

    protected cipher?: IRealmCipher;

    protected eventService?: IEventService;

    protected requestContext?: () => EventRequestContext | undefined;

    protected sessionManager?: ISessionManager;

    protected permissionRepository?: IPermissionRepository;

    protected policyRepository?: IPolicyRepository;

    constructor(ctx: ClientServiceContext) {
        super();
        this.repository = ctx.repository;
        this.realmRepository = ctx.realmRepository;
        this.pathRepository = ctx.pathRepository;
        this.tokenExchangeCapabilityRepository = ctx.tokenExchangeCapabilityRepository;
        this.validator = new ClientValidator();
        this.secretValidator = new ClientSecretRotateValidator();
        this.cipher = ctx.cipher;
        this.eventService = ctx.eventService;
        this.requestContext = ctx.requestContext;
        this.sessionManager = ctx.sessionManager;
        this.permissionRepository = ctx.permissionRepository;
        this.policyRepository = ctx.policyRepository;
    }

    async scopeRead(query: IQuery, actor: ActorContext): Promise<ReadScope> {
        return scopeReadQuery(query, actor.permissionEvaluator, { names: CLIENT_READ_PERMISSIONS, widen: widenToSchema(clientSchema) });
    }

    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
    ): Promise<EntityRepositoryFindManyResult<Client>> {
        // Rows are narrowed to the actor's realm reach; the per-row `secret`
        // visibility gate lives on the client SCHEMA (`fields.validateMany`,
        // issue #3322), so it also covers the `include=client` paths served
        // by other services. An encrypted value that survived it is one the
        // reader may see.
        const scope = await this.scopeRead(
            await decodeQuery(query, { schema: clientSchema, actor }),
            actor,
        );
        const { data: entities, meta } = await this.repository.findMany(scope.query);

        let data = entities;

        if (scope.post) {
            data = [];

            for (const entity of entities) {
                const reached = await reachesRecordOneOf(actor.permissionEvaluator, {
                    name: CLIENT_READ_PERMISSIONS,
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
        }

        // before the trim: the secret is decrypted by the row's encryption
        // flag, which the read may carry only for the check
        await Promise.all(data.map((entity) => this.revealSecret(entity)));
        await redactUnreachedRelations(data, scope.query, clientSchema, actor);

        return { data, meta };
    }

    async getOne(
        idOrName: string,
        actor: ActorContext,
        query?: Record<string, any>,
        realmId?: string,
    ): Promise<Client> {
        let isMe = !!actor.identity &&
            actor.identity.type === 'client' &&
            (
                actor.identity.data.id === idOrName ||
                actor.identity.data.name === idOrName
            );

        if (!isMe) {
            await actor.permissionEvaluator.preEvaluateOneOf({ name: CLIENT_READ_PERMISSIONS });
        }

        // the record check below reads the whole default row, also when the
        // key turns out not to name the actor's own row
        const parsed = widenSparseRootProjection(
            await decodeQuery(query, {
                schema: clientSchema,
                parameters: ['fields', 'relations'],
                actor,
            }),
            clientSchema,
            ['realmId', 'id'],
        );
        const entity = await this.repository.findOne(idOrName, parsed, realmId);

        if (!entity) {
            throw new EntityNotFoundError();
        }

        if (isMe && actor.identity!.data.id !== entity.id) {
            isMe = false;
            await actor.permissionEvaluator.preEvaluateOneOf({ name: CLIENT_READ_PERMISSIONS });
        }

        // Every foreign read takes the reach evaluate, whatever the secret
        // projection: the row's configuration is realm-bound like its secret.
        if (!isMe) {
            await evaluateRecordOneOf(actor.permissionEvaluator, {
                name: CLIENT_READ_PERMISSIONS,
                realm: entity.realmId,
                data: {
                    [BuiltInPolicyType.ATTRIBUTES]: entity,
                    [BuiltInPolicyType.ATTRIBUTE_NAMES]: readResponseAttributeNames(entity, parsed),
                },
            });
        }

        await this.revealSecret(entity);
        await redactUnreachedRelations([entity], parsed, clientSchema, actor);

        return entity;
    }

    async revealSecret(entity: Client): Promise<void> {
        if (
            !entity.secret ||
            !entity.secretEncrypted ||
            !isRealmCipherBlob(entity.secret)
        ) {
            return;
        }

        if (!this.cipher) {
            Reflect.deleteProperty(entity, 'secret');

            return;
        }

        try {
            entity.secret = await this.cipher.decrypt(entity.secret, entity.realmId);
        } catch (e) {
            // an unknown, disabled or foreign key: the row is still the
            // reader's to see, the secret is not recoverable right now.
            if (!isRealmCipherBlobError(e)) {
                throw e;
            }

            Reflect.deleteProperty(entity, 'secret');
        }
    }

    async create(
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<Client> {
        const { entity } = await this.save(undefined, data, actor);

        return entity;
    }

    async update(
        idOrName: string,
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<Client> {
        const { entity } = await this.save(idOrName, data, actor, { updateOnly: true });

        return entity;
    }

    async save(
        idOrName: string | undefined,
        data: Record<string, any>,
        actor: ActorContext,
        options: { updateOnly?: boolean } = {},
    ): Promise<{
        entity: Client,
        created: boolean
    }> {
        let group: string;

        let entity: Client | null | undefined;

        if (idOrName) {
            // A realm key that does not resolve is refused: dropping the
            // predicate would address a row of whichever realm holds the
            // name. Resolved once, before the id and the name lookup.
            const realm = typeof data.realmId === 'string' ?
                await this.realmRepository.resolveOrFail(data.realmId) :
                undefined;

            if (realm) {
                // a realm named by a (possibly uuid-shaped) name is stored by its id
                data.realmId = realm.id;
            }

            entity = await findOneByIdOrNameKey(idOrName, this.repository, async (key) => {
                const where: Record<string, any> = { ...key };

                if (realm) {
                    where.realmId = realm.id;

                    return await this.repository.findOneWithSecret(where);
                }

                if (where.id) {
                    // A UUID key names one specific row and needs no realm.
                    return await this.repository.findOneWithSecret(where);
                }
 
                // Without a realm a name key addresses the row a create with
                // the same body would write: the actor's realm. An actor
                // without one cannot create here either, so it matches
                // nothing.
                const actorRealmId = this.getActorRealmId(actor);

                return actorRealmId ?
                    await this.repository.findOneWithSecret({ ...where, realmId: actorRealmId }) :
                    null;
            });

            // Only a NAME key may upsert-create. A uuid key matching neither
            // an id nor a name is a 404 (creating would write a different id).
            if (!entity && (options.updateOnly || isUUID(idOrName))) {
                throw new EntityNotFoundError();
            }
        } else if (options.updateOnly) {
            throw new EntityNotFoundError();
        }

        let isSelfEdit = false;

        const isOwnClient = !!entity &&
            actor.identity?.type === 'client' &&
            actor.identity.data.id === entity.id;

        if (entity) {
            try {
                await actor.permissionEvaluator.preEvaluate({ name: PermissionName.CLIENT_UPDATE });
            } catch (e) {
                if (
                    !actor.identity ||
                    actor.identity.type !== 'client' ||
                    actor.identity.data.id !== entity.id
                ) {
                    throw e;
                }

                isSelfEdit = true;
                await actor.permissionEvaluator.preEvaluate({ name: PermissionName.CLIENT_SELF_MANAGE });
            }

            group = ValidatorGroup.UPDATE;
        } else {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.CLIENT_CREATE });
            group = ValidatorGroup.CREATE;
        }

        const validated = await this.validator.run(data, { group });

        // A realm-bound row always has a realm, so null is "no value" like an
        // absent key: the actor realm fills it below. Dropping it also keeps
        // the join-column lookup off a null on a non-nullable column.
        if (validated.realmId === null) {
            const input: Partial<Client> = validated;

            delete input.realmId;
        }

        // Reserve the system-provisioned client names (`system`, the console
        // clients) so an API caller can't create or rename a client onto them: that would
        // collide on unique(name, realmId) or shadow the builtIn client.
        // Provisioning and runtime hooks bypass this service, so they remain
        // free to manage the reserved clients. builtIn clients are exempt
        // (they ARE the provisioned ones) but API callers can never produce a
        // builtIn client since the validator strips the flag.
        if (
            typeof validated.name === 'string' &&
            CLIENT_RESERVED_NAMES.includes(validated.name) &&
            !(entity && entity.builtIn && entity.name === validated.name)
        ) {
            throw new ValidationError(`The client name '${validated.name}' is reserved.`);
        }

        assertSecretModeExclusive(validated);

        if (entity) {
            assertSecretWritable(entity, validated);
        }

        await this.repository.validateJoinColumns(validated);
        await this.repository.checkUniqueness(validated, entity || undefined);

        // Outside the write transaction below: this read would take a second
        // pooled connection while that one is pinned (#3526). The create
        // branch runs it further down, after the realm defaulting.
        if (entity && isPropertySet(validated, 'pathId') && validated.pathId) {
            await this.assertPathRealm(validated.pathId, entity.realmId);
        }

        // Only a changed reference is checked: an edit echoing a binding an
        // older release accepted must still save.
        if (entity && validated.accessPolicyId !== entity.accessPolicyId) {
            this.assertAccessPolicyRealm(validated, entity.realmId, entity.id);
        }

        const credentialsService = new ClientCredentialsService({ cipher: this.cipher });

        if (entity) {
            if (
                !isSelfEdit &&
                !validated.realmId &&
                !entity.realmId
            ) {
                const actorRealmId = this.getActorRealmId(actor);

                if (actorRealmId) {
                    validated.realmId = actorRealmId;
                }
            }

            if (isSelfEdit) {
                await evaluateRecord(actor.permissionEvaluator, {
                    name: PermissionName.CLIENT_SELF_MANAGE,
                    realm: entity.realmId,
                    data: { [BuiltInPolicyType.ATTRIBUTES]: validated },
                });
            }

            const { id } = entity;

            let deactivated = false;

            // Only the write runs inside the transaction: it pins one pooled
            // connection, and the evaluator, join-column and uniqueness reads
            // above each take their own from the same pool, so wrapping them
            // too deadlocks the DataSource under ten concurrent saves. The
            // fresh row is lock-read and this request's patch merged onto it,
            // so a concurrent writer's columns survive (#3526). A fresh row
            // that differs from the one authorized aborts the write, and the
            // attempt is authorized again against it.
            // A field echoed back with the value this request read is no
            // intent to change it (the console posts its whole form), and
            // writing it would overwrite a concurrent change. A retry still
            // compares against that first read, the one the caller saw.
            const read: Partial<Client> = { ...entity };
            const dropEchoes = (input: Partial<Client>): Partial<Client> => {
                const output = { ...input };

                for (const key of Object.keys(output) as (keyof Client)[]) {
                    if (output[key] === read[key]) {
                        delete output[key];
                    }
                }

                return output;
            };

            entity = await retryOnStaleRow({
                row: entity,
                reread: () => this.repository.findOneWithSecret({ id }),
            }, async (stored) => {
                // A retry reads a row a concurrent rotation may have moved
                // out of plain mode, and only the fresh row says whether a
                // secret is still missing.
                assertSecretWritable(stored, validated);

                const input: Partial<Client> = { ...validated };
                const before: Partial<Client> = { ...stored };
                const next = this.repository.merge(stored, dropEchoes(input));

                if (!isSelfEdit) {
                    await this.evaluateUpdate(actor, PermissionName.CLIENT_UPDATE, before, next, { realm: (row) => row.realmId });

                    // A client already holds its own secret, so replacing it
                    // takes no authority over what the client delegates.
                    const changes = dropEchoes(input);
                    const changesAuthentication = TOKEN_EXCHANGE_AUTHENTICATION_KEYS
                        .filter((key) => !isOwnClient || key !== 'secret')
                        .some((key) => changes[key] !== undefined);

                    if (changesAuthentication) {
                        await this.assertTokenExchangeAuthority(id, actor);
                    }
                }

                if (next.authMethod === ClientAuthMethod.SECRET) {
                    if (!input.secret && !next.secret) {
                        input.secret = credentialsService.generateSecret();
                    }

                    if (input.secret) {
                        next.secret = await credentialsService.protect(input.secret, next);
                    }
                } else {
                    next.secret = null;
                    next.secretHashed = false;
                    next.secretEncrypted = false;
                }

                const patch = dropEchoes(input);

                deactivated = patch.active === false;

                return this.repository.transaction(async (repository) => {
                    const current = await repository.findOneWithSecret({ id });

                    if (!current) {
                        throw new EntityNotFoundError();
                    }

                    if (!isSelfEdit) {
                        assertRowUnchanged(before, current);
                    } else if (patch.secret !== undefined) {
                        // A self-edit is not retried, so its secret is
                        // checked against the locked row itself.
                        assertSecretWritable(current, validated);

                        if (validated.secret === undefined && current.secret) {
                            delete patch.secret;
                        }
                    }

                    // The secret follows the FRESH row's authMethod, not the
                    // one this request read: a concurrent switch to `secret`
                    // must not have its credential cleared by an unrelated
                    // edit racing it.
                    const merged = repository.merge(current, patch);

                    if (merged.authMethod !== ClientAuthMethod.SECRET) {
                        merged.secret = null;
                        merged.secretHashed = false;
                        merged.secretEncrypted = false;
                    } else if (patch.secret) {
                        merged.secret = await credentialsService.protect(patch.secret, merged);
                    }

                    return repository.save(merged);
                });
            });

            if (deactivated) {
                await this.sessionManager?.revokeByOwner({ sub: id, subKind: 'client' });
            }

            if (!isOwnClient) {
                await this.withholdTokenExchangeSecret(entity, actor);
            }

            return {
                entity,
                created: false,
            };
        }

        if (!validated.realmId) {
            const actorRealmId = this.getActorRealmId(actor);

            if (actorRealmId) {
                validated.realmId = actorRealmId;
            }
        }

        if (isPropertySet(validated, 'pathId') && validated.pathId) {
            await this.assertPathRealm(validated.pathId, validated.realmId ?? null);
        }

        this.assertAccessPolicyRealm(validated, validated.realmId ?? null, null);

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.CLIENT_CREATE,
            realm: validated.realmId ?? null,
            data: { [BuiltInPolicyType.ATTRIBUTES]: validated },
        });

        entity = this.repository.create(validated);

        if (entity.authMethod === ClientAuthMethod.SECRET) {
            if (!validated.secret) {
                validated.secret = credentialsService.generateSecret();
            }

            entity.secret = await credentialsService.protect(validated.secret, validated);
        } else {
            entity.secret = null;
            entity.secretHashed = false;
            entity.secretEncrypted = false;
        }

        await this.repository.save(entity);

        return {
            entity,
            created: true,
        };
    }

    /**
     * A write answers with the row it loaded for the secret handling, which
     * no read gate has seen, so it withholds what `secretReadGate` would.
     */
    protected async withholdTokenExchangeSecret(entity: Client, actor: ActorContext): Promise<void> {
        if (
            entity.grantTypes?.includes(OAuth2TokenGrant.TOKEN_EXCHANGE) &&
            !await hasUnboundedReach(actor.permissionEvaluator, PermissionName.CLIENT_TOKEN_EXCHANGE_CAPABILITY_UPDATE)
        ) {
            Reflect.deleteProperty(entity, 'secret');
        }
    }

    protected async assertTokenExchangeAuthority(clientId: string, actor: ActorContext): Promise<void> {
        await assertTokenExchangeAuthority(
            actor,
            await this.tokenExchangeCapabilityRepository.findManyBy({ clientId }),
        );
    }

    // validateJoinColumns proves the folder exists, not that it sits in the
    // row's realm. A folder is realm-bound, so a cross-realm reference is
    // refused here, like a cross-realm parent on the folder itself.
    protected async assertPathRealm(pathId: string, realmId: string | null): Promise<void> {
        if (!this.pathRepository) {
            throw new ValidationError('Paths are not available.');
        }

        const path = await this.pathRepository.findOneById(pathId);

        if (!path) {
            throw new ValidationError('The path does not exist.');
        }

        // a realm-less row can reach no folder at all, which is a different
        // refusal from naming a foreign one (PathService.create's wording)
        if (!realmId) {
            throw new ValidationError('A path needs a realm.');
        }

        if (path.realmId !== realmId) {
            throw new ValidationError('The path belongs to another realm.');
        }
    }

    // validateJoinColumns loads the referenced policy onto the input. It may
    // be global or of the client's own realm, never of another realm.
    protected assertAccessPolicyRealm(data: Partial<Client>, realmId: string | null, clientId: string | null): void {
        const policy = data.accessPolicyId ? data.accessPolicy : undefined;

        if (policy && !isRealmReachable(policy.realmId, realmId)) {
            throw new ValidationError('The access policy belongs to another realm.');
        }

        assertPolicyReachableByOwner(policy, clientId);
    }

    async rotateSecret(
        idOrName: string,
        data: Record<string, any>,
        actor: ActorContext,
        realmId?: string,
    ): Promise<ClientSecretRotateResult> {
        let scopedRealmId: string | undefined;

        if (realmId) {
            const realm = await this.realmRepository.resolve(realmId);

            if (!realm) {
                throw new EntityNotFoundError();
            }

            scopedRealmId = realm.id;
        }

        const entity = await findOneByIdOrNameKey(idOrName, this.repository, (key) => this.repository.findOneWithSecret({
            ...key,
            ...(scopedRealmId ? { realmId: scopedRealmId } : {}),
        }));

        if (!entity) {
            throw new EntityNotFoundError();
        }

        const isMe = !!actor.identity &&
            actor.identity.type === 'client' &&
            actor.identity.data.id === entity.id;

        let isSelfEdit = false;

        try {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.CLIENT_UPDATE });
        } catch (e) {
            if (!isMe) {
                throw e;
            }

            isSelfEdit = true;
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.CLIENT_SELF_MANAGE });
        }

        if (entity.authMethod !== ClientAuthMethod.SECRET) {
            throw new ValidationError('Only a client authenticating by secret holds a secret to rotate.');
        }

        const validated = await this.secretValidator.run(data);

        // A legacy row carrying `secretEncrypted` over a value the flag never
        // protected defaults to the encrypted mode too: its stated intent is
        // honoured by this rotation.
        const currentMode = getClientSecretMode(entity);
        const mode = validated.mode ?? currentMode;
        const flags = {
            secretHashed: mode === ClientSecretMode.HASHED,
            secretEncrypted: mode === ClientSecretMode.ENCRYPTED,
        };

        const credentialsService = new ClientCredentialsService({ cipher: this.cipher });
        const secret = validated.secret ?? credentialsService.generateSecret();

        if (isSelfEdit) {
            // The mode flags reach the policy only when they change, so the
            // self-manage denylist refuses a self-managing client's downgrade
            // and permits a plain rotation, with no rule of its own here.
            await evaluateRecord(actor.permissionEvaluator, {
                name: PermissionName.CLIENT_SELF_MANAGE,
                realm: entity.realmId,
                data: {
                    [BuiltInPolicyType.ATTRIBUTES]: {
                        secret,
                        ...(mode !== currentMode ? flags : {}),
                    },
                },
            });
        } else {
            await this.evaluateUpdate(
                actor,
                PermissionName.CLIENT_UPDATE,
                entity,
                { ...entity, ...flags },
                { realm: (row) => row.realmId },
            );

            // A client rotating its own secret keeps the storage mode out of it.
            if (!isMe || mode !== currentMode) {
                await this.assertTokenExchangeAuthority(entity.id, actor);
            }
        }

        // Protect BEFORE the lock: hashing is CPU and encryption reaches the
        // key store, and neither may run on a second pooled connection while
        // the first is pinned FOR UPDATE (#3526, #3539).
        const stored = await credentialsService.protect(secret, { ...flags, realmId: entity.realmId });

        // TypeORM's save diffs against the FRESH row, so writing the entity
        // read above would restore every column a concurrent update changed
        // in between (an `authMethod` switch to `none` included). The write
        // therefore lock-reads the current row and re-checks the one rule
        // that depends on its state.
        const { id } = entity;
        const saved = await this.repository.transaction(async (repository) => {
            const current = await repository.findOneWithSecret({ id });

            if (!current) {
                throw new EntityNotFoundError();
            }

            if (current.authMethod !== ClientAuthMethod.SECRET) {
                throw new ValidationError('Only a client authenticating by secret holds a secret to rotate.');
            }

            current.secret = stored;
            current.secretHashed = flags.secretHashed;
            current.secretEncrypted = flags.secretEncrypted;

            return repository.save(current);
        });

        await this.recordSecretRotated(saved, actor, mode);

        return { entity: saved, secret };
    }

    /**
     * Metadata-only audit row for a credential rotation: the mode it was
     * stored under, never the secret in any form.
     */
    protected async recordSecretRotated(
        entity: Client,
        actor: ActorContext,
        mode: `${ClientSecretMode}`,
    ): Promise<void> {
        if (!this.eventService) {
            return;
        }

        const requestContext = this.requestContext ?
            this.requestContext() :
            undefined;

        await this.eventService.record({
            scope: EventScope.IDENTITY,
            name: EventName.CLIENT_SECRET_ROTATED,
            refType: EntityType.CLIENT,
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
            data: { kind: mode },
        });
    }

    async delete(
        id: string,
        actor: ActorContext,
    ): Promise<Client> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.CLIENT_DELETE });

        const entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.CLIENT_DELETE,
            realm: entity.realmId,
            data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
        });

        const { id: entityId } = entity;

        // before the row goes: the cascade would drop the sessions without
        // the back-channel logout and the cache drop a revoke performs; a
        // session left unrevoked keeps the client, so a repeat retries it
        const failed = await this.sessionManager?.revokeByOwner({ sub: entityId, subKind: 'client' }) ?? [];

        if (failed.length > 0) {
            throw new InternalError(`${failed.length} session(s) of the client could not be revoked, so the client was not deleted.`);
        }

        await this.removeOwnedDefinitions(entity);

        await this.repository.remove(entity);
        entity.id = entityId;

        return entity;
    }

    /**
     * Policy references are RESTRICT, so the client's access gate is
     * detached, then its permissions (their bindings and grants cascade)
     * and its policy trees (deepest first) go before the client row.
     */
    protected async removeOwnedDefinitions(client: Client): Promise<void> {
        if (!this.permissionRepository || !this.policyRepository) {
            return;
        }

        if (client.accessPolicyId) {
            const policy = await this.policyRepository.findOneById(client.accessPolicyId);

            if (policy && policy.clientId === client.id) {
                // inactive too, so a failure further down leaves a closed client
                client.accessPolicyId = null;
                client.active = false;
                await this.repository.save(client);
            }
        }

        const permissions = await this.permissionRepository.findManyBy({ clientId: client.id });

        for (const permission of permissions) {
            await this.permissionRepository.remove(permission);
        }

        const roots = await this.policyRepository.findManyBy({ clientId: client.id, parentId: null });

        for (const root of roots) {
            await this.policyRepository.deleteFromTree(root);
        }
    }
}

/**
 * A protected secret is replaced only through rotateSecret, together with
 * the mode it is stored under; the metadata path must never be able to
 * downgrade it. `null` counts: the save path would otherwise generate a
 * replacement nobody is told about.
 */
function assertSecretWritable(row: Client, validated: Partial<Client>): void {
    if (
        validated.secret !== undefined &&
        getClientSecretMode(row) !== ClientSecretMode.PLAIN
    ) {
        throw new ValidationError('The secret of a hashed or encrypted client is rotated through POST /clients/:id/secret.');
    }
}

/**
 * The two storage flags encode one of three modes and are never both set:
 * a hashed value cannot also be encrypted, and a row claiming both would
 * verify under neither.
 */
export function assertSecretModeExclusive(flags: Pick<Partial<Client>, 'secretHashed' | 'secretEncrypted'>): void {
    if (flags.secretHashed && flags.secretEncrypted) {
        throw new ValidationError('A client secret is stored hashed or encrypted, never both.');
    }
}
