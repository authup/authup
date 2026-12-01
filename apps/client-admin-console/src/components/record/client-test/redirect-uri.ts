/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isSimpleURLMatch } from '@authup/kit';

/** The client's redirect URIs: one comma-joined column. */
export function splitRedirectURIs(value: string | null | undefined) : string[] {
    if (!value) {
        return [];
    }

    return value.split(',').filter((entry) => entry.length > 0);
}

export function joinRedirectURIs(list: string[]) : string | null {
    return list.length > 0 ? list.join(',') : null;
}

export function withRedirectURI(list: string[], uri: string) : string[] {
    return list.includes(uri) ? list : [...list, uri];
}

export function withoutRedirectURI(list: string[], uri: string) : string[] {
    return list.filter((entry) => entry !== uri);
}

/**
 * Another entry that already accepts `uri`, the way the authorize
 * endpoint matches: removing the literal entry would not stop codes there.
 */
export function findCoveringPattern(list: string[], uri: string) : string | undefined {
    if (list.includes(uri)) {
        return undefined;
    }

    return list.find((entry) => isSimpleURLMatch(uri, entry));
}

/** The entries a request may name verbatim: a pattern is no redirect URI. */
export function filterLiteralRedirectURIs(list: string[]) : string[] {
    return list.filter((entry) => !entry.includes('*'));
}
