/*
 * Copyright (c) 2021-2021.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */


export interface Realm {
    id: string;

    name: string;

    displayName: string | null;

    description: string | null;

    builtIn: boolean;

    createdAt: string;

    updatedAt: string;

    // ------------------------------------------------------------------

    /**
     * Whether users may register themselves; `null` (or absent) inherits
     * the deployment value.
     */
    registrationEnabled?: boolean | null;

    /**
     * Whether users may reset a forgotten password; `null` (or absent)
     * inherits the deployment value.
     */
    passwordRecoveryEnabled?: boolean | null;

    /**
     * Whether a registration and a password reset verify the address by
     * mail; `null` (or absent) inherits the deployment value.
     */
    emailVerificationEnabled?: boolean | null;
}
