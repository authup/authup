/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { usePermissionCheckState, useTranslations } from '@authup/client-web-kit';
import { TranslatorTranslationCommonKey, TranslatorTranslationNamespace } from '@authup/i18n';
import type { ComputedRef, Ref } from 'vue';
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { injectAdminContext } from '../context/index.ts';
import { AdminRouteMetaKey } from '../route/index.ts';
import { ADMIN_RECORD_VIEW_TABS } from './constants.ts';
import type { AdminRecordView, AdminVisibleViews } from './types.ts';

/**
 * The record views of a section the actor may see, none for a section that
 * is not mounted. Resolves the context and permissions through `inject()`,
 * so it has to run synchronously in `setup()`.
 */
export function useVisibleViews(section: string) : AdminVisibleViews {
    const views = injectAdminContext().findSection(section)?.views ?? [];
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
    const context = injectAdminContext();
    const { views: visible } = useVisibleViews(section);
    const translations = useTranslations([
        { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.OVERVIEW },
        { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.ACCESS },
        { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.SECURITY },
        { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.ACTIVITY },
    ]);

    return computed(() => {
        const { value: id } = entityId;
        const overviewURL = id ? context.buildRecordURL(section, id) : undefined;

        if (!id || !overviewURL) {
            return [];
        }

        return [
            { name: translations.overview, url: overviewURL },
            ...ADMIN_RECORD_VIEW_TABS
                .filter((tab) => visible.value.some((view) => view.tab === tab))
                .map((tab) => {
                    const url = context.buildRecordURL(section, id, tab);

                    return {
                        name: translations[tab],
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
export function useRecordViewRoute(section: string) : ComputedRef<AdminRecordView | undefined> {
    const route = useRoute();
    const views = injectAdminContext().findSection(section)?.views ?? [];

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
    const context = injectAdminContext();
    const current = useRecordViewRoute(section);
    const labels = useTranslations(
        (context.findSection(section)?.views ?? []).map((view) => ({ ...view.label })),
    ) as Record<string, string>;

    return computed(() => {
        const view = current.value;

        const url = view && entityId.value ?
            context.buildRecordURL(section, entityId.value, view.tab, view.key) :
            undefined;

        return view && url ? { label: labels[view.label.key], url } : undefined;
    });
}
