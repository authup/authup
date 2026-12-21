/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { z } from 'zod';
import type { RuntimeOptions } from './runtime/types';

export type ModuleOptions = RuntimeOptions;

/**
 * One schema per option: the `-?` makes an option without one a compile error.
 */
export type RuntimeOptionsSchemas<T> = {
    [K in keyof T]-?: z.ZodType<NonNullable<T[K]>>
};

export type RuntimeOptionValue = string | number | boolean;
