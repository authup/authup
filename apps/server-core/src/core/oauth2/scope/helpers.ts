/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ScopeName } from '@authup/core-kit';
import { OAuth2ScopeError, hasOAuth2Scopes, unwrapOAuth2Scope } from '@authup/specs';

/**
 * The scope a request is granted: every scope bound to the client when it
 * names none, else the requested ones the client has. A scope the client lacks
 * is left out (OpenID Connect Core 3.1.2.1) and the token response reports what
 * was granted. `openid` is the exception: without it the login would silently
 * yield no id_token, so it is refused, as is a request that keeps nothing.
 */
export function resolveGrantedScope(scopeNames: string[], requested?: string | null) : string {
    if (!requested) {
        return scopeNames.join(' ');
    }

    if (hasOAuth2Scopes(requested, ScopeName.GLOBAL)) {
        return requested;
    }

    const scopes = unwrapOAuth2Scope(requested);
    const granted = scopes.filter((scope) => scopeNames.includes(scope));

    if (
        granted.length === 0 ||
        (scopes.includes(ScopeName.OPEN_ID) && !granted.includes(ScopeName.OPEN_ID))
    ) {
        throw OAuth2ScopeError.insufficient();
    }

    return granted.join(' ');
}
