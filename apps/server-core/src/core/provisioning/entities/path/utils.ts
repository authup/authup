/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PATH_MAX_LENGTH, isPathValid } from '@authup/core-kit';
import { createValidator } from '@validup/zod';
import type { Container } from 'validup';
import { z } from 'zod';
import type { PathProvisioningRelations } from './types.ts';

function createPathSchema() {
    return z
        .string()
        .trim()
        .toLowerCase()
        .min(1)
        .max(PATH_MAX_LENGTH)
        .check((ctx) => {
            try {
                isPathValid(ctx.value, { throwOnFailure: true });
            } catch (e) {
                ctx.issues.push({
                    input: ctx.value,
                    code: 'custom',
                    message: Error.isError(e) ? e.message : 'The path is not valid.',
                });
            }
        });
}

/**
 * A caller-supplied slash path, trimmed and lowercased. Shared by the folder
 * entry itself and by the relations an entry is filed through.
 */
export function createPathValidator() {
    return createValidator(createPathSchema());
}

/**
 * Mounts the two relations an entry is filed through, of which it may
 * declare one.
 */
export function mountPathRelations<T extends PathProvisioningRelations>(container: Container<T>) {
    const schema = createPathSchema();

    container.mount('path', { optional: true }, createPathValidator());
    container.mount('globalPath', { optional: true }, createValidator(
        (ctx) => (typeof ctx.data.path === 'undefined' ?
            schema :
            z.never({ error: 'Declare either path or globalPath, not both.' })),
    ));
}
