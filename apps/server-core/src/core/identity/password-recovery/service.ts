/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    EventName,
    EventRefType,
    EventScope,
    IdentityType,
    USER_PASSWORD_MAX_LENGTH,
    USER_PASSWORD_MIN_LENGTH,
} from '@authup/core-kit';
import { EntityNotFoundError, ValidationError } from '@authup/errors';
import { PasswordRecoveryDisabledError } from './disabled.ts';
import { EmailVerificationRequiredError } from './email-verification-required.ts';
import { ResetTokenExpiredError } from './token-expired.ts';
import { createValidator } from '@validup/zod';
import { randomBytes } from 'node:crypto';
import type { Logger } from '@authup/server-kit';
import { Container } from 'validup';
import { describeError, digestSHA256 } from '../../../utils/index.ts';
import { z } from 'zod';
import { UserCredentialsService } from '../../authentication/credential/entities/user/module.ts';
import type {
    IPasswordRecoveryService,
    PasswordForgotResult,
    PasswordRecoveryServiceContext,
    PasswordRecoveryServiceOptions,
    PasswordResetResult,
    PasswordResetState,
} from './types.ts';
import type { IMailClient, IMailTemplateRenderer } from '../../mail/types.ts';
import { MailTemplateName } from '../../mail/index.ts';
import type { IEventService, IRealmRepository, IUserRepository } from '../../entities/index.ts';
import type { IdentityWorkflowContext } from '../types.ts';
import type { ISessionManager } from '../../authentication/session/types.ts';
import { PASSWORD_RESET_COOLDOWN_SECONDS, PASSWORD_RESET_EXPIRES_IN_MINUTES } from './constants.ts';
import type { Realm, User } from '@authup/core-kit';
import { resolveRealmFeature } from '../../entities/realm/settings.ts';

export class PasswordRecoveryService implements IPasswordRecoveryService {
    protected options: PasswordRecoveryServiceOptions;

    protected repository: IUserRepository;

    protected realmRepository: IRealmRepository;

    protected mailClient: IMailClient;

    protected mailTemplateRenderer: IMailTemplateRenderer;

    protected eventService?: IEventService;

    protected sessionManager?: ISessionManager;

    protected logger?: Logger;

    constructor(ctx: PasswordRecoveryServiceContext) {
        this.options = ctx.options;
        this.repository = ctx.repository;
        this.realmRepository = ctx.realmRepository;
        this.mailClient = ctx.mailClient;
        this.mailTemplateRenderer = ctx.mailTemplateRenderer;
        this.eventService = ctx.eventService;
        this.sessionManager = ctx.sessionManager;
        this.logger = ctx.logger;
    }

