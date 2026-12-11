/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ClientIssueCode, IdentityProviderIssueCode, PolicyIssueCode } from '@authup/core-kit';
import type { NamespaceTranslations, ValidationIssueCodeValue } from '../../types.ts';

export const TranslatorTranslationValidationFrench : NamespaceTranslations<ValidationIssueCodeValue> = {
    [ClientIssueCode.URL_USERINFO]: 'L\'URL ne doit contenir ni nom d\'utilisateur ni mot de passe',
    [ClientIssueCode.REDIRECT_URI_SCHEME_UNSAFE]: 'Le schéma de l\'URL n\'est pas autorisé',
    [ClientIssueCode.REDIRECT_URI_HOST_GLOBSTAR]: 'L\'hôte ne doit pas contenir **. Utilisez un seul * comme joker pour l\'hôte',
    [ClientIssueCode.BACKCHANNEL_LOGOUT_URI_SCHEME_UNSUPPORTED]: 'L\'URL doit utiliser http ou https',
    [ClientIssueCode.BACKCHANNEL_LOGOUT_URI_PATTERN]: 'La valeur doit être un seul point de terminaison, pas un modèle',
    [ClientIssueCode.BACKCHANNEL_LOGOUT_URI_LIST]: 'La valeur doit être un seul point de terminaison, pas une liste',
    [IdentityProviderIssueCode.PROTOCOL_MISMATCH]: 'Le protocole doit être {{protocol}}',
    [IdentityProviderIssueCode.PRESET_UNSUPPORTED]: 'Le préréglage doit être un fournisseur OAuth2 ou OpenID Connect',
    [IdentityProviderIssueCode.PRESET_FORBIDDEN]: 'Un préréglage n\'est pas autorisé ici',
    [PolicyIssueCode.OPTION_UNSELECTED]: 'Choisissez une valeur',
};
