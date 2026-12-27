/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Logger } from '@authup/server-kit';
import type { IMailClient, IMailTemplateRenderer } from '../../mail/types.ts';
import type { IEventService, IRealmRepository, IUserRepository } from '../../entities/index.ts';
import type { IdentityWorkflowContext } from '../types.ts';

export type RegistrationServiceOptions = {
    registrationEnabled?: boolean,
    emailVerificationEnabled?: boolean,
    publicUrl?: string,
    passwordMinLength?: number,
};

export type RegistrationServiceContext = {
    options: RegistrationServiceOptions,
    mailClient: IMailClient,
    mailTemplateRenderer: IMailTemplateRenderer,
    repository: IUserRepository,
    realmRepository: IRealmRepository,
    eventService?: IEventService,
    logger?: Logger,
};

export type RegistrationResult = {
    active: boolean,
};

export interface IRegistrationService {
    register(data: Record<string, any>, context?: IdentityWorkflowContext): Promise<RegistrationResult>;
    activate(data: { token: string }): Promise<void>;
}
