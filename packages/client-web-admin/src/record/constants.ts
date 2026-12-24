/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { TranslatorTranslationCommonKey, TranslatorTranslationNamespace } from '@authup/i18n';
import type { RecordTab } from './types.ts';

/** The tabs every section may fill with views, in render order after Overview. */
export const RECORD_TABS : RecordTab[] = [
    { key: 'access', label: { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.ACCESS } },
    { key: 'security', label: { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.SECURITY } },
    { key: 'activity', label: { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.ACTIVITY } },
];
