/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { usePermissionCheck, useTranslations } from '@authup/client-web-kit';
import { writeRouteQuery } from '@authup/client-web-admin-kit';
import { TranslatorTranslationCommonKey, TranslatorTranslationNamespace } from '@authup/i18n';
import type { MaybeRefOrGetter, Ref } from 'vue';
import { computed, toValue } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { RecordViewSections } from '../config/layout/record-views.ts';
import type { LayoutSection } from '../config/layout/sections.ts';
import type { RecordView, RecordViewTab } from '../config/layout/types.ts';

const TAB_ORDER : RecordViewTab[] = ['access', 'security', 'activity'];

/**
 * The record views of a section the actor may see. Resolves permissions
 * through `inject()`, so it has to run synchronously in `setup()`.
 */
export function useVisibleViews(section: LayoutSection) : Ref<RecordView[]> {
    const views = RecordViewSections[section] ?? [];
    const names = [...new Set(views.flatMap((view) => view.permissions ?? []))];
    const allowed = new Map(names.map((name) => [name, usePermissionCheck({ name })]));

    return computed(() => views.filter((view) => !view.permissions ||
        view.permissions.some((name) => allowed.get(name)?.value)));
}

/** The nav items of a record page: Overview plus every tab with a visible view. */
export function useRecordTabs(section: LayoutSection, entityId: Ref<string | undefined>) {
    const visible = useVisibleViews(section);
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
            ...TAB_ORDER
                .filter((tab) => visible.value.some((view) => view.tab === tab))
                .map((tab) => ({ name: translations[tab], url: `${base}/${tab}` })),
        ];
    });
}

/** The `?view=` switch of one tab: its visible views, the selected one and the writer. */
export function useRecordView(section: LayoutSection, tab: MaybeRefOrGetter<RecordViewTab>) {
    const route = useRoute();
    const router = useRouter();
    const visible = useVisibleViews(section);
    const views = computed(() => visible.value.filter((view) => view.tab === toValue(tab)));

    const current = computed(() => {
        const key = route.query.view;

        return views.value.find((view) => view.key === key) ?? views.value[0];
    });

    const select = (key: string) => {
        writeRouteQuery(router, { view: key });
    };

    return {
        views,
        current,
        select,
    };
}
