/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/** The sections of `AIdentityProviderOAuth2Form`, in their default order. */
export const IDENTITY_PROVIDER_OAUTH2_FORM_SECTIONS = ['general', 'enrollment', 'security', 'endpoints'] as const;

/** The sections of `AIdentityProviderLdapForm`, in their default order. */
export const IDENTITY_PROVIDER_LDAP_FORM_SECTIONS = ['general', 'enrollment', 'security', 'connection', 'users', 'groups'] as const;
