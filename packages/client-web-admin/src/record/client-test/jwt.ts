/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isObject } from '@authup/kit';
import type { ClientTestDecodedJWT } from './types.ts';

function decodeSegment(segment: string) : Record<string, unknown> | undefined {
    try {
        const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
        const binary = atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '='));
        const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
        const value : unknown = JSON.parse(new TextDecoder().decode(bytes));

        return isObject(value) ? value as Record<string, unknown> : undefined;
    } catch {
        return undefined;
    }
}

/** Header and claims of a JWT, unverified: for display only. */
export function decodeJWT(token: string) : ClientTestDecodedJWT | undefined {
    const parts = token.split('.');

    if (parts.length !== 3) {
        return undefined;
    }

    const header = decodeSegment(parts[0]!);
    const payload = decodeSegment(parts[1]!);

    if (!header || !payload) {
        return undefined;
    }

    return { header, payload };
}
