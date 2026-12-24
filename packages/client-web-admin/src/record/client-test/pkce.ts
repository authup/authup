/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientTestPKCE } from './types.ts';

export function encodeBase64URL(bytes: Uint8Array) : string {
    let binary = '';

    for (const byte of bytes) {
        binary += String.fromCharCode(byte);
    }

    return btoa(binary)
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
}

/** A random base64url string of `size` bytes, for state, nonce and verifier. */
export function createRandomString(size = 32) : string {
    return encodeBase64URL(crypto.getRandomValues(new Uint8Array(size)));
}

/** An RFC 7636 verifier and its S256 challenge. */
export async function createPKCE() : Promise<ClientTestPKCE> {
    const verifier = createRandomString();
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));

    return { verifier, challenge: encodeBase64URL(new Uint8Array(digest)) };
}
