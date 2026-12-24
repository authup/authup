/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { z } from 'zod';
import type { LdapTlsOptions } from './types.ts';

const PEM_LENGTH_MAX = 65_536;

const pem = z.string().min(1).max(PEM_LENGTH_MAX);
const pemList = z.union([pem, z.array(pem).min(1).max(32)]);
const version = z.enum(['TLSv1.2', 'TLSv1.3']);

export const ldapTlsOptionsSchema = z.strictObject({
    rejectUnauthorized: z.boolean().optional(),
    servername: z.string().min(1).max(253).optional(),
    ca: pemList.optional(),
    cert: pemList.optional(),
    key: pemList.optional(),
    passphrase: z.string().max(1024).optional(),
    minVersion: version.optional(),
    maxVersion: version.optional(),
    ciphers: z.string().min(1).max(1024).optional(),
}) satisfies z.ZodType<LdapTlsOptions>;

export function parseLdapTlsOptions(input: unknown) : LdapTlsOptions | undefined {
    if (input === null || typeof input === 'undefined') {
        return undefined;
    }

    return ldapTlsOptionsSchema.parse(input);
}
