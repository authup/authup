/*
 * Copyright (c) 2022-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { definePlural } from 'ilingo';
import { TranslatorTranslationEntityKey } from '../../constants.ts';
import type { NamespaceTranslations } from '../../types.ts';

export const TranslatorTranslationEntityEnglish : NamespaceTranslations<`${TranslatorTranslationEntityKey}`> = {
    [TranslatorTranslationEntityKey.CLIENT]: definePlural({ one: 'Client', other: 'Clients' }),
    [TranslatorTranslationEntityKey.CLIENT_CERTIFICATE_IDENTITY]: definePlural({ one: 'Certificate identity', other: 'Certificate identities' }),
    [TranslatorTranslationEntityKey.CLIENT_TOKEN_EXCHANGE_CAPABILITY]: definePlural({ one: 'Token exchange capability', other: 'Token exchange capabilities' }),
    [TranslatorTranslationEntityKey.CONSENT]: definePlural({ one: 'Consent', other: 'Consents' }),
    [TranslatorTranslationEntityKey.EVENT]: definePlural({ one: 'Event', other: 'Events' }),
    [TranslatorTranslationEntityKey.IDENTITY_PROVIDER]: definePlural({ one: 'Identity provider', other: 'Identity providers' }),
    [TranslatorTranslationEntityKey.IDENTITY_PROVIDER_ACCOUNT]: definePlural({ one: 'Connected account', other: 'Connected accounts' }),
    [TranslatorTranslationEntityKey.KEY]: definePlural({ one: 'Key', other: 'Keys' }),
    [TranslatorTranslationEntityKey.PATH]: definePlural({ one: 'Path', other: 'Paths' }),
    [TranslatorTranslationEntityKey.PERMISSION]: definePlural({ one: 'Permission', other: 'Permissions' }),
    [TranslatorTranslationEntityKey.POLICY]: definePlural({ one: 'Policy', other: 'Policies' }),
    [TranslatorTranslationEntityKey.REALM]: definePlural({ one: 'Realm', other: 'Realms' }),
    [TranslatorTranslationEntityKey.ROLE]: definePlural({ one: 'Role', other: 'Roles' }),
    [TranslatorTranslationEntityKey.SCOPE]: definePlural({ one: 'Scope', other: 'Scopes' }),
    [TranslatorTranslationEntityKey.SESSION]: definePlural({ one: 'Session', other: 'Sessions' }),
    [TranslatorTranslationEntityKey.SESSION_TOKEN]: definePlural({ one: 'Session token', other: 'Session tokens' }),
    [TranslatorTranslationEntityKey.TRUST_ANCHOR]: definePlural({ one: 'Trusted CA', other: 'Trusted CAs' }),
    [TranslatorTranslationEntityKey.USER]: definePlural({ one: 'User', other: 'Users' }),
};
