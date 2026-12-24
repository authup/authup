/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ScopeName } from '@authup/core-kit';
import { ForbiddenError } from '@ebec/http';
import type { HandlerInterface } from '@routup/decorators';
import type { IAppEvent } from 'routup';
import { useRequestIdentityOrFail, useRequestScopes } from '../../../request/index.ts';

/**
 * For a route that acts on the caller's own account without a permission:
 * a token without the `global` scope delegates none of that authority.
 */
export class ForceGlobalScopeMiddleware implements HandlerInterface {
    public run(event: IAppEvent) {
        useRequestIdentityOrFail(event);

        if (!useRequestScopes(event).includes(ScopeName.GLOBAL)) {
            throw new ForbiddenError('The global scope is required.');
        }

        return event.next();
    }
}
