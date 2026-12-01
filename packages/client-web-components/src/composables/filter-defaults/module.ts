/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { useTranslation } from '@authup/client-web-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import type { ComponentDefaults } from '@vuecs/core';

/**
 * Translator-wired copy for the `@vuecs/filters` components, spread into
 * the `defaults` of `app.use(vuecs, ...)`. It calls translating
 * composables, so it runs inside the app's scope (`runInAppScope`).
 */
export function buildFilterDefaults() : Pick<ComponentDefaults, 'filterLayout' | 'filterPanel' | 'filterSearch' | 'filterSelect' | 'filterChoice'> {
    const app = (key: TranslatorTranslationAppKey) => useTranslation({
        namespace: TranslatorTranslationNamespace.APP,
        key,
    });

    const filters = app(TranslatorTranslationAppKey.FILTERS);
    const any = app(TranslatorTranslationAppKey.FILTER_ANY);

    return {
        filterLayout: { toggleLabel: filters },
        filterPanel: {
            title: filters,
            resetLabel: app(TranslatorTranslationAppKey.FILTER_RESET),
        },
        filterSearch: {
            placeholder: useTranslation({
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.SEARCH,
            }),
            searchInLabel: app(TranslatorTranslationAppKey.FILTER_SEARCH_IN),
            allFieldsLabel: app(TranslatorTranslationAppKey.FILTER_ALL_FIELDS),
        },
        filterSelect: { anyLabel: any },
        filterChoice: { anyLabel: any },
    };
}
