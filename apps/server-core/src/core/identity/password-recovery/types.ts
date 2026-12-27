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
import type { ISessionManager } from '../../authentication/session/types.ts';

export type PasswordRecoveryServiceOptions = {
    passwordRecoveryEnabled?: boolean,
    emailVerificationEnabled?: boolean,
    publicUrl?: string,
    passwordMinLength?: number,
};

export type PasswordRecoveryServiceContext = {
    options: PasswordRecoveryServiceOptions,
    mailClient: IMailClient,
    mailTemplateRenderer: IMailTemplateRenderer,
    repository: IUserRepository,
    realmRepository: IRealmRepository,
    eventService?: IEventService,
    logger?: Logger,
    /**
     * Ends every session of the user once its password is reset.
     */
    sessionManager?: ISessionManager,
};

export type PasswordForgotResult = {
    resetExpires: string,
};

export type PasswordResetState = {
    resetHash: string | null,
    resetExpires: string | null,
};

export type PasswordResetResult = {
    resetAt: string,
};

export interface IPasswordRecoveryService {
    forgotPassword(data: Record<string, any>, context?: IdentityWorkflowContext): Promise<PasswordForgotResult>;
    resetPassword(data: Record<string, any>): Promise<PasswordResetResult>;
}
