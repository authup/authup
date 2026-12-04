/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { z } from 'zod';
import { defineProperties } from '../property/index.ts';

/**
 * The settings of a realm (#4004). `null` inherits the deployment value; a
 * `narrow` setting may only switch off what the deployment allows.
 */
export const REALM_PROPERTIES = defineProperties({
    registrationEnabled: {
        schema: z.boolean().nullable(),
        description: 'Whether users may register themselves.',
        fallback: 'narrow',
    },
    passwordRecoveryEnabled: {
        schema: z.boolean().nullable(),
        description: 'Whether users may reset a forgotten password.',
        fallback: 'narrow',
    },
    emailVerificationEnabled: {
        schema: z.boolean().nullable(),
        description: 'Whether a registration and a password reset verify the address by mail.',
        fallback: 'narrow',
    },
});

/**
 * The settings a realm record carries next to its columns. Kept apart from
 * `Realm` and spelled out rather than derived: nested in every entity that
 * relates to a realm (`client.realm`), they make the query key unions too
 * complex for the compiler. A spec pins them to the registry.
 */
export type RealmSettings = {
    registrationEnabled?: boolean | null,
    passwordRecoveryEnabled?: boolean | null,
    emailVerificationEnabled?: boolean | null,
};

/**
 * The effective settings of a realm: its own value where it narrows the
 * deployment, else the deployment value (`GET /realms/:id` -> `meta.features`).
 */
export type RealmFeatures = {
    [K in keyof RealmSettings]-?: boolean
};
