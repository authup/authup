/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import {
    BuiltInPolicyType,
    appendQueryConditions,
    compileQueryReach,
    evaluateRecord,
    isPermissionAttributesError,
    omitRecordAttributes,
    reachesRecord,
} from '@authup/access';
import { ValidatorGroup } from '@authup/kit';
import { eq, inArray, or } from '@rapiq/core';
import {
    EntityType,
    EventName,
    EventRefType,
    EventScope,
    IdentityType,
    PermissionName,
    SessionAuthMethod,
    UserAuthenticatorKind,
    UserAuthenticatorValidator,
} from '@authup/core-kit';
import type { Session, User, UserAuthenticator } from '@authup/core-kit';
import {
    AuthupError,
    EntityCredentialsInvalidError,
    EntityNotFoundError,
    ErrorCode,
    MfaThrottledError,
    ValidationError,
    isMfaThrottledError,
} from '@authup/errors';
import {
    AbstractEntityService,
    buildCacheKey,
    compare,
    hash,
} from '@authup/server-kit';
import type { ActorContext, ICache, Logger } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';
import { OAuth2MfaRequiredError } from '@authup/specs';
import { Secret, TOTP } from 'otpauth';
import QRCode from 'qrcode';
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from '@simplewebauthn/server';
import type { ISessionManager } from '../../authentication/session/types.ts';
import { describeError } from '../../../utils/index.ts';
import { isRealmCipherBlobError } from '../../key/index.ts';
import type { IRealmCipher } from '../../key/index.ts';
import type { EventRequestContext, IEventService } from '../event/index.ts';
import type { IMailClient, IMailTemplateRenderer } from '../../mail/index.ts';
import { MailTemplateName } from '../../mail/index.ts';
import type { IUserRepository } from '../user/index.ts';
import {
    buildWebauthnAuthenticationOptions,
    buildWebauthnRegistrationOptions,
    verifyWebauthnAuthentication,
    verifyWebauthnRegistration,
} from './webauthn.ts';
import {
    USER_AUTHENTICATOR_ATTEMPT_CACHE_PREFIX,
    USER_AUTHENTICATOR_ATTEMPT_LOCK_FACTOR,
    USER_AUTHENTICATOR_ATTEMPT_LOCK_MAX,
    USER_AUTHENTICATOR_ATTEMPT_WINDOW,
    USER_AUTHENTICATOR_EMAIL_CODE_CACHE_PREFIX,
    USER_AUTHENTICATOR_EMAIL_CODE_EXPIRES_IN_MINUTES,
    USER_AUTHENTICATOR_EMAIL_CODE_LENGTH,
    USER_AUTHENTICATOR_EMAIL_SEND_CACHE_PREFIX,
    USER_AUTHENTICATOR_EMAIL_SEND_COOLDOWN,
    USER_AUTHENTICATOR_RECOVERY_CODE_COUNT,
    USER_AUTHENTICATOR_THROTTLE_CACHE_PREFIX,
    USER_AUTHENTICATOR_TOTP_ALGORITHM,
    USER_AUTHENTICATOR_TOTP_DIGITS,
    USER_AUTHENTICATOR_TOTP_PERIOD,
    USER_AUTHENTICATOR_VERIFY_LOCK_CACHE_PREFIX,
    USER_AUTHENTICATOR_VERIFY_LOCK_RENEW_INTERVAL,
    USER_AUTHENTICATOR_VERIFY_LOCK_TTL,
    USER_AUTHENTICATOR_WEBAUTHN_AUTH_CACHE_PREFIX,
    USER_AUTHENTICATOR_WEBAUTHN_CHALLENGE_WINDOW,
    USER_AUTHENTICATOR_WEBAUTHN_REG_CACHE_PREFIX,
} from './constants.ts';
import { generateNumericCode, generateRecoveryCode } from './helpers.ts';
import type {
    IUserAuthenticatorRepository,
    IUserAuthenticatorService,
    UserAuthenticatorChallengeStatus,
    UserAuthenticatorEnrollResult,
    UserAuthenticatorRecoveryCode,
    UserAuthenticatorSendContext,
    UserAuthenticatorServiceContext,
    UserAuthenticatorServiceOptions,
    UserAuthenticatorTotpParameters,
    UserAuthenticatorVerifyContext,
    UserAuthenticatorVerifyInput,
    UserAuthenticatorWebauthnParameters,
} from './types.ts';
import type { WebauthnContext } from './webauthn.ts';
import {
    decodeQuery,
    readRecordAttributeNames,
    readRequestAttributeNames,
    redactUnreachedRelations,
    schemaRegistry,
    widenSparseRootProjection,
} from '../../query/index.ts';
import { userAuthenticatorSchema } from './schema.ts';

type EmailCodeState = {
    hash: string,
    expiresAt: number,
};

type WebauthnChallengeState = {
    challenge: string,
    expiresAt: number,
};

type VerifyLock = {
    status: 'acquired',
    value: string,
} | {
    status: 'busy' | 'unavailable',
};

type VerifyLockLease = {
    renew: () => Promise<boolean>,
    stop: () => Promise<void>,
};

export class UserAuthenticatorService extends AbstractEntityService implements IUserAuthenticatorService {
    protected repository: IUserAuthenticatorRepository;

    protected userRepository: IUserRepository;

    protected cache: ICache;

    protected cipher: IRealmCipher;

    protected eventService?: IEventService;

    protected requestContext?: () => EventRequestContext | undefined;

    protected sessionManager?: ISessionManager;

    protected logger?: Logger;

    protected mailClient?: IMailClient;

    protected mailTemplateRenderer?: IMailTemplateRenderer;

    protected options: UserAuthenticatorServiceOptions;

    protected validator: UserAuthenticatorValidator;

    constructor(ctx: UserAuthenticatorServiceContext) {
        super();

        this.repository = ctx.repository;
        this.userRepository = ctx.userRepository;
        this.cache = ctx.cache;
        this.cipher = ctx.cipher;
        this.eventService = ctx.eventService;
        this.requestContext = ctx.requestContext;
        this.sessionManager = ctx.sessionManager;
        this.logger = ctx.logger;
        this.mailClient = ctx.mailClient;
        this.mailTemplateRenderer = ctx.mailTemplateRenderer;
        this.options = ctx.options ?? {};
        this.validator = new UserAuthenticatorValidator();
    }

