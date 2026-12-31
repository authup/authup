/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { MemoryApiTokenRepository } from '@authup/api-token';
import { describe, it } from 'vitest';
import { describeApiTokenRepositoryContract } from '../../src/index.ts';

describeApiTokenRepositoryContract({ describe, it }, 'MemoryApiTokenRepository', () => new MemoryApiTokenRepository());
