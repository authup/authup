/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { usePermissionCheckState } from '@authup/client-web-kit';
import { TranslatorTranslationCommonKey, TranslatorTranslationNamespace } from '@authup/i18n';
import type { ComputedRef, Ref } from 'vue';
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { injectAdmin } from '../admin/inject.ts';
import { useAdminLabel } from '../composables/label.ts';
import { AdminRouteMetaKey } from '../route/constants.ts';
import { RECORD_TABS } from './constants.ts';
import type { RecordView, VisibleViews } from './types.ts';

/**
 * The record views of a section the actor may see, none for a section that
 * is not mounted. Resolves the definition and permissions through `inject()`,
 * so it has to run synchronously in `setup()`.
 */
export function useVisibleViews(section: string) : VisibleViews {
    const views = injectAdmin().findSection(section)?.views ?? [];
    const names = [...new Set(views.flatMap((view) => view.permissions ?? []))];
    const checks = new Map(names.map((name) => [name, usePermissionCheckState({ name })]));

    return {
        views: computed(() => views.filter((view) => !view.permissions ||
            view.permissions.some((name) => checks.get(name)?.allowed.value))),
        settled: computed(() => Array.from(checks.values()).every((check) => check.settled.value)),
    };
}

/** The nav items of a record page: Overview plus every tab with a visible view. */
export function useRecordTabs(section: string, entityId: Ref<string | undefined>) {
    const admin = injectAdmin();
    const { views: visible } = useVisibleViews(section);
    const overview = useAdminLabel({
        namespace: TranslatorTranslationNamespace.COMMON,
        key: TranslatorTranslationCommonKey.OVERVIEW,
    });
    const tabs = [...RECORD_TABS, ...(admin.findSection(section)?.tabs ?? [])]
        .map((tab) => ({ key: tab.key, label: useAdminLabel(tab.label) }));

    return computed(() => {
        const { value: id } = entityId;
        const overviewURL = id ? admin.buildRecordURL(section, id) : undefined;

        if (!id || !overviewURL) {
            return [];
        }

        return [
            { name: overview.value, url: overviewURL },
            ...tabs
                .filter((tab) => visible.value.some((view) => view.tab === tab.key))
                .map((tab) => {
                    const url = admin.buildRecordURL(section, id, tab.key);

                    return {
                        name: tab.label.value,
                        url,
                        // a view route sits below its tab, so the tab must outrank
                        // the Overview, whose url is a prefix of every route
                        activeMatch: url,
                    };
                }),
        ];
    });
}

/**
 * The record view the current route opens, read from the deepest matched
 * route's `AdminRouteMetaKey.RECORD_VIEW` meta.
 */
export function useRecordViewRoute(section: string) : ComputedRef<RecordView | undefined> {
    const route = useRoute();
    const views = injectAdmin().findSection(section)?.views ?? [];

    return computed(() => {
        const key = [...route.matched].reverse()
            .map((record) => record.meta[AdminRouteMetaKey.RECORD_VIEW])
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
    section: string,
    entityId: Ref<string | undefined>,
) : ComputedRef<{ label: string, url: string } | undefined> {
    const admin = injectAdmin();
    const current = useRecordViewRoute(section);
    const labels = new Map((admin.findSection(section)?.views ?? [])
        .map((view) => [view.key, useAdminLabel(view.label)]));

    return computed(() => {
        const view = current.value;

        const url = view && entityId.value ?
            admin.buildRecordURL(section, entityId.value, view.tab, view.key) :
            undefined;

        return view && url ? { label: labels.get(view.key)!.value, url } : undefined;
    });
}