    protected isOwnedBy(entity: UserAuthenticator, actor: ActorContext): boolean {
        return this.mayActOnOwnAccount(actor) &&
            !!actor.identity &&
            actor.identity.type === IdentityType.USER &&
            entity.userId === actor.identity.data.id;
    }

    /**
     * The secret/codes columns never leave the service — reads return the
     * row with both nulled (defense in depth on top of select:false).
     */
    protected sanitize(entity: UserAuthenticator): UserAuthenticator {
        return {
            ...entity,
            secret: null,
            codes: null,
        };
    }

    // ------------------------------------------------------------------

    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
        options: { userId?: string } = {},
    ): Promise<EntityRepositoryFindManyResult<UserAuthenticator>> {
        const isSelf = !!options.userId &&
            this.mayActOnOwnAccount(actor) &&
            !!actor.identity &&
            actor.identity.type === IdentityType.USER &&
            actor.identity.data.id === options.userId;

        if (!isSelf) {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.USER_AUTHENTICATOR_READ });
        }

        const parsed = await decodeQuery(query, { schema: userAuthenticatorSchema, actor });
        const findManyOptions = options.userId ? { owner: { userId: options.userId } } : {};

        // Own devices are ungated: the nested self read is already owner-scoped,
        // and on the wider mounts ownership composes as an OR-alternative with
        // the compiled USER_AUTHENTICATOR_READ condition (#3286 phase 3) — the
        // whole gate runs as WHERE and pagination/totals stay exact. A
        // non-expressible policy falls back to the per-row loop below.
        const ownership = actor.identity && actor.identity.type === IdentityType.USER && this.mayActOnOwnAccount(actor) ?
            eq('userId', actor.identity.data.id) :
            null;

        // the own devices are read whole
        const compiled = isSelf ?
            { verdict: 'allow' as const } :
            await compileQueryReach(
                parsed,
                actor.permissionEvaluator,
                { name: PermissionName.USER_AUTHENTICATOR_READ },
                {
                    schema: userAuthenticatorSchema,
                    // an included user holds a map
                    registry: schemaRegistry,
                    ownership,
                },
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

            const { data, meta } = await this.repository.findMany(scoped, findManyOptions);

            return {
                data: await redactUnreachedRelations(
                    data.map((entity) => this.sanitize(entity)),
                    scoped,
                    userAuthenticatorSchema,
                    actor,
                ),
                meta,
            };
        }

        // the rows are evaluated one by one, each on its whole default row
        const widened = widenSparseRootProjection(parsed, userAuthenticatorSchema, ['realmId', 'userId']);
        const { data: entities, meta } = await this.repository.findMany(
            widened,
            findManyOptions,
        );

        const data: UserAuthenticator[] = [];

        for (const entity of entities) {
            if (this.isOwnedBy(entity, actor)) {
                data.push(this.sanitize(entity));

                continue;
            }

            const reached = await reachesRecord(actor.permissionEvaluator, {
                name: PermissionName.USER_AUTHENTICATOR_READ,
                realm: entity.realmId,
                data: {
                    [BuiltInPolicyType.ATTRIBUTES]: entity,
                    [BuiltInPolicyType.ATTRIBUTE_NAMES]: readRequestAttributeNames(entity, widened),
                },
            });

            if (!reached) {
                continue;
            }

            data.push(this.sanitize(entity));
        }

        return {
            data: await redactUnreachedRelations(data, widened, userAuthenticatorSchema, actor),
            meta,
        };
    }

    async getOne(
        id: string,
        actor: ActorContext,
        options: { userId?: string } = {},
    ): Promise<UserAuthenticator> {
        // sanitized before the check, so the keys it blanks are judged like any other
        let entity = this.sanitize(await this.resolveOne(id, options.userId));

        if (!this.isOwnedBy(entity, actor)) {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.USER_AUTHENTICATOR_READ });

            try {
                await evaluateRecord(actor.permissionEvaluator, {
                    name: PermissionName.USER_AUTHENTICATOR_READ,
                    realm: entity.realmId,
                    data: {
                        [BuiltInPolicyType.ATTRIBUTES]: entity,
                        [BuiltInPolicyType.ATTRIBUTE_NAMES]: readRecordAttributeNames(entity, userAuthenticatorSchema),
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

    protected async resolveOne(id: string, userId?: string): Promise<UserAuthenticator> {
        const entity = await this.repository.findOneById(id);

        // a device of another user is a 404 on the nested route — never
        // an existence oracle across users.
        if (!entity || (userId && entity.userId !== userId)) {
            throw new EntityNotFoundError();
        }

        return entity;
    }

    // ------------------------------------------------------------------

    async enroll(data: Record<string, any>, actor: ActorContext): Promise<UserAuthenticatorEnrollResult> {
        this.assertEnabled();

        const validated = await this.validator.run(data, { group: ValidatorGroup.CREATE });

        const user = await this.resolveTargetUser(validated.userId, actor, validated);

        // Only EMAIL may be provisioned FOR another user: its code is mailed to
        // the user's own (already-verified) mailbox, so the enroller never
        // obtains a factor it controls. Every other kind would let an admin plant
        // a second factor they hold, defeating MFA — TOTP/recovery return the
        // seed/codes to the caller, and a WebAuthn ceremony can be completed on
        // the enroller's OWN authenticator (the server can't tell whose device
        // signed). Those are self-enrollment only (Keycloak/Okta/Authentik don't
        // hand a user's factor secret to an admin either); an admin resets another
        // user's MFA by DELETING it, and the user re-enrolls.
        const isSelfEnrollment = this.mayActOnOwnAccount(actor) &&
            !!actor.identity &&
            actor.identity.type === IdentityType.USER &&
            actor.identity.data.id === user.id;

        if (!isSelfEnrollment && validated.kind !== UserAuthenticatorKind.EMAIL) {
            throw new ValidationError(
                `A ${validated.kind} authenticator can only be enrolled by the account owner.`,
            );
        }

        if (isSelfEnrollment) {
            await this.assertSessionProvedFactor(user.id);
        }

        switch (validated.kind) {
            case UserAuthenticatorKind.TOTP: {
                return this.enrollTotp(user, validated.name ?? null, actor);
            }
            case UserAuthenticatorKind.RECOVERY: {
                return this.enrollRecovery(user, validated.name ?? null, actor);
            }
            case UserAuthenticatorKind.EMAIL: {
                return this.enrollEmail(user, validated.name ?? null, actor);
            }
            case UserAuthenticatorKind.WEBAUTHN: {
                return this.enrollWebauthn(user, validated.name ?? null, actor);
            }
            default: {
                throw new ValidationError(`The authenticator kind ${validated.kind} can not be enrolled yet.`);
            }
        }
    }

    protected async enrollWebauthn(
        user: User,
        name: string | null,
        actor: ActorContext,
    ): Promise<UserAuthenticatorEnrollResult> {
        const ctx = this.assertWebauthn();

        // exclude already-registered credentials from a fresh ceremony
        const existing = await this.repository.findAllWithSecretsByUser(user.id, {
            kind: UserAuthenticatorKind.WEBAUTHN,
            confirmed: true,
        });
        const excludeCredentials = existing
            .map((device) => this.parseWebauthnParameters(device))
            .filter((parameters): parameters is UserAuthenticatorWebauthnParameters => !!parameters)
            .map((parameters) => ({ id: parameters.credential_id, transports: parameters.transports }));

        const { options, challenge } = await buildWebauthnRegistrationOptions(
            ctx,
            { id: user.id, name: user.name },
            excludeCredentials,
        );

        const entity = await this.withFactorLock(user.id, actor, ({ repository }) => repository.save(repository.create({
            kind: UserAuthenticatorKind.WEBAUTHN,
            name,
            confirmed: false,
            userId: user.id,
            realmId: user.realmId,
        })));

        // Key the challenge by the newly created (unconfirmed) row id, NOT the
        // user id — overlapping enrollment ceremonies (a second tab, a retry
        // after a cancelled prompt) would otherwise overwrite each other's
        // challenge and make the first confirmation fail spuriously.
        await this.cache.set(
            this.buildWebauthnCacheKey(USER_AUTHENTICATOR_WEBAUTHN_REG_CACHE_PREFIX, entity.id),
            {
                challenge,
                expiresAt: Date.now() + (USER_AUTHENTICATOR_WEBAUTHN_CHALLENGE_WINDOW * 1_000),
            } satisfies WebauthnChallengeState,
            { ttl: USER_AUTHENTICATOR_WEBAUTHN_CHALLENGE_WINDOW * 1_000 },
        );

        return {
            data: this.sanitize(entity),
            meta: { webauthn: options },
        };
    }

    protected async enrollEmail(
        user: User,
        name: string | null,
        actor: ActorContext,
    ): Promise<UserAuthenticatorEnrollResult> {
        this.assertMail();

        // The actor identity may not carry `email` (the User entity's email
        // column is select:false) — force-load it to confirm the mailbox
        // exists. The email is presumed verified (activation); the row marks
        // the mailbox as an enrolled factor, codes are transient (cache).
        const email = user.email ?? (await this.userRepository.findOneByWithEmail({ id: user.id }))?.email;

        if (!email) {
            throw new ValidationError('The user has no email address to receive codes.');
        }

        // one email factor per user — update the existing marker row in place
        // rather than remove-then-create, so a failed save never leaves the user
        // with no email factor (the row is a pure marker: no secret/codes).
        const { entity, firstFactor } = await this.withFactorLock(user.id, actor, async ({ repository, firstFactor }) => {
            const existing = (await repository.findAllByUser(user.id))
                .filter((device) => device.kind === UserAuthenticatorKind.EMAIL);

            if (existing.length > 0) {
                const [primary, ...duplicates] = existing;

                primary.name = name;
                primary.confirmed = true;

                const saved = await repository.save(primary);

                // cleanup of any stray duplicates (invariant anomaly)
                for (const duplicate of duplicates) {
                    await repository.remove(duplicate);
                }

                return { entity: saved, firstFactor };
            }

            return {
                entity: await repository.save(repository.create({
                    kind: UserAuthenticatorKind.EMAIL,
                    name,
                    confirmed: true,
                    userId: user.id,
                    realmId: user.realmId,
                })),
                firstFactor,
            };
        });

        await this.recordEvent(EventName.MFA_ENROLLED, entity);

        if (firstFactor) {
            await this.revokePreFactorSessions(user.id, actor);
        }

        return { data: this.sanitize(entity), meta: {} };
    }

    protected async resolveTargetUser(
        userId: string | undefined,
        actor: ActorContext,
        validated: Record<string, any>,
    ): Promise<User> {
        const actorUser : User | undefined = actor.identity && actor.identity.type === IdentityType.USER ?
            actor.identity.data as User :
            undefined;

        if (!userId && !actorUser) {
            throw new AuthupError({ code: ErrorCode.IDENTITY_UNAUTHORIZED, message: 'Authentication required.' });
        }

        if (
            actorUser &&
            (!userId || actorUser.id === userId) &&
            this.mayActOnOwnAccount(actor)
        ) {
            return actorUser;
        }

        const target = await this.userRepository.findOneById(userId || actorUser!.id);

        if (!target) {
            throw new EntityNotFoundError();
        }

        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.USER_AUTHENTICATOR_CREATE });
        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.USER_AUTHENTICATOR_CREATE,
            realm: target.realmId,
            data: { [BuiltInPolicyType.ATTRIBUTES]: { ...validated, realmId: target.realmId } },
        });

        return target;
    }

    protected async enrollTotp(
        user: User,
        name: string | null,
        actor: ActorContext,
    ): Promise<UserAuthenticatorEnrollResult> {
        const secret = new Secret({ size: 20 });
        const parameters : UserAuthenticatorTotpParameters = {
            algorithm: USER_AUTHENTICATOR_TOTP_ALGORITHM,
            digits: USER_AUTHENTICATOR_TOTP_DIGITS,
            period: USER_AUTHENTICATOR_TOTP_PERIOD,
        };

        const totp = new TOTP({
            issuer: this.options.issuer ?? 'authup',
            label: user.name,
            algorithm: parameters.algorithm,
            digits: parameters.digits,
            period: parameters.period,
            secret,
        });
        const uri = totp.toString();

        const encrypted = await this.cipher.encrypt(secret.base32, user.realmId);

        const entity = await this.withFactorLock(user.id, actor, ({ repository }) => repository.save(repository.create({
            kind: UserAuthenticatorKind.TOTP,
            name,
            secret: encrypted,
            parameters: JSON.stringify(parameters),
            confirmed: false,
            userId: user.id,
            realmId: user.realmId,
        })));

        return {
            data: this.sanitize(entity),
            meta: {
                secret: secret.base32,
                uri,
                qr: await QRCode.toDataURL(uri),
            },
        };
    }

    protected async enrollRecovery(
        user: User,
        name: string | null,
        actor: ActorContext,
    ): Promise<UserAuthenticatorEnrollResult> {
        const codes : string[] = [];
        const stored : UserAuthenticatorRecoveryCode[] = [];

        for (let i = 0; i < USER_AUTHENTICATOR_RECOVERY_CODE_COUNT; i++) {
            const code = generateRecoveryCode();

            codes.push(code);
            stored.push({ hash: await hash(code), used_at: null });
        }

        // regenerate semantics: a user holds ONE recovery-code set. Reuse the
        // existing row via a single atomic save instead of delete-then-insert,
        // so a mid-operation failure can never leave the user with no codes.
        // The codes are hashed above, outside the lock.
        const { entity, firstFactor } = await this.withFactorLock(user.id, actor, async ({ repository, firstFactor }) => {
            const [existing] = await repository.findAllWithSecretsByUser(user.id, { kind: UserAuthenticatorKind.RECOVERY });

            if (existing) {
                existing.name = name;
                existing.codes = JSON.stringify(stored);
                existing.confirmed = true;

                return { entity: await repository.save(existing), firstFactor };
            }

            return {
                entity: await repository.save(repository.create({
                    kind: UserAuthenticatorKind.RECOVERY,
                    name,
                    codes: JSON.stringify(stored),
                    confirmed: true,
                    userId: user.id,
                    realmId: user.realmId,
                })),
                firstFactor,
            };
        });

        await this.recordEvent(EventName.MFA_ENROLLED, entity);

        if (firstFactor) {
            await this.revokePreFactorSessions(user.id, actor);
        }

        return {
            data: this.sanitize(entity),
            meta: { codes },
        };
    }

    // ------------------------------------------------------------------

    async confirm(
        id: string,
        code: string,
        actor: ActorContext,
        options: { userId?: string } = {},
    ): Promise<UserAuthenticator> {
        const entity = await this.resolveOne(id, options.userId);

        if (!this.isOwnedBy(entity, actor)) {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.USER_AUTHENTICATOR_UPDATE });
            await evaluateRecord(actor.permissionEvaluator, {
                name: PermissionName.USER_AUTHENTICATOR_UPDATE,
                realm: entity.realmId,
                data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
            });
        } else {
            await this.assertSessionProvedFactor(entity.userId);
        }

        if (entity.confirmed) {
            return this.sanitize(entity);
        }

        if (entity.kind === UserAuthenticatorKind.WEBAUTHN) {
            return this.confirmWebauthn(entity, code, actor);
        }

        if (entity.kind !== UserAuthenticatorKind.TOTP) {
            throw new ValidationError(`The authenticator kind ${entity.kind} can not be confirmed with a code.`);
        }

        await this.assertNotThrottledOrRetry(entity.userId);

        const withSecrets = await this.repository.findOneWithSecretsById(entity.id);

        if (!withSecrets) {
            throw new EntityNotFoundError();
        }

        if (!await this.verifyTotp(withSecrets, code)) {
            await this.bumpAttempts(entity.userId);

            throw new EntityCredentialsInvalidError();
        }

        await this.resetAttempts(entity.userId);

        // The consumed step is tracked only on the login-verify path (below),
        // NOT here — so a legitimate first login in the same window as the
        // confirmation is still accepted; only a repeat of an already-used
        // LOGIN code is rejected.
        const {
            output, 
            firstFactor, 
            changed, 
        } = await this.confirmLocked(entity, actor, (current) => {
            current.confirmed = true;
        });

        if (!changed) {
            return this.sanitize(output);
        }

        await this.recordEvent(EventName.MFA_ENROLLED, output);

        if (firstFactor) {
            await this.revokePreFactorSessions(output.userId, actor);
        }

        return this.sanitize(output);
    }

    protected async confirmWebauthn(
        entity: UserAuthenticator,
        response: string,
        actor: ActorContext,
    ): Promise<UserAuthenticator> {
        const ctx = this.assertWebauthn();

        // brute-force throttle, same lifecycle as the TOTP confirm branch — the
        // attestation verify is a real crypto call and must not be retryable
        // without backoff.
        await this.assertNotThrottledOrRetry(entity.userId);

        // challenge is keyed by the enrollment row id (see enrollWebauthn), so
        // overlapping ceremonies do not collide.
        const cacheKey = this.buildWebauthnCacheKey(USER_AUTHENTICATOR_WEBAUTHN_REG_CACHE_PREFIX, entity.id);

        const state = await this.cache.get<WebauthnChallengeState>(cacheKey);

        if (!state || state.expiresAt < Date.now()) {
            await this.bumpAttempts(entity.userId);

            throw new EntityCredentialsInvalidError();
        }

        let parsed : RegistrationResponseJSON;

        try {
            parsed = JSON.parse(response) as RegistrationResponseJSON;
        } catch {
            throw new ValidationError('The registration response is malformed.');
        }

        const credential = await verifyWebauthnRegistration(ctx, parsed, state.challenge, this.logger);

        if (!credential) {
            await this.bumpAttempts(entity.userId);

            throw new EntityCredentialsInvalidError();
        }

        const {
            output, 
            firstFactor, 
            changed, 
        } = await this.confirmLocked(entity, actor, (current) => {
            current.parameters = JSON.stringify(credential);
            current.confirmed = true;
        });

        await this.resetAttempts(entity.userId);
        await this.cache.drop(cacheKey);

        if (!changed) {
            return this.sanitize(output);
        }

        await this.recordEvent(EventName.MFA_ENROLLED, output);

        if (firstFactor) {
            await this.revokePreFactorSessions(output.userId, actor);
        }

        return this.sanitize(output);
    }

    /**
     * A session issued before the user's first confirmed factor never proved
     * one and would outlive it. The user keeps the session it enrolled from;
     * an enrollment by another actor keeps none. A failure is logged, never
     * raised: the factor is already stored, so failing the request would
     * withhold shown-once recovery codes and a retry would revoke nothing.
     */
    protected async revokePreFactorSessions(userId: string, actor: ActorContext): Promise<void> {
        if (!this.sessionManager) {
            return;
        }

        const self = !!actor.identity &&
            actor.identity.type === IdentityType.USER &&
            actor.identity.data.id === userId;

        try {
            await this.sessionManager.revokeByOwner(
                { sub: userId, subKind: IdentityType.USER },
                self ? this.requestContext?.()?.sessionId ?? undefined : undefined,
            );
        } catch (e) {
            this.logger?.warn(describeError(
                e,
                `The sessions of user ${userId} predating its first factor could not be revoked.`,
            ));
        }
    }

    /**
     * Once a user holds a confirmed factor, its own factor management must come
     * from a session that proved one, or a session that outlived the first
     * factor could replace it. A federated session owes no local factor. A
     * request without a session is refused: a user Basic credential is
     * already left anonymous once a factor exists, and every bearer names
     * its session.
     */
    protected async assertSessionProvedFactor(userId: string): Promise<void> {
        if (!this.options.enabled || !await this.repository.hasConfirmedByUser(userId)) {
            return;
        }

        if (!await this.hasRequestSessionProvedFactor(userId)) {
            throw this.buildFactorRequiredError();
        }
    }

    protected buildFactorRequiredError(): OAuth2MfaRequiredError {
        return new OAuth2MfaRequiredError({ message: 'Complete a second-factor challenge to manage your authenticators.' });
    }

    protected async hasRequestSessionProvedFactor(userId: string): Promise<boolean> {
        const session = await this.findRequestSession(userId);

        return !!session && (!!session.mfaAt || session.authMethod === SessionAuthMethod.EXTERNAL);
    }

    /**
     * Run a change to the user's factor set under the user's row lock. The
     * factor read deciding the session guard and the first-factor flag runs
     * inside it, so a factor confirmed by a concurrent request is seen
     * before anything is written. The session is read beforehand: it is not
     * part of the factor state, and no pooled read may run inside the
     * transaction.
     */
    protected async withFactorLock<R>(
        userId: string,
        actor: ActorContext,
        fn: (ctx: { repository: IUserAuthenticatorRepository, firstFactor: boolean }) => Promise<R>,
    ): Promise<R> {
        const own = !!actor.identity &&
            actor.identity.type === IdentityType.USER &&
            actor.identity.data.id === userId;
        const guarded = own && !!this.options.enabled;
        const proved = guarded ? await this.hasRequestSessionProvedFactor(userId) : true;

        return this.repository.withUserLock(userId, async (repository) => {
            const confirmed = await repository.hasConfirmedByUser(userId);

            if (guarded && confirmed && !proved) {
                throw this.buildFactorRequiredError();
            }

            return fn({ repository, firstFactor: !confirmed });
        });
    }

    protected async confirmLocked(
        entity: UserAuthenticator,
        actor: ActorContext,
        apply: (current: UserAuthenticator) => void,
    ): Promise<{
        output: UserAuthenticator, 
        firstFactor: boolean, 
        changed: boolean 
    }> {
        return this.withFactorLock(entity.userId, actor, async ({ repository, firstFactor }) => {
            const current = await repository.findOneById(entity.id);

            if (!current) {
                throw new EntityNotFoundError();
            }

            if (current.confirmed) {
                return {
                    output: current, 
                    firstFactor: false, 
                    changed: false, 
                };
            }

            apply(current);

            return {
                output: await repository.save(current), 
                firstFactor, 
                changed: true, 
            };
        });
    }

    protected async findRequestSession(userId: string): Promise<Session | null> {
        const sessionId = this.requestContext?.()?.sessionId;

        if (!sessionId || !this.sessionManager) {
            return null;
        }

        const session = await this.sessionManager.findOneById(sessionId);

        if (
            !session ||
            session.subKind !== IdentityType.USER ||
            session.sub !== userId
        ) {
            return null;
        }

        return session;
    }

    async delete(
        id: string,
        actor: ActorContext,
        options: { userId?: string } = {},
    ): Promise<UserAuthenticator> {
        const entity = await this.resolveOne(id, options.userId);

        if (!this.isOwnedBy(entity, actor)) {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.USER_AUTHENTICATOR_DELETE });
            await evaluateRecord(actor.permissionEvaluator, {
                name: PermissionName.USER_AUTHENTICATOR_DELETE,
                realm: entity.realmId,
                data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
            });
        } else {
            await this.assertSessionProvedFactor(entity.userId);
        }

        const { id: entityId } = entity;

        await this.withFactorLock(entity.userId, actor, async ({ repository }) => {
            const current = await repository.findOneById(entityId);

            if (!current) {
                throw new EntityNotFoundError();
            }

            await repository.remove(current);
        });

        entity.id = entityId;

        await this.recordEvent(EventName.MFA_REMOVED, entity);

        return this.sanitize(entity);
    }

    // ------------------------------------------------------------------

    async verify(
        userId: string,
        input: UserAuthenticatorVerifyInput,
        ctx: UserAuthenticatorVerifyContext = {},
    ): Promise<boolean> {
        try {
            await this.assertNotThrottled(userId);
        } catch (e) {
            if (isMfaThrottledError(e)) {
                throw e;
            }

            return false;
        }

        // Serialize the read-verify-save critical section per user so a single
        // factor (TOTP step / recovery / email code / webauthn counter) is
        // consumed exactly once even under concurrent verifies. A held lock
        // means another verify is mid-flight — bail without penalty rather than
        // risk a double-consume; that request owns the outcome.
        const lockKey = this.buildVerifyLockCacheKey(userId);
        const lock = await this.acquireVerifyLock(lockKey);

        if (lock.status !== 'acquired') {
            return false;
        }

        const lease = this.maintainVerifyLock(lockKey, lock.value);

        try {
            const devices = await this.repository.findAllWithSecretsByUser(userId, {
                kind: input.kind,
                confirmed: true,
            });

            let matched : UserAuthenticator | undefined;

            for (const device of devices) {
                if (input.kind === UserAuthenticatorKind.TOTP) {
                    if (await this.verifyTotp(device, input.response)) {
                        matched = device;
                    }
                }

                if (input.kind === UserAuthenticatorKind.RECOVERY) {
                    if (await this.verifyRecovery(device, input.response)) {
                        matched = device;
                    }
                }

                if (input.kind === UserAuthenticatorKind.EMAIL) {
                    if (await this.verifyEmail(userId, input.response)) {
                        matched = device;
                    }
                }

                if (input.kind === UserAuthenticatorKind.WEBAUTHN) {
                    const newCounter = await this.verifyWebauthnDevice(userId, device, input.response);

                    if (newCounter !== null) {
                        // persist the signature counter (replay defense)
                        const parameters = this.parseWebauthnParameters(device);

                        if (parameters) {
                            device.parameters = JSON.stringify({ ...parameters, counter: newCounter });
                        }

                        matched = device;
                    }
                }

                if (matched) {
                    break;
                }
            }

            if (!matched) {
                await this.bumpAttempts(userId);
                await this.recordChallengeEvent(EventName.MFA_CHALLENGE_FAILED, userId, input.kind, ctx);

                return false;
            }

            if (!await lease.renew()) {
                return false;
            }

            // Bind the proof to the caller's aggregate (the session mfaAt
            // stamp) BEFORE any consumption persists: a hook failure aborts
            // the verify with nothing consumed — never a burned single-use
            // code without a completed MFA. The residual (a failure AFTER the
            // hook) leaves a stamped session plus a still-valid code — a
            // bounded server-error window, not a lost factor.
            if (ctx.onVerified) {
                await ctx.onVerified();
            }

            if (!await lease.renew()) {
                return false;
            }

            matched.lastUsedAt = new Date().toISOString();
            await this.repository.save(matched);

            // cache-borne single-use artifacts (email code, webauthn challenge
            // nonce) are consumed only once the unit of work committed — the
            // verify lock keeps the deferral race-free.
            if (input.kind === UserAuthenticatorKind.EMAIL) {
                await this.cache.drop(this.buildEmailCodeCacheKey(userId));
            }

            if (input.kind === UserAuthenticatorKind.WEBAUTHN) {
                await this.cache.drop(
                    this.buildWebauthnCacheKey(USER_AUTHENTICATOR_WEBAUTHN_AUTH_CACHE_PREFIX, userId),
                );
            }

            await this.resetAttempts(userId);

            await this.recordChallengeEvent(EventName.MFA_VERIFIED, userId, input.kind, ctx, matched);

            return true;
        } finally {
            await lease.stop();
            await this.releaseVerifyLock(lockKey, lock.value);
        }
    }

    protected async verifyTotp(device: UserAuthenticator, token: string): Promise<boolean> {
        if (!device.secret) {
            return false;
        }

        let seed : string;

        try {
            // key-id-addressed blob; one referencing an unknown or foreign
            // key fails closed as a verification failure, never a 500.
            seed = await this.cipher.decrypt(device.secret, device.realmId);
        } catch (e) {
            // ... but ONLY for blob-semantics failures. Infrastructure errors
            // (database outage, KEK misconfiguration) must bubble — mapping
            // them to `false` would burn throttle attempts on a blip.
            if (isRealmCipherBlobError(e)) {
                return false;
            }

            throw e;
        }

        let parameters : UserAuthenticatorTotpParameters = {
            algorithm: USER_AUTHENTICATOR_TOTP_ALGORITHM,
            digits: USER_AUTHENTICATOR_TOTP_DIGITS,
            period: USER_AUTHENTICATOR_TOTP_PERIOD,
        };

        if (device.parameters) {
            parameters = { ...parameters, ...JSON.parse(device.parameters) };
        }

        const totp = new TOTP({
            algorithm: parameters.algorithm,
            digits: parameters.digits,
            period: parameters.period,
            secret: Secret.fromBase32(seed),
        });

        const delta = totp.validate({ token: token.trim(), window: 1 });

        if (delta === null) {
            return false;
        }

        // Reject replay: the accepted step must strictly advance past the last
        // consumed one (RFC 6238 §5.2), so a captured code can't be reused
        // within its ±1 validation window. The per-user verify lock makes the
        // concurrent case (two verifies advancing the same step) safe.
        const step = Math.floor(Date.now() / 1000 / parameters.period) + delta;

        if (typeof parameters.counter === 'number' && step <= parameters.counter) {
            return false;
        }

        // persist the consumed step onto the device — the caller saves the row.
        device.parameters = JSON.stringify({ ...parameters, counter: step });

        return true;
    }

    protected async verifyRecovery(device: UserAuthenticator, code: string): Promise<boolean> {
        if (!device.codes) {
            return false;
        }

        const entries = JSON.parse(device.codes) as UserAuthenticatorRecoveryCode[];
        const normalized = code.trim().toLowerCase();

        for (const entry of entries) {
            if (entry.used_at) {
                continue;
            }

            if (await compare(normalized, entry.hash)) {
                entry.used_at = new Date().toISOString();
                device.codes = JSON.stringify(entries);

                return true;
            }
        }

        return false;
    }

    protected parseWebauthnParameters(device: UserAuthenticator): UserAuthenticatorWebauthnParameters | null {
        if (!device.parameters) {
            return null;
        }

        try {
            return JSON.parse(device.parameters) as UserAuthenticatorWebauthnParameters;
        } catch {
            return null;
        }
    }

    protected async verifyWebauthnDevice(
        userId: string,
        device: UserAuthenticator,
        response: string,
    ): Promise<number | null> {
        const ctx = this.assertWebauthn();

        const parameters = this.parseWebauthnParameters(device);

        if (!parameters) {
            return null;
        }

        let parsed : AuthenticationResponseJSON;

        try {
            parsed = JSON.parse(response) as AuthenticationResponseJSON;
        } catch {
            return null;
        }

        // the assertion identifies the credential — only verify against its row
        if (parsed.id !== parameters.credential_id) {
            return null;
        }

        const state = await this.cache.get<WebauthnChallengeState>(
            this.buildWebauthnCacheKey(USER_AUTHENTICATOR_WEBAUTHN_AUTH_CACHE_PREFIX, userId),
        );

        if (!state || state.expiresAt < Date.now()) {
            return null;
        }

        try {
            const result = await verifyWebauthnAuthentication(ctx, parsed, state.challenge, parameters);

            return result.verified ? result.newCounter : null;
        } catch {
            return null;
        }
    }

    protected async verifyEmail(userId: string, response: string): Promise<boolean> {
        const key = this.buildEmailCodeCacheKey(userId);
        const state = await this.cache.get<EmailCodeState>(key);

        if (!state || state.expiresAt < Date.now()) {
            return false;
        }

        // single-use — but the drop is deferred to the verify success block,
        // AFTER the onVerified hook ran, so a hook failure does not burn the
        // code (the verify lock keeps the deferral race-free).
        return compare(response.trim(), state.hash);
    }

    // ------------------------------------------------------------------

    async sendChallenge(
        userId: string,
        kind: `${UserAuthenticatorKind}`,
        ctx: UserAuthenticatorSendContext = {},
    ): Promise<void> {
        // Only email needs a server-issued challenge; TOTP/recovery are
        // client-derived (no-op keeps the endpoint uniform).
        if (kind !== UserAuthenticatorKind.EMAIL) {
            return;
        }

        this.assertMail();
        await this.assertNotThrottledOrRetry(userId);

        // require a CONFIRMED email factor — never mail a code to a user who
        // did not enroll email (no code-spray oracle).
        const devices = await this.repository.findAllWithSecretsByUser(userId, {
            kind: UserAuthenticatorKind.EMAIL,
            confirmed: true,
        });

        if (devices.length === 0) {
            return;
        }

        // email column is select:false — force-load it for the recipient.
        const user = await this.userRepository.findOneByWithEmail({ id: userId });

        if (!user || !user.email) {
            return;
        }

        // per-user send cooldown — an authenticated caller must not be able to
        // spray unlimited OTP mails. `add` is atomic set-if-absent, so the first
        // send stores the key and any resend within the window returns false.
        // Fails open on a cache error (a transient outage must not block a
        // legitimate code).
        let withinCooldown: boolean;

        try {
            withinCooldown = !(await this.cache.add(
                this.buildEmailSendCacheKey(userId),
                1,
                { ttl: USER_AUTHENTICATOR_EMAIL_SEND_COOLDOWN * 1_000 },
            ));
        } catch {
            withinCooldown = false;
        }

        if (withinCooldown) {
            throw new MfaThrottledError({ retryAfter: USER_AUTHENTICATOR_EMAIL_SEND_COOLDOWN });
        }

        const codeValue = generateNumericCode(USER_AUTHENTICATOR_EMAIL_CODE_LENGTH);

        await this.cache.set(
            this.buildEmailCodeCacheKey(userId),
            {
                hash: await hash(codeValue),
                expiresAt: Date.now() + (USER_AUTHENTICATOR_EMAIL_CODE_EXPIRES_IN_MINUTES * 60 * 1_000),
            } satisfies EmailCodeState,
            { ttl: USER_AUTHENTICATOR_EMAIL_CODE_EXPIRES_IN_MINUTES * 60 * 1_000 },
        );

        const mail = await this.mailTemplateRenderer!.render({
            template: MailTemplateName.MFA_EMAIL_OTP,
            params: {
                code: codeValue,
                expiresInMinutes: USER_AUTHENTICATOR_EMAIL_CODE_EXPIRES_IN_MINUTES,
            },
            locale: ctx.locale,
        });

        await this.mailClient!.send({
            to: user.email,
            ...mail,
        });
    }

    // ------------------------------------------------------------------

    async hasConfirmed(userId: string): Promise<boolean> {
        return this.repository.hasConfirmedByUser(userId);
    }

    async isChallengeRequired(userId: string): Promise<boolean> {
        if (!this.options.enabled) {
            return false;
        }

        return this.repository.hasConfirmedByUser(userId);
    }

    async challenge(
        userId: string,
        options: { issueMaterial?: boolean } = {},
    ): Promise<UserAuthenticatorChallengeStatus> {
        if (!this.options.enabled) {
            return {
                required: false,
                enrollmentRequired: false,
                kinds: [],
            };
        }

        const devices = await this.repository.findAllByUser(userId);
        const confirmed = devices.filter((device) => device.confirmed);

        const kinds = Array.from(new Set(confirmed.map((device) => device.kind)));

        const status : UserAuthenticatorChallengeStatus = {
            required: confirmed.length > 0,
            enrollmentRequired: !!this.options.required && confirmed.length === 0,
            kinds,
        };

        // WebAuthn needs server-issued request options as the challenge — build
        // them (and store the nonce) when the subject holds a webauthn factor.
        // Skipped when the caller only needs the requirement flags (issueMaterial
        // false): the enforcement chokepoints must not rotate an in-flight
        // ceremony's nonce nor run this extra query on every request.
        const issueMaterial = options.issueMaterial ?? true;

        if (issueMaterial && kinds.includes(UserAuthenticatorKind.WEBAUTHN) && this.options.webauthn) {
            const credentials = (await this.repository.findAllWithSecretsByUser(userId, {
                kind: UserAuthenticatorKind.WEBAUTHN,
                confirmed: true,
            }))
                .map((device) => this.parseWebauthnParameters(device))
                .filter((parameters): parameters is UserAuthenticatorWebauthnParameters => !!parameters)
                .map((parameters) => ({ id: parameters.credential_id, transports: parameters.transports }));

            const { options, challenge } = await buildWebauthnAuthenticationOptions(this.options.webauthn, credentials);

            await this.cache.set(
                this.buildWebauthnCacheKey(USER_AUTHENTICATOR_WEBAUTHN_AUTH_CACHE_PREFIX, userId),
                {
                    challenge,
                    expiresAt: Date.now() + (USER_AUTHENTICATOR_WEBAUTHN_CHALLENGE_WINDOW * 1_000),
                } satisfies WebauthnChallengeState,
                { ttl: USER_AUTHENTICATOR_WEBAUTHN_CHALLENGE_WINDOW * 1_000 },
            );

            status.challenge = { webauthn: options };
        }

        return status;
    }

    // ------------------------------------------------------------------

    protected assertEnabled(): void {
        if (!this.options.enabled) {
            throw new AuthupError({
                code: ErrorCode.MFA_NOT_CONFIGURABLE,
                message: 'Multi-factor authentication is not enabled.',
            });
        }
    }

    protected assertMail(): void {
        if (!this.mailClient || !this.mailTemplateRenderer) {
            throw new AuthupError({
                code: ErrorCode.MFA_NOT_CONFIGURABLE,
                message: 'Email-based multi-factor authentication requires a configured mail transport.',
            });
        }
    }

    protected assertWebauthn(): WebauthnContext {
        if (!this.options.webauthn) {
            throw new AuthupError({
                code: ErrorCode.MFA_NOT_CONFIGURABLE,
                message: 'WebAuthn requires a configured public URL (relying-party origin).',
            });
        }

        return this.options.webauthn;
    }

    // ------------------------------------------------------------------

    protected buildAttemptCacheKey(userId: string): string {
        return buildCacheKey({
            prefix: USER_AUTHENTICATOR_ATTEMPT_CACHE_PREFIX,
            key: userId,
        });
    }

    protected buildThrottleCacheKey(userId: string): string {
        return buildCacheKey({
            prefix: USER_AUTHENTICATOR_THROTTLE_CACHE_PREFIX,
            key: userId,
        });
    }

    protected buildEmailCodeCacheKey(userId: string): string {
        return buildCacheKey({
            prefix: USER_AUTHENTICATOR_EMAIL_CODE_CACHE_PREFIX,
            key: userId,
        });
    }

    protected buildEmailSendCacheKey(userId: string): string {
        return buildCacheKey({
            prefix: USER_AUTHENTICATOR_EMAIL_SEND_CACHE_PREFIX,
            key: userId,
        });
    }

    protected buildWebauthnCacheKey(prefix: string, userId: string): string {
        return buildCacheKey({ prefix, key: userId });
    }

    protected buildVerifyLockCacheKey(userId: string): string {
        return buildCacheKey({
            prefix: USER_AUTHENTICATOR_VERIFY_LOCK_CACHE_PREFIX,
            key: userId,
        });
    }

    protected async acquireVerifyLock(key: string): Promise<VerifyLock> {
        const value = randomUUID();

        try {
            return (await this.cache.add(key, value, { ttl: USER_AUTHENTICATOR_VERIFY_LOCK_TTL })) ?
                { status: 'acquired', value } :
                { status: 'busy' };
        } catch {
            return { status: 'unavailable' };
        }
    }

    protected maintainVerifyLock(key: string, value: string): VerifyLockLease {
        let owned = true;
        let pending : Promise<void> | undefined;

        const queueRenewal = () => {
            if (!owned || pending) {
                return pending;
            }

            pending = this.cache
                .renewIfValue(key, value, USER_AUTHENTICATOR_VERIFY_LOCK_TTL)
                .then((renewed) => {
                    owned = renewed;
                })
                .catch(() => {
                    owned = false;
                })
                .finally(() => {
                    pending = undefined;
                });

            return pending;
        };

        const timer = setInterval(queueRenewal, USER_AUTHENTICATOR_VERIFY_LOCK_RENEW_INTERVAL);

        return {
            renew: async () => {
                await queueRenewal();

                return owned;
            },
            stop: async () => {
                clearInterval(timer);
                await pending;
            },
        };
    }

    protected async releaseVerifyLock(key: string, value: string): Promise<void> {
        try {
            await this.cache.dropIfValue(key, value);
        } catch {
            // Best-effort release; the renewable lock TTL bounds a stranded key.
        }
    }

    protected async assertNotThrottled(userId: string): Promise<void> {
        const key = this.buildThrottleCacheKey(userId);

        // `has` first: a cache read answers a miss when the backend is
        // unreachable, which would lift a lockout. `has` fails with the
        // backend, so the callers' fail-closed handling still applies.
        if (!await this.cache.has(key)) {
            return;
        }

        const lockedUntil = await this.cache.get<number>(key);

        if (typeof lockedUntil === 'number' && lockedUntil > Date.now()) {
            throw new MfaThrottledError({ retryAfter: Math.ceil((lockedUntil - Date.now()) / 1_000) });
        }
    }

    // Throttle gate for the throwing entry points (confirm / confirmWebauthn /
    // sendChallenge). Mirrors verify()'s fail-closed posture: a genuine lockout
    // surfaces unchanged, while an unreadable throttle counter (cache outage) is
    // treated as a lockout — the caller is told to retry (429) rather than the
    // outage bubbling up as an internal 500.
    protected async assertNotThrottledOrRetry(userId: string): Promise<void> {
        try {
            await this.assertNotThrottled(userId);
        } catch (e) {
            if (isMfaThrottledError(e)) {
                throw e;
            }

            throw new MfaThrottledError({ retryAfter: USER_AUTHENTICATOR_ATTEMPT_LOCK_FACTOR });
        }
    }

    protected async bumpAttempts(userId: string): Promise<void> {
        const key = this.buildAttemptCacheKey(userId);

        // Atomic increment — concurrent failures (verify OR confirm) each get
        // a distinct count, so the exponential backoff never under-counts.
        let count : number;

        try {
            count = await this.cache.increment(key, 1, { ttl: USER_AUTHENTICATOR_ATTEMPT_WINDOW * 1_000 });
        } catch {
            // a non-numeric value at the key (legacy JSON state) — reset and
            // re-count; a genuine cache outage rethrows from the drop.
            await this.cache.drop(key);
            count = await this.cache.increment(key, 1, { ttl: USER_AUTHENTICATOR_ATTEMPT_WINDOW * 1_000 });
        }

        const delay = Math.min(
            USER_AUTHENTICATOR_ATTEMPT_LOCK_MAX,
            USER_AUTHENTICATOR_ATTEMPT_LOCK_FACTOR * (2 ** (count - 1)),
        );

        await this.cache.set(
            this.buildThrottleCacheKey(userId),
            Date.now() + (delay * 1_000),
            { ttl: delay * 1_000 },
        );
    }

    protected async resetAttempts(userId: string): Promise<void> {
        await this.cache.dropMany([
            this.buildAttemptCacheKey(userId),
            this.buildThrottleCacheKey(userId),
        ]);
    }

    // ------------------------------------------------------------------

    protected async recordEvent(
        name: `${EventName}`,
        entity: UserAuthenticator,
    ): Promise<void> {
        const requestContext = this.requestContext ? this.requestContext() : undefined;

        await this.eventService?.record({
            scope: EventScope.IDENTITY,
            name,
            refType: EventRefType.USER_AUTHENTICATOR,
            refId: entity.id,
            references: [{ refType: EntityType.USER, refId: entity.userId }],
            actorType: IdentityType.USER,
            actorId: entity.userId,
            realmId: entity.realmId,
            sessionId: requestContext?.sessionId ?? null,
            data: { kind: entity.kind },
        });
    }

    protected async recordChallengeEvent(
        name: `${EventName}`,
        userId: string,
        kind: string,
        ctx: UserAuthenticatorVerifyContext,
        entity?: UserAuthenticator,
    ): Promise<void> {
        await this.eventService?.record({
            scope: EventScope.IDENTITY,
            name,
            refType: EventRefType.USER,
            refId: userId,
            references: [
                { refType: EntityType.CLIENT, refId: ctx.clientId ?? null },
                { refType: EntityType.USER_AUTHENTICATOR, refId: entity?.id ?? null },
            ],
            actorType: IdentityType.USER,
            actorId: userId,
            clientId: ctx.clientId ?? null,
            realmId: entity?.realmId ?? null,
            sessionId: ctx.sessionId ?? null,
            requestIpAddress: ctx.ipAddress ?? null,
            requestUserAgent: ctx.userAgent ?? null,
            data: { kind },
        });
    }
}
