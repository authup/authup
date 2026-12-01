/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IIdentityResolver } from '../../resolver/types.ts';
import type { EffectivePermission } from '@authup/core-kit';
import type { ActorContext } from '@authup/server-kit';
import type { IIdentityPermissionProvider, IdentityPermissionSubject } from '../types.ts';

export type EffectivePermissionServiceContext = {
    identityResolver: IIdentityResolver,
    identityPermissionProvider: Pick<IIdentityPermissionProvider, 'getSourcedFor'>,
};

export interface IEffectivePermissionService {
    getFor(subject: IdentityPermissionSubject, actor: ActorContext): Promise<EffectivePermission[]>;
}
