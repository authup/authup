/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ValidationError } from '@authup/errors';
import { createApiTokenActor } from './actor.ts';
import { hashValue } from './hash.ts';
import type { ApiTokenActor, StaticApiToken } from './types.ts';

const VALUE_MIN_LENGTH = 16;

/** A uuid v8 of the name, since an identity needs a uuid and a configuration has none. */
function buildId(name: string) : string {
    const hex = hashValue(name);

    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/**
 * The tokens an app's configuration gives, for a first login without a storage.
 * Each is checked and its actor built here, so a bad configuration fails at
 * startup. The function answers the actor of a value, undefined for any other.
 */
export async function createStaticApiTokens(
    tokens: StaticApiToken[],
) : Promise<(value: string) => ApiTokenActor | undefined> {
    const actors = new Map<string, ApiTokenActor>();

    for (const { value, ...token } of tokens) {
        if (typeof token.name !== 'string' || token.name.length === 0) {
            throw new ValidationError('A static API token needs a name.');
        }

        if (typeof value !== 'string' || value.length < VALUE_MIN_LENGTH) {
            throw new ValidationError(`The value of the static API token ${token.name} needs at least ${VALUE_MIN_LENGTH} characters.`);
        }

        const hash = hashValue(value);

        if (actors.has(hash)) {
            throw new ValidationError(`The value of the static API token ${token.name} is given more than once.`);
        }

        actors.set(hash, await createApiTokenActor({ ...token, id: buildId(token.name) }));
    }

    return (value) => actors.get(hashValue(value));
}
