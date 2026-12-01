/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ComponentDefaultValues } from '@vuecs/core';
import type { PaginationDefaults } from '@vuecs/pagination';
import {
    TranslatorTranslationNamespace,
    TranslatorTranslationVuecsKey,
} from '@authup/i18n';
import { useTranslateSync } from '@ilingo/vue';
import { useTranslation } from '@authup/client-web-kit';

/**
 * Translator-wired accessible names for `<VCPagination>`'s buttons, whose
 * built-in names are English. The edge labels double as visible text only
 * when a button has no icon. Same injection and scope requirements as
 * `buildSubmitButtonDefaults()`.
 */
export function buildPaginationDefaults(): ComponentDefaultValues<PaginationDefaults> {
    const translate = useTranslateSync();

    return {
        label: useTranslation({
            namespace: TranslatorTranslationNamespace.VUECS,
            key: TranslatorTranslationVuecsKey.PAGINATION_LABEL,
        }),
        firstLabel: useTranslation({
            namespace: TranslatorTranslationNamespace.VUECS,
            key: TranslatorTranslationVuecsKey.PAGINATION_FIRST,
        }),
        prevLabel: useTranslation({
            namespace: TranslatorTranslationNamespace.VUECS,
            key: TranslatorTranslationVuecsKey.PAGINATION_PREVIOUS,
        }),
        nextLabel: useTranslation({
            namespace: TranslatorTranslationNamespace.VUECS,
            key: TranslatorTranslationVuecsKey.PAGINATION_NEXT,
        }),
        lastLabel: useTranslation({
            namespace: TranslatorTranslationNamespace.VUECS,
            key: TranslatorTranslationVuecsKey.PAGINATION_LAST,
        }),
        // runs on every render, so it follows a locale switch
        pageLabel: (page: number) => translate({
            namespace: TranslatorTranslationNamespace.VUECS,
            key: TranslatorTranslationVuecsKey.PAGINATION_PAGE,
            data: { page },
        }),
    };
}
