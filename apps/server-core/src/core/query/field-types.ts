/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { FieldType } from '@rapiq/core';


/**
 * An id column: a filter value that is no uuid is refused, not compared.
 */
export const UUID_FIELD_TYPE = { type: 'string', format: 'uuid' } as const satisfies FieldType;
