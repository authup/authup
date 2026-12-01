/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

export type ClientTestPKCE = {
    verifier: string,
    challenge: string,
};

export type ClientTestAuthorizeInput = {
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

/** A started run, kept in session storage until its code is exchanged. */
export type ClientTestAttempt = {
    clientId: string,
    state: string,
    nonce: string,
    verifier: string,
    redirectUri: string,
    scopes: string[],
    createdAt: number,
};

/** What the callback page received for an attempt. */
export type ClientTestCallbackResult = {
    code?: string,
    error?: string,
    errorDescription?: string,
};

export type ClientTestDecodedJWT = {
    header: Record<string, unknown>,
    payload: Record<string, unknown>,
};
