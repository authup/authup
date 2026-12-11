/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

// Upstream: tada5hi/vuecs#1871 (the toolbar aria-label stays English until @vuecs/table takes it as a prop)
import type { ComponentDefaultValues } from '@vuecs/core';
import type { TableSortIndicatorsDefaults } from '@vuecs/table';
import {
    TranslatorTranslationNamespace,
    TranslatorTranslationVuecsKey,
} from '@authup/i18n';
import { useTranslation } from '@authup/client-web-kit';

/**
 * Translator-wired copy of `<VCTableSortIndicators>`, whose built-in copy
 * is English. Same injection and scope requirements as
 * `buildSubmitButtonDefaults()`.
 */
export function buildTableSortIndicatorsDefaults(): ComponentDefaultValues<TableSortIndicatorsDefaults> {
    const translate = (key: TranslatorTranslationVuecsKey) => useTranslation({
        namespace: TranslatorTranslationNamespace.VUECS,
        key,
    });

    return {
        label: translate(TranslatorTranslationVuecsKey.TABLE_SORT_LABEL),
        emptyContent: translate(TranslatorTranslationVuecsKey.TABLE_SORT_EMPTY),
        addLabel: translate(TranslatorTranslationVuecsKey.TABLE_SORT_ADD),
        clearLabel: translate(TranslatorTranslationVuecsKey.TABLE_SORT_CLEAR),
        removeAriaLabel: translate(TranslatorTranslationVuecsKey.TABLE_SORT_REMOVE),
        toggleAscTitle: translate(TranslatorTranslationVuecsKey.TABLE_SORT_TOGGLE_ASC),
        toggleDescTitle: translate(TranslatorTranslationVuecsKey.TABLE_SORT_TOGGLE_DESC),
    };
}
