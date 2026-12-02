/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { buildURL, isSimpleURLMatch } from '@authup/kit';

export type ClientAuthorizeURLInput = {
    apiUrl: string,
    clientId: string,
    redirectUri?: string,
    scopes: string[],
    state?: string,
    nonce?: string,
    challenge?: string,
    prompt?: string,
    uiLocales?: string,
    loginHint?: string,
    maxAge?: number,
    acrValues?: string,
};

/**
 * An authorize link. Without state, nonce and challenge it is a plain link
 * for another system to use, which adds its own.
 */
export function buildClientAuthorizeURL(input: ClientAuthorizeURLInput) : string {
    const url = buildURL(input.apiUrl, 'authorize');

    url.searchParams.set('client_id', input.clientId);
    url.searchParams.set('response_type', 'code');

    if (input.redirectUri) {
        url.searchParams.set('redirect_uri', input.redirectUri);
    }

    if (input.scopes.length > 0) {
        url.searchParams.set('scope', input.scopes.join(' '));
    }

    if (input.challenge) {
        url.searchParams.set('code_challenge', input.challenge);
        url.searchParams.set('code_challenge_method', 'S256');
    }

    const optional : [string, string | number | undefined][] = [
        ['state', input.state],
        ['nonce', input.nonce],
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

/** The client's registered redirect URIs and patterns: one comma-joined column. */
export function readClientRedirectEntries(value: string | null | undefined) : string[] {
    if (!value) {
        return [];
    }

    return value.split(',').filter((entry) => entry.length > 0);
}

export function isRedirectPattern(entry: string) : boolean {
    return entry.includes('*');
}

/**
 * The registered entry that accepts a redirect URI, matched the way the
 * authorize endpoint matches; none means authorize refuses it.
 */
export function findAcceptingRedirectEntry(uri: string, entries: string[]) : string | undefined {
    return entries.find((entry) => isSimpleURLMatch(uri, entry));
}

export async function copyToClipboard(value: string) : Promise<boolean> {
    try {
        await navigator.clipboard.writeText(value);

        return true;
    } catch {
        return false;
    }
}