    async forgotPassword(data: Record<string, any>, context?: IdentityWorkflowContext): Promise<PasswordForgotResult> {
        if (!this.options.passwordRecoveryEnabled) {
            throw new PasswordRecoveryDisabledError();
        }

        if (!this.options.emailVerificationEnabled) {
            throw new EmailVerificationRequiredError('Email verification is not enabled, but required to reset a password.');
        }

        const validated = await this.runForgotPasswordValidator(data);

        const realm = await this.realmRepository.resolve(validated.realmId, true);

        await this.assertRealmAllows(realm, true);

        const where: Record<string, any> = {
            ...(validated.name ? { name: validated.name } : {}),
            ...(validated.email ? { email: validated.email } : {}),
            realmId: realm.id,
        };

        const resetExpires = new Date(
            Date.now() + (1000 * 60 * PASSWORD_RESET_EXPIRES_IN_MINUTES),
        ).toISOString();

        const entity = await this.repository.findOneByWithEmail(where);

        // an unknown account is answered like a known one, so the endpoint
        // does not tell which names and addresses exist.
        if (!entity) {
            return { resetExpires };
        }

        // the code is mailed, only its digest is stored, so reading the table
        // yields nothing that resets a password.
        const resetCode = randomBytes(32).toHex();
        const resetHash = digestSHA256(resetCode);

        // the code is stored before the mail goes out, under the lock of the
        // row: of requests arriving together one stores its code, and the
        // others find it inside the cooldown.
        const claim = await this.claimReset(entity.id, { resetHash, resetExpires });

        // inside the cooldown nothing is sent or written, and the answer is
        // the one an unknown account gets.
        if (!claim) {
            return { resetExpires };
        }

        const { entity: merged, previous } = claim;

        try {
            // realmId MUST ride the link: resetPassword resolves the realm
            // from the request and filters the lookup by it, so a realm-less
            // link resolves to the master realm and never matches a
            // non-master user.
            const resetUrl = this.options.publicUrl ?
                `${this.options.publicUrl.replace(/\/+$/, '')}/password-reset` +
                `?token=${encodeURIComponent(resetCode)}` +
                `&realmId=${encodeURIComponent(merged.realmId)}` :
                undefined;

            const mail = await this.mailTemplateRenderer.render({
                template: MailTemplateName.PASSWORD_RESET,
                params: {
                    code: resetCode,
                    url: resetUrl,
                    expiresInMinutes: PASSWORD_RESET_EXPIRES_IN_MINUTES,
                },
                locale: context?.locale,
            });

            await this.mailClient.send({
                to: merged.email,
                ...mail,
            });
        } catch (e) {
            this.logger?.error(describeError(e, 'The password reset mail could not be sent.'));

            // a code nobody received is taken back: the account holds what
            // it held before the request.
            await this.releaseReset(merged.id, resetHash, previous);

            throw new ValidationError('Password recovery failed. Could not send reset email.');
        }

        await this.eventService?.record({
            scope: EventScope.IDENTITY,
            name: EventName.PASSWORD_RESET_REQUESTED,
            refType: EventRefType.USER,
            refId: merged.id,
            references: [],
            actorType: IdentityType.USER,
            actorId: merged.id,
            actorName: merged.name,
            realmId: merged.realmId,
        });

        return { resetExpires: merged.resetExpires! };
    }

    /**
     * Store a new code on the account unless one was issued inside the
     * cooldown, and answer the row with what it held before.
     */
    protected async claimReset(
        id: string,
        next: PasswordResetState,
    ): Promise<{ entity: User, previous: PasswordResetState } | null> {
        return this.repository.transaction(async (repository) => {
            // the locking read comes first; the recovery columns are read
            // after it, since a plain lookup does not select them.
            const locked = await repository.findOneBy({ id });
            const current = locked ? await repository.findOneByWithEmail({ id }) : null;

            if (!current || this.isResetCoolingDown(current)) {
                return null;
            }

            const previous: PasswordResetState = {
                resetHash: current.resetHash ?? null,
                resetExpires: current.resetExpires ?? null,
            };

            const entity = await repository.save(repository.merge(current, next));

            return { entity, previous };
        }, { lock: 'write-non-key' });
    }

    /**
     * Put back what the account held before a code that was never mailed,
     * unless the row has moved on since (a reset, a new password).
     */
    protected async releaseReset(id: string, resetHash: string, previous: PasswordResetState): Promise<void> {
        await this.repository.transaction(async (repository) => {
            const locked = await repository.findOneBy({ id });
            const current = locked ? await repository.findOneByWithEmail({ id }) : null;

            if (!current || current.resetHash !== resetHash) {
                return;
            }

            await repository.save(repository.merge(current, previous));
        }, { lock: 'write-non-key' });
    }

    /**
     * Whether a code was issued to the account less than the cooldown ago.
     * The issue time is the stored expiry minus the validity window.
     */
    protected isResetCoolingDown(entity: User): boolean {
        if (!entity.resetHash || !entity.resetExpires) {
            return false;
        }

        const issuedAt = new Date(entity.resetExpires).getTime() - (1000 * 60 * PASSWORD_RESET_EXPIRES_IN_MINUTES);

        return Number.isFinite(issuedAt) &&
            Date.now() - issuedAt < 1000 * PASSWORD_RESET_COOLDOWN_SECONDS;
    }

