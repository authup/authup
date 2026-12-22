/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { usePermissionCheckState, useTranslations } from '@authup/client-web-kit';
import { TranslatorTranslationCommonKey, TranslatorTranslationNamespace } from '@authup/i18n';
import type { AdminSectionName } from '@authup/client-web-admin';
import type { ComputedRef, Ref } from 'vue';
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { RECORD_VIEW_TABS, RecordViewSections } from '../config/layout/record-views.ts';
import type { RecordView } from '../config/layout/types.ts';

export type VisibleViews = {
    views: Ref<RecordView[]>,
    /** Whether every permission check has answered, so `views` is final. */
    settled: Ref<boolean>,
};

/**
 * The record views of a section the actor may see. Resolves permissions
 * through `inject()`, so it has to run synchronously in `setup()`.
 */
export function useVisibleViews(section: AdminSectionName) : VisibleViews {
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
export function useRecordTabs(section: AdminSectionName, entityId: Ref<string | undefined>) {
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
                .map((tab) => ({
                    name: translations[tab],
                    url: `${base}/${tab}`,
                    // a view route sits below its tab, so the tab must outrank
                    // the Overview, whose url is a prefix of every route
                    activeMatch: `${base}/${tab}`,
                })),
        ];
    });
}

/**
 * The record view the current route opens, read from the deepest matched
 * route's `meta.recordView`.
 */
export function useRecordViewRoute(section: AdminSectionName) : ComputedRef<RecordView | undefined> {
    const route = useRoute();
    const views = RecordViewSections[section] ?? [];

    return computed(() => {
        const key = [...route.matched].reverse()
            .map((record) => record.meta.recordView)
            .find((value) => typeof value === 'string');

        return key ? views.find((view) => view.key === key) : undefined;
    });
}

/**
 * The breadcrumb crumb of the open record view: its translated label and
 * route. Resolves translations through `inject()`, so it has to run
 * synchronously in `setup()`.
 */
export function useRecordViewCrumb(
    section: AdminSectionName,
    entityId: Ref<string | undefined>,
) : ComputedRef<{ label: string, url: string } | undefined> {
    const current = useRecordViewRoute(section);
    const labels = useTranslations(
        (RecordViewSections[section] ?? []).map((view) => ({ ...view.label })),
    ) as Record<string, string>;

    return computed(() => {
        const view = current.value;

        if (!view || !entityId.value) {
            return undefined;
        }

        return {
            label: labels[view.label.key],
            url: `/${section}/${entityId.value}/${view.tab}/${view.key}`,
        };
    });
}
