/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ClientIssueCode, IdentityProviderIssueCode, PolicyIssueCode } from '@authup/core-kit';
import type { NamespaceTranslations, ValidationIssueCodeValue } from '../../types.ts';

export const TranslatorTranslationValidationSpanish : NamespaceTranslations<ValidationIssueCodeValue> = {
    [ClientIssueCode.URL_USERINFO]: 'La URL no debe contener un nombre de usuario ni una contraseña',
    [ClientIssueCode.REDIRECT_URI_SCHEME_UNSAFE]: 'El esquema de la URL no está permitido',
    [ClientIssueCode.REDIRECT_URI_HOST_GLOBSTAR]: 'El host no debe contener **. Usa un solo * como comodín para el host',
    [ClientIssueCode.BACKCHANNEL_LOGOUT_URI_SCHEME_UNSUPPORTED]: 'La URL debe usar http o https',
    [ClientIssueCode.BACKCHANNEL_LOGOUT_URI_PATTERN]: 'El valor debe ser un único punto final, no un patrón',
    [ClientIssueCode.BACKCHANNEL_LOGOUT_URI_LIST]: 'El valor debe ser un único punto final, no una lista',
    [IdentityProviderIssueCode.PROTOCOL_MISMATCH]: 'El protocolo debe ser {{protocol}}',
    [IdentityProviderIssueCode.PRESET_UNSUPPORTED]: 'El preajuste debe ser un proveedor OAuth2 u OpenID Connect',
    [IdentityProviderIssueCode.PRESET_FORBIDDEN]: 'Aquí no se permite un preajuste',
    [PolicyIssueCode.OPTION_UNSELECTED]: 'Elige un valor',
};
