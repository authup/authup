/*
 * Copyright (c) 2022-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { definePlural } from 'ilingo';
import { TranslatorTranslationEntityKey } from '../../constants.ts';
import type { NamespaceTranslations } from '../../types.ts';

export const TranslatorTranslationEntityFrench : NamespaceTranslations<`${TranslatorTranslationEntityKey}`> = {
    [TranslatorTranslationEntityKey.CLIENT]: definePlural({ one: 'Client', other: 'Clients' }),
    [TranslatorTranslationEntityKey.CLIENT_CERTIFICATE_IDENTITY]: definePlural({ one: 'Identité de certificat', other: 'Identités de certificat' }),
    [TranslatorTranslationEntityKey.CLIENT_TOKEN_EXCHANGE_CAPABILITY]: definePlural({ one: 'Capacité d’échange de jetons', other: 'Capacités d’échange de jetons' }),
    [TranslatorTranslationEntityKey.CONSENT]: definePlural({ one: 'Consentement', other: 'Consentements' }),
    [TranslatorTranslationEntityKey.EVENT]: definePlural({ one: 'Événement', other: 'Événements' }),
    [TranslatorTranslationEntityKey.IDENTITY_PROVIDER]: definePlural({ one: 'Fournisseur d\'identité', other: 'Fournisseurs d\'identité' }),
    [TranslatorTranslationEntityKey.IDENTITY_PROVIDER_ACCOUNT]: definePlural({ one: 'Compte lié', other: 'Comptes liés' }),
    [TranslatorTranslationEntityKey.KEY]: definePlural({ one: 'Clé', other: 'Clés' }),
    [TranslatorTranslationEntityKey.PATH]: definePlural({ one: 'Chemin', other: 'Chemins' }),
    [TranslatorTranslationEntityKey.PERMISSION]: definePlural({ one: 'Permission', other: 'Permissions' }),
    [TranslatorTranslationEntityKey.POLICY]: definePlural({ one: 'Politique', other: 'Politiques' }),
    [TranslatorTranslationEntityKey.REALM]: definePlural({ one: 'Domaine', other: 'Domaines' }),
    [TranslatorTranslationEntityKey.ROLE]: definePlural({ one: 'Rôle', other: 'Rôles' }),
    [TranslatorTranslationEntityKey.SCOPE]: definePlural({ one: 'Portée', other: 'Portées' }),
    [TranslatorTranslationEntityKey.SESSION]: definePlural({ one: 'Session', other: 'Sessions' }),
    [TranslatorTranslationEntityKey.SESSION_TOKEN]: definePlural({ one: 'Jeton de session', other: 'Jetons de session' }),
    [TranslatorTranslationEntityKey.TRUST_ANCHOR]: definePlural({ one: 'Autorité de certification approuvée', other: 'Autorités de certification approuvées' }),
    [TranslatorTranslationEntityKey.USER]: definePlural({ one: 'Utilisateur', other: 'Utilisateurs' }),
};
