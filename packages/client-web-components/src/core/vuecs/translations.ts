/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Translations } from '@vuecs/core';
import { TranslatorTranslationNamespace, TranslatorTranslationVuecsKey } from '@authup/i18n';
import type { Ref } from 'vue';
import { computed } from 'vue';
import { useTranslation } from '@authup/client-web-kit';

/**
 * Translator-wired text the headless parts render on their own: the toast's
 * screen-reader labels, English otherwise in every locale. Same injection
 * and scope requirements as `buildPaginationDefaults()`.
 */
export function buildTranslations() : Ref<Translations> {
    const toastLabel = useTranslation({
        namespace: TranslatorTranslationNamespace.VUECS,
        key: TranslatorTranslationVuecsKey.TOAST_LABEL,
    });

    // `{hotkey}` stays a placeholder: the toast viewport fills it in
    const toastViewportLabel = useTranslation({
        namespace: TranslatorTranslationNamespace.VUECS,
        key: TranslatorTranslationVuecsKey.TOAST_VIEWPORT_LABEL,
        data: { hotkey: '{hotkey}' },
    });

    return computed(() => ({
        toastLabel: toastLabel.value,
        toastViewportLabel: toastViewportLabel.value,
    }));
}