    async resetPassword(data: Record<string, any>): Promise<PasswordResetResult> {
        if (!this.options.passwordRecoveryEnabled) {
            throw new PasswordRecoveryDisabledError();
        }

        const validated = await this.runResetPasswordValidator(data);

        await this.repository.validateRelations(validated);

        const realm = await this.realmRepository.resolve(validated.realmId, true);

        await this.assertRealmAllows(realm, false);

        const where: Record<string, any> = {
            ...(validated.name ? { name: validated.name } : {}),
            ...(validated.email ? { email: validated.email } : {}),
            resetHash: digestSHA256(validated.token),
            realmId: realm.id,
        };

        const entity = await this.repository.findOneByWithEmail(where);

        if (!entity) {
            throw new EntityNotFoundError();
        }

        if (!entity.resetExpires || new Date(entity.resetExpires) < new Date()) {
            throw new ResetTokenExpiredError();
        }

        const credentialsService = new UserCredentialsService();
        const hashedPassword = await credentialsService.protect(validated.password);

        const { merged, revocation } = await this.repository.transaction(async (repository) => {
            // The row may have moved on while the password was hashed: another
            // request used the code, or a change voided it.
            const locked = await repository.findOneBy({ id: entity.id });
            const current = locked ? await repository.findOneByWithEmail({ id: entity.id }) : null;

            if (!current || current.resetHash !== where.resetHash) {
                throw new EntityNotFoundError();
            }

            const merged = await repository.save(repository.merge(current, {
                resetAt: new Date().toISOString(),
                resetHash: null,
                resetExpires: null,
                password: hashedPassword,
            }));

            return {
                merged,
                revocation: this.sessionManager ?
                    await repository.recordSessionRevocation({ sub: merged.id, subKind: IdentityType.USER }) :
                    undefined,
            };
        }, { lock: 'write-non-key' });

        if (revocation) {
            await this.sessionManager?.completeRevocation(revocation);
        }

        await this.eventService?.record({
            scope: EventScope.IDENTITY,
            name: EventName.PASSWORD_RESET_COMPLETED,
            refType: EventRefType.USER,
            refId: merged.id,
            references: [],
            actorType: IdentityType.USER,
            actorId: merged.id,
            actorName: merged.name,
            realmId: merged.realmId,
        });

        return { resetAt: merged.resetAt! };
    }

    /**
     * The realm may narrow what the deployment allows (#4002). A reset
     * request also needs verified mail; completing one only the recovery.
     */
    protected async assertRealmAllows(realm: Realm, request: boolean) : Promise<void> {
        await this.realmRepository.loadSettings([realm]);

        if (!resolveRealmFeature(realm, 'passwordRecoveryEnabled', this.options.passwordRecoveryEnabled)) {
            throw new PasswordRecoveryDisabledError();
        }

        if (
            request &&
            !resolveRealmFeature(realm, 'emailVerificationEnabled', this.options.emailVerificationEnabled)
        ) {
            throw new EmailVerificationRequiredError('Email verification is not enabled, but required to reset a password.');
        }
    }

    private async runForgotPasswordValidator(data: Record<string, any>) {
        const validator = new Container<any>({});

        const oneOfContainer = new Container({ oneOf: true });

        oneOfContainer.mount(
            'email',
            createValidator(
                z.string()
                    .trim()
                    .toLowerCase()
                    .email()
                    .regex(/^[^A-Z]+$/, { message: 'Email must be lowercase.' }),
            ),
        );

        oneOfContainer.mount(
            'name',
            createValidator(z.string().trim().toLowerCase().min(1)),
        );

        validator.mount(oneOfContainer);

        validator.mount(
            'realmId',
            { optional: true },
            createValidator(z.uuid().nullable()),
        );

        return validator.run(data);
    }

    private async runResetPasswordValidator(data: Record<string, any>) {
        const validator = new Container<any>({});

        const oneOfContainer = new Container({ oneOf: true });

        oneOfContainer.mount(
            'email',
            createValidator(
                z.string()
                    .trim()
                    .toLowerCase()
                    .email()
                    .regex(/^[^A-Z]+$/, { message: 'Email must be lowercase.' }),
            ),
        );
        oneOfContainer.mount(
            'name',
            createValidator(z.string().trim().toLowerCase().min(1)),
        );

        validator.mount(oneOfContainer);

        validator.mount(
            'realmId',
            { optional: true },
            createValidator(z.uuid().nullable()),
        );

        validator.mount(
            'token',
            createValidator(z.string().min(3).max(256)),
        );

        validator.mount(
            'password',
            createValidator(
                z.string()
                    .min(this.options.passwordMinLength ?? USER_PASSWORD_MIN_LENGTH)
                    .max(USER_PASSWORD_MAX_LENGTH),
            ),
        );

        return validator.run(data);
    }
}
