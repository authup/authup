/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * The origin of a url, or undefined for a string that is none.
 */
export function readRemotePolicyOrigin(input: string) : string | undefined {
    try {
        return new URL(input).origin;
    } catch {
        return undefined;
    }
}

/**
 * Whether a url may be requested under the given origins: any url when
 * there are none.
 */
export function isRemotePolicyOriginAllowed(url: string, origins: readonly string[] = []) : boolean {
    if (origins.length === 0) {
        return true;
    }

    const origin = readRemotePolicyOrigin(url);

    return typeof origin !== 'undefined' &&
        origins.some((entry) => readRemotePolicyOrigin(entry) === origin);
}
