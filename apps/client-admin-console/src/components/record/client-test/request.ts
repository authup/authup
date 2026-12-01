/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { buildURL } from '@authup/kit';
import type { ClientTestAuthorizeInput } from './types.ts';

/** The console route the authorization server sends a test's result to. */
export const CLIENT_TEST_CALLBACK_PATH = '/clients/test/callback';

export function buildAuthorizeURL(input: ClientTestAuthorizeInput) : string {
    const url = buildURL(input.apiUrl, 'authorize');

    url.searchParams.set('client_id', input.clientId);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('redirect_uri', input.redirectUri);

    if (input.scopes.length > 0) {
        url.searchParams.set('scope', input.scopes.join(' '));
    }

    url.searchParams.set('state', input.state);
    url.searchParams.set('nonce', input.nonce);
    url.searchParams.set('code_challenge', input.challenge);
    url.searchParams.set('code_challenge_method', 'S256');

    const optional : [string, string | number | undefined][] = [
        ['prompt', input.prompt],
        ['ui_locales', input.uiLocales],
        ['login_hint', input.loginHint],
        ['max_age', input.maxAge],
        ['acr_values', input.acrValues],
    ];

    for (const [key, value] of optional) {
        if (typeof value === 'number' || (typeof value === 'string' && value.length > 0)) {
            url.searchParams.set(key, `${value}`);
        }
    }

    return url.href;
}
