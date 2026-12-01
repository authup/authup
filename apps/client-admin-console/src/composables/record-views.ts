/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { usePermissionCheckState, useTranslations } from '@authup/client-web-kit';
import { injectDataViewStore } from '@authup/client-web-components';
import { TranslatorTranslationCommonKey, TranslatorTranslationNamespace } from '@authup/i18n';
import type { MaybeRefOrGetter, Ref } from 'vue';
import { computed, toValue } from 'vue';
import { RECORD_VIEW_TABS, RecordViewSections } from '../config/layout/record-views.ts';
import type { LayoutSection } from '../config/layout/sections.ts';
import type { RecordView, RecordViewTab } from '../config/layout/types.ts';

export type VisibleViews = {
    views: Ref<RecordView[]>,
    /** Whether every permission check has answered, so `views` is final. */
    settled: Ref<boolean>,
};

/**
 * The record views of a section the actor may see. Resolves permissions
 * through `inject()`, so it has to run synchronously in `setup()`.
 */
export function useVisibleViews(section: LayoutSection) : VisibleViews {
    const views = RecordViewSections[section] ?? [];
    const names = [...new Set(views.flatMap((view) => view.permissions ?? []))];
    const checks = new Map(names.map((name) => [name, usePermissionCheckState({ name })]));

    return {
        views: computed(() => views.filter((view) => !view.permissions ||
            view.permissions.some((name) => checks.get(name)?.allowed.value))),
        settled: computed(() => Array.from(checks.values()).every((check) => check.settled.value)),
    };
}

/** The nav items of a record page: Overview plus every tab with a visible view. */
export function useRecordTabs(section: LayoutSection, entityId: Ref<string | undefined>) {
    const { views: visible } = useVisibleViews(section);
    const translations = useTranslations([
        { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.OVERVIEW },
        { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.ACCESS },
        { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.SECURITY },
        { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.ACTIVITY },
    ]);

    return computed(() => {
        if (!entityId.value) {
            return [];
        }

        const base = `/${section}/${entityId.value}`;

        return [
            { name: translations.overview, url: base },
            ...RECORD_VIEW_TABS
                .filter((tab) => visible.value.some((view) => view.tab === tab))
                .map((tab) => ({ name: translations[tab], url: `${base}/${tab}` })),
        ];
    });
}

/**
 * The `?view=` switch of one tab: its visible views, the selected one and the
 * writer. Nothing is selected until every check has settled, so a view the
 * actor turns out to see is never replaced by a fallback that already loaded.
 */
export function useRecordView(section: LayoutSection, tab: MaybeRefOrGetter<RecordViewTab>) {
    // The views' store is the one writer of the route query: a second
    // writer spreading `route.query` would drop their keys (#3939).
    const store = injectDataViewStore();
    const { views: visible, settled } = useVisibleViews(section);
    const views = computed(() => visible.value.filter((view) => view.tab === toValue(tab)));

    const current = computed(() => {
        if (!settled.value) {
            return undefined;
        }

        const key = store.values.value.view;

        return views.value.find((view) => view.key === key) ?? views.value[0];
    });

    const select = (key: string) => {
        store.set({ view: key });
    };

    return {
        views,
        current,
        settled,
        select,
    };
}
