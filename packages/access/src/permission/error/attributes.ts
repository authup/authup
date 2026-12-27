/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AuthupErrorOptions } from '@authup/errors';
import { ErrorCode, markInstanceof } from '@authup/errors';
import { PermissionError } from './module.ts';

export const PERMISSION_ATTRIBUTES_ERROR_INSTANCE = Symbol.for('@authup/access/PermissionAttributesError');

/**
 * The actor reaches the record, but an attribute names policy withholds some
 * of its attributes. A refusal like any {@link PermissionError}; a read may
 * catch it and answer the record without the `names`.
 */
export class PermissionAttributesError extends PermissionError {
    readonly names: string[];

    constructor(names: string[], options: AuthupErrorOptions = {}) {
        super({
            ...options,
            message: options.message || 'Some attributes of the record are withheld.',
            code: options.code || ErrorCode.PERMISSION_EVALUATION_FAILED,
        });

        this.names = names;

        markInstanceof(this, PERMISSION_ATTRIBUTES_ERROR_INSTANCE);
    }
}
