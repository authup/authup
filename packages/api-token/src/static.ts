/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ValidationError } from '@authup/errors';
import { createApiTokenActor } from './actor.ts';
import { API_TOKEN_IDENTITY_TYPE } from './constants.ts';
import { normalizeGrant } from './delegation.ts';
import { hashValue } from './hash.ts';
import { parseIdentity } from './identity.ts';
import type { ApiTokenActor, StaticApiToken } from './types.ts';

const VALUE_MIN_LENGTH = 16;

/** A uuid v8 of the name, since an identity needs a uuid and a configuration has none. */
function buildId(name: string) : string {
    const hex = hashValue(name);

    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/**
 * The tokens an app's configuration gives, for a first login without a storage.
 * Each is checked here, so a bad configuration fails at startup. The function
 * answers a new actor of the value, undefined for any other.
 */
export async function createStaticApiTokens(
    tokens: StaticApiToken[],
) : Promise<(value: string) => Promise<ApiTokenActor | undefined>> {
    const builders = new Map<string, () => Promise<ApiTokenActor>>();

    for (const {
        value,
        name,
        grants: input,
        realmId,
        realmName,
    } of tokens) {
        if (typeof name !== 'string' || name.length === 0) {
            throw new ValidationError('A static API token needs a name.');
        }

        if (typeof value !== 'string' || value.length < VALUE_MIN_LENGTH) {
            throw new ValidationError(`The value of the static API token ${name} needs at least ${VALUE_MIN_LENGTH} characters.`);
        }

        if (!Array.isArray(input) || input.length === 0) {
            throw new ValidationError(`The static API token ${name} needs at least one grant.`);
        }

        const hash = hashValue(value);

        if (builders.has(hash)) {
            throw new ValidationError(`The value of the static API token ${name} is given more than once.`);
        }

        // detached from the configuration, which may change later
        const grants = await Promise.all(input.map((grant) => normalizeGrant(grant)));
        const id = buildId(name);
        const identity = await parseIdentity({
            type: API_TOKEN_IDENTITY_TYPE,
            id,
            realmId,
            realmName,
        }).catch((cause: unknown) => {
            throw new ValidationError({ message: `The realm of the static API token ${name} is invalid.`, cause });
        });
        const build = () => createApiTokenActor({
            id, 
            name, 
            grants, 
        }, { ...identity }, true);

        await build();
        builders.set(hash, build);
    }

    return async (value) => (typeof value === 'string' ? builders.get(hashValue(value))?.() : undefined);
}
