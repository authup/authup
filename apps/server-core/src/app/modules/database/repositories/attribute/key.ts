/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isAttributeKeyValid } from 'repoly';

/**
 * A row stored before the rule for custom keys existed may carry a key the
 * rule refuses, and repoly checks the key of every write, an unchanged one
 * too. Such a key is left out, which keeps the stored one. A new key is
 * refused by the validator before a write gets here.
 */
export function omitLegacyAttributeKey<T extends { id: string, name: string }>(entity: T): T {
    if (!entity.id || !entity.name || isAttributeKeyValid(entity.name)) {
        return entity;
    }

    const output: Partial<T> = { ...entity };

    delete output.name;

    return output as T;
}
