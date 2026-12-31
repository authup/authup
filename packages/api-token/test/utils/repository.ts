/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { MemoryEntityRepository } from '@repoly/memory';
import type { ApiTokenRecord } from '../../src/index.ts';

export function createRepository() {
    return new MemoryEntityRepository<ApiTokenRecord>({ uniqueProperties: [['hash']] });
}
