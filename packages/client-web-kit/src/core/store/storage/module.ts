/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isObject } from '@authup/kit';
import type { UserMinimal } from '../types.ts';
import type {
    StoreStorage,
    StoreStorageContext,
    StoreStorageName,
} from './types.ts';

/**
 * The stored user, or nothing for anything else than one.
 */
export function toStoredUser(input: unknown) : UserMinimal | undefined {
    if (
        !isObject(input) ||
        typeof input.id !== 'string' ||
        typeof input.name !== 'string'
    ) {
        return undefined;
    }

    return {
        id: input.id,
        name: input.name,
        displayName: typeof input.displayName === 'string' ? input.displayName : null,
        email: typeof input.email === 'string' ? input.email : '',
    };
}

/**
 * What survives a page load, each value on the driver its name resolves
 * to. A name that resolves to no driver is neither read nor written.
 */
export function createStoreStorage(context: StoreStorageContext) : StoreStorage {
    const driver = (name: StoreStorageName) => {
        const medium = context.resolve(name);

        return medium === 'none' ? undefined : context.drivers[medium];
    };

    return {
        medium: (name) => (driver(name) ? context.resolve(name) : 'none'),
        get: (name) => driver(name)?.get(name),
        set: (name, value, options) => driver(name)?.set(name, value, options),
        unset: (name) => driver(name)?.unset(name),
    };
}
