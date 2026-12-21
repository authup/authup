/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RuntimeConfigSchema } from '@nuxt/schema';
import { z } from 'zod';
import type { PublicRuntimeOptions, ServerRuntimeOptions } from './runtime/types';
import type { RuntimeOptionValue, RuntimeOptionsSchemas } from './types';

export const COOKIE_PREFIX_PATTERN = /^[A-Za-z0-9_.-]*$/;

// An empty value means unset: the public url then falls back to the default
// api url, the server url to no rebasing.
const httpURLSchema = z.union([
    z.literal(''),
    z.url({ protocol: /^https?$/, error: 'Expected an http(s) URL.' }),
]);

export const PUBLIC_RUNTIME_OPTIONS_SCHEMAS: RuntimeOptionsSchemas<PublicRuntimeOptions> = {
    apiURL: httpURLSchema,
    apiURLRuntimeKey: z.string(),
    cookieDomain: z.string(),
    cookieDomainRuntimeKey: z.string(),
    cookiePrefix: z.string().regex(COOKIE_PREFIX_PATTERN, 'Expected letters, digits, "_", "-" and "." only.'),
    timeout: z.number().int().min(0),
    retry: z.enum(['all', 'safe', 'none']),
    userStorage: z.boolean(),
    homeRoute: z.string(),
    loginRoute: z.string(),
};

export const SERVER_RUNTIME_OPTIONS_SCHEMAS: RuntimeOptionsSchemas<ServerRuntimeOptions> = { serverApiURL: httpURLSchema };

/**
 * The runtime config schemas of one namespace, each defaulting to the module
 * option. A value the host already set wins over that default, and a schema
 * the host declared at the same path wins over this one (`updateRuntimeConfig`).
 */
export function buildRuntimeConfigSchemas<T extends Record<string, RuntimeOptionValue | undefined>>(
    schemas: RuntimeOptionsSchemas<T>,
    values: T,
) : Record<string, RuntimeConfigSchema<RuntimeOptionValue | undefined>> {
    const output : Record<string, RuntimeConfigSchema<RuntimeOptionValue | undefined>> = {};

    const entries = Object.entries(schemas) as [string, z.ZodType<RuntimeOptionValue>][];

    for (const [key, schema] of entries) {
        const value = values[key];

        output[key] = typeof value === 'undefined' ?
            schema.optional() :
            schema.default(value);
    }

    return output;
}

/**
 * Nuxt applies only the type of a schema to an environment override, never a
 * refinement such as a pattern, so the values known at build time are checked
 * against the whole schema here.
 */
export function assertRuntimeOptions<T extends Record<string, RuntimeOptionValue | undefined>>(
    path: string,
    schemas: RuntimeOptionsSchemas<T>,
    value: unknown,
) : void {
    const result = z.object(schemas).partial().safeParse(value ?? {});

    if (result.success) {
        return;
    }

    const lines = result.error.issues.map((issue) => {
        const segments = [path, ...issue.path.map((segment) => String(segment))];

        return `\`${segments.join('.')}\`: ${issue.message}`;
    });

    throw new Error(`[@authup/client-web-nuxt] Invalid runtime config:\n  - ${lines.join('\n  - ')}`);
}
