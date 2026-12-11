/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ClientIssueCode, IdentityProviderIssueCode, PolicyIssueCode } from '@authup/core-kit';
import type { NamespaceTranslations, ValidationIssueCodeValue } from '../../types.ts';

export const TranslatorTranslationValidationEnglish : NamespaceTranslations<ValidationIssueCodeValue> = {
    [ClientIssueCode.URL_USERINFO]: 'The URL must not contain a username or password',
    [ClientIssueCode.REDIRECT_URI_SCHEME_UNSAFE]: 'The URL scheme is not allowed',
    [ClientIssueCode.REDIRECT_URI_HOST_GLOBSTAR]: 'The host must not contain **. Use a single * as a host wildcard',
    [ClientIssueCode.BACKCHANNEL_LOGOUT_URI_SCHEME_UNSUPPORTED]: 'The URL must use http or https',
    [ClientIssueCode.BACKCHANNEL_LOGOUT_URI_PATTERN]: 'The value must be a single endpoint, not a pattern',
    [ClientIssueCode.BACKCHANNEL_LOGOUT_URI_LIST]: 'The value must be a single endpoint, not a list',
    [IdentityProviderIssueCode.PROTOCOL_MISMATCH]: 'The protocol must be {{protocol}}',
    [IdentityProviderIssueCode.PRESET_UNSUPPORTED]: 'The preset must be an OAuth2 or OpenID Connect provider',
    [IdentityProviderIssueCode.PRESET_FORBIDDEN]: 'A preset is not allowed here',
    [PolicyIssueCode.OPTION_UNSELECTED]: 'Choose a value',
};
