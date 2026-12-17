/*
 * Copyright (c) 2022-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { definePlural } from 'ilingo';
import { TranslatorTranslationEntityKey } from '../../constants.ts';
import type { NamespaceTranslations } from '../../types.ts';

export const TranslatorTranslationEntityGerman : NamespaceTranslations<`${TranslatorTranslationEntityKey}`> = {
    [TranslatorTranslationEntityKey.CLIENT]: definePlural({ one: 'Client', other: 'Clients' }),
    [TranslatorTranslationEntityKey.CLIENT_CERTIFICATE_IDENTITY]: definePlural({ one: 'Zertifikatsidentität', other: 'Zertifikatsidentitäten' }),
    [TranslatorTranslationEntityKey.CLIENT_TOKEN_EXCHANGE_CAPABILITY]: definePlural({ one: 'Token-Exchange-Capability', other: 'Token-Exchange-Capabilities' }),
    [TranslatorTranslationEntityKey.CONSENT]: definePlural({ one: 'Einwilligung', other: 'Einwilligungen' }),
    [TranslatorTranslationEntityKey.EVENT]: definePlural({ one: 'Ereignis', other: 'Ereignisse' }),
    [TranslatorTranslationEntityKey.IDENTITY_PROVIDER]: definePlural({ one: 'Identitätsanbieter', other: 'Identitätsanbieter' }),
    [TranslatorTranslationEntityKey.IDENTITY_PROVIDER_ACCOUNT]: definePlural({ one: 'Verknüpftes Konto', other: 'Verknüpfte Konten' }),
    [TranslatorTranslationEntityKey.KEY]: definePlural({ one: 'Schlüssel', other: 'Schlüssel' }),
    [TranslatorTranslationEntityKey.PATH]: definePlural({ one: 'Pfad', other: 'Pfade' }),
    [TranslatorTranslationEntityKey.PERMISSION]: definePlural({ one: 'Berechtigung', other: 'Berechtigungen' }),
    [TranslatorTranslationEntityKey.POLICY]: definePlural({ one: 'Richtlinie', other: 'Richtlinien' }),
    [TranslatorTranslationEntityKey.REALM]: definePlural({ one: 'Organisation', other: 'Organisationen' }),
    [TranslatorTranslationEntityKey.ROLE]: definePlural({ one: 'Rolle', other: 'Rollen' }),
    [TranslatorTranslationEntityKey.SCOPE]: definePlural({ one: 'Bereich', other: 'Bereiche' }),
    [TranslatorTranslationEntityKey.SESSION]: definePlural({ one: 'Sitzung', other: 'Sitzungen' }),
    [TranslatorTranslationEntityKey.SESSION_TOKEN]: definePlural({ one: 'Sitzungstoken', other: 'Sitzungstoken' }),
    [TranslatorTranslationEntityKey.TRUST_ANCHOR]: definePlural({ one: 'Vertrauenswürdige Zertifizierungsstelle', other: 'Vertrauenswürdige Zertifizierungsstellen' }),
    [TranslatorTranslationEntityKey.USER]: definePlural({ one: 'Benutzer', other: 'Benutzer' }),
};
