/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ClientIssueCode, IdentityProviderIssueCode, PolicyIssueCode } from '@authup/core-kit';
import type { NamespaceTranslations, ValidationIssueCodeValue } from '../../types.ts';

export const TranslatorTranslationValidationGerman : NamespaceTranslations<ValidationIssueCodeValue> = {
    [ClientIssueCode.URL_USERINFO]: 'Die URL darf keinen Benutzernamen und kein Passwort enthalten',
    [ClientIssueCode.REDIRECT_URI_SCHEME_UNSAFE]: 'Das URL-Schema ist nicht erlaubt',
    [ClientIssueCode.REDIRECT_URI_HOST_GLOBSTAR]: 'Der Host darf kein ** enthalten. Verwende ein einzelnes * als Platzhalter für den Host',
    [ClientIssueCode.BACKCHANNEL_LOGOUT_URI_SCHEME_UNSUPPORTED]: 'Die URL muss http oder https verwenden',
    [ClientIssueCode.BACKCHANNEL_LOGOUT_URI_PATTERN]: 'Der Wert muss ein einzelner Endpunkt sein, kein Muster',
    [ClientIssueCode.BACKCHANNEL_LOGOUT_URI_LIST]: 'Der Wert muss ein einzelner Endpunkt sein, keine Liste',
    [IdentityProviderIssueCode.PROTOCOL_MISMATCH]: 'Das Protokoll muss {{protocol}} sein',
    [IdentityProviderIssueCode.PRESET_UNSUPPORTED]: 'Die Voreinstellung muss ein OAuth2- oder OpenID-Connect-Anbieter sein',
    [IdentityProviderIssueCode.PRESET_FORBIDDEN]: 'Eine Voreinstellung ist hier nicht erlaubt',
    [PolicyIssueCode.OPTION_UNSELECTED]: 'Wähle einen Wert',
};
