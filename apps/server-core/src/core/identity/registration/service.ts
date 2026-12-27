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
    UserValidator,
} from '@authup/core-kit';
import { resolveRealmFeature } from '../../entities/realm/settings.ts';
import { createNanoID } from '@authup/kit';
import { EntityNotFoundError, ValidationError } from '@authup/errors';
import { RegistrationDisabledError } from './error.ts';
import { randomBytes } from 'node:crypto';
import type { Logger } from '@authup/server-kit';
import { Container } from 'validup';
import { describeError, digestSHA256 } from '../../../utils/index.ts';
import { UserCredentialsService } from '../../authentication/credential/entities/user/module.ts';
import type {
    IRegistrationService,
    RegistrationResult,
    RegistrationServiceContext,
    RegistrationServiceOptions,
} from './types.ts';
import type { IMailClient, IMailTemplateRenderer } from '../../mail/types.ts';
import { MailTemplateName } from '../../mail/index.ts';
import type { IEventService, IRealmRepository, IUserRepository } from '../../entities/index.ts';
import type { IdentityWorkflowContext } from '../types.ts';

export class RegistrationService implements IRegistrationService {
    protected options: RegistrationServiceOptions;

    protected mailClient: IMailClient;

    protected mailTemplateRenderer: IMailTemplateRenderer;

    protected repository: IUserRepository;

    protected realmRepository: IRealmRepository;

    protected eventService?: IEventService;

    protected logger?: Logger;

    constructor(ctx: RegistrationServiceContext) {
        this.options = ctx.options;
        this.mailClient = ctx.mailClient;
        this.mailTemplateRenderer = ctx.mailTemplateRenderer;
        this.repository = ctx.repository;
        this.realmRepository = ctx.realmRepository;
        this.eventService = ctx.eventService;
        this.logger = ctx.logger;
    }

    async register(data: Record<string, any>, context?: IdentityWorkflowContext): Promise<RegistrationResult> {
        if (!this.options.registrationEnabled) {
            throw new RegistrationDisabledError();
        }

        const validator = new Container({});

        validator.mount(new UserValidator({
            pathsToInclude: ['email', 'name', 'password', 'realmId'],
            passwordMinLength: this.options.passwordMinLength,
        }));

        const validated = await validator.run(data, { group: 'create' });

        await this.repository.validateRelations(validated);

        // the realm may narrow what the deployment allows (#4002)
        const realm = await this.realmRepository.resolve(validated.realmId, true);

        await this.realmRepository.loadSettings([realm]);

        if (!resolveRealmFeature(realm, 'registrationEnabled', this.options.registrationEnabled)) {
            throw new RegistrationDisabledError();
        }

        const emailVerificationEnabled = resolveRealmFeature(
            realm,
            'emailVerificationEnabled',
            this.options.emailVerificationEnabled,
        );

        // the code is mailed, only its digest is stored, so reading the table
        // yields nothing that activates an account.
        let activateCode : string | undefined;

        if (emailVerificationEnabled) {
            validated.active = false;
            activateCode = randomBytes(32).toHex();
            validated.activateHash = digestSHA256(activateCode);
        } else {
            validated.active = true;
        }

        const entity = this.repository.create(validated);

        const credentialsService = new UserCredentialsService();

        entity.password = entity.password || createNanoID(64);
        entity.password = await credentialsService.protect(entity.password);

        entity.realmId = realm.id;

        await this.repository.save(entity);

        if (emailVerificationEnabled) {
            try {
                const activateUrl = this.options.publicUrl ?
                    `${this.options.publicUrl.replace(/\/+$/, '')}/activate?token=${activateCode}` :
                    undefined;

                const mail = await this.mailTemplateRenderer.render({
                    template: MailTemplateName.REGISTRATION_ACTIVATION,
                    params: { code: activateCode!, url: activateUrl },
                    locale: context?.locale,
                });

                await this.mailClient.send({
                    to: entity.email,
                    ...mail,
                });
            } catch (e) {
                this.logger?.error(describeError(e, 'The activation mail could not be sent.'));

                await this.repository.remove(entity);

                throw new ValidationError('Registration failed. Could not send activation email.');
            }
        }

        await this.eventService?.record({
            scope: EventScope.IDENTITY,
            name: EventName.REGISTER,
            refType: EventRefType.USER,
            refId: entity.id,
            references: [],
            actorType: IdentityType.USER,
            actorId: entity.id,
            actorName: entity.name,
            realmId: entity.realmId,
        });

        return { active: entity.active };
    }

    async activate(data: { token: string }): Promise<void> {
        const entity = await this.repository.findOneBy({ activateHash: digestSHA256(data.token) });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        // Following the mailed code IS the proof of control over the address,
        // and it is the only place authup obtains one — which is why the claim
        // is stamped here rather than derived from `active` (#3519).
        const merged = this.repository.merge(entity, {
            active: true,
            activateHash: null,
            emailVerified: true,
        });

        await this.repository.save(merged);

        await this.eventService?.record({
            scope: EventScope.IDENTITY,
            name: EventName.ACCOUNT_ACTIVATED,
            refType: EventRefType.USER,
            refId: merged.id,
            references: [],
            actorType: IdentityType.USER,
            actorId: merged.id,
            actorName: merged.name,
            realmId: merged.realmId,
        });
    }
}
