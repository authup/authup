/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IAppEvent } from 'routup';
import { ScopeName } from '@authup/core-kit';
import type { ActorContext } from '@authup/server-kit';
import { useRequestPermissionEvaluator } from '../permission/helper.ts';
import { useRequestPolicyGrants } from '../permission/module.ts';
import { useRequestIdentity } from './identity.ts';
import { useRequestScopes } from './scopes.ts';

export function buildActorContext(event: IAppEvent): ActorContext {
    const identity = useRequestIdentity(event);
    const permissionEvaluator = useRequestPermissionEvaluator(event);

    return {
        permissionEvaluator,
        identity: identity ? identity.raw : undefined,
        grants: identity ?
            // scope-gated: a token without `global` delegates nothing
            () => useRequestPolicyGrants(event, { type: identity.type, id: identity.id }) :
            undefined,
        ...(identity ? { scopeRestricted: !useRequestScopes(event).includes(ScopeName.GLOBAL) } : {}),
    };
}
