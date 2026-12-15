/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ButtonDefaults } from '@vuecs/button';
import type { ComponentDefaultValues } from '@vuecs/core';
import {
    TranslatorTranslationCommonKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { useTranslation } from '@authup/client-web-kit';

/**
 * Translator-wired announcement of a loading `<VCButton>`, whose built-in
 * text is English. Same injection and scope requirements as
 * `buildSubmitButtonDefaults()`.
 */
export function buildButtonDefaults(): ComponentDefaultValues<ButtonDefaults> {
    return {
        loadingLabel: useTranslation({
            namespace: TranslatorTranslationNamespace.COMMON,
            key: TranslatorTranslationCommonKey.LOADING,
        }),
    };
}
