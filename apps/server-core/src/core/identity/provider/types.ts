/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IdentityProvider } from '@authup/core-kit';
import type { IdentityProviderIdentityOperation } from './constants.ts';

export type IdentityProviderIdentity = {
    id: string,

    /**
     * Required for ldap authentication
     */
    roles?: string[],

    /**
     * Attribute candidates discovered during
     * authentication step (ldap, oauth2, ...)
     */
    attributeCandidates?: Record<string, unknown[] | undefined>,

    /**
     * Raw data received from identity provider.
     */
    data: Record<string, any>,

    provider: IdentityProvider,

    operation?: IdentityProviderIdentityOperation,
};
