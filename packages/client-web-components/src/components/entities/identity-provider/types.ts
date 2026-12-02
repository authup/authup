/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IDENTITY_PROVIDER_LDAP_FORM_SECTIONS, IDENTITY_PROVIDER_OAUTH2_FORM_SECTIONS } from './constants.ts';

export type IdentityProviderOAuth2FormSection = (typeof IDENTITY_PROVIDER_OAUTH2_FORM_SECTIONS)[number];

export type IdentityProviderLdapFormSection = (typeof IDENTITY_PROVIDER_LDAP_FORM_SECTIONS)[number];
