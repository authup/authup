/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineComponent } from 'vue';
import type { RouteLocation, RouteRecordRaw } from 'vue-router';
import { RECORD_TABS } from '../record/constants.ts';
import type { RecordView } from '../record/types.ts';
import { buildAdminSectionURL, normalizeAdminBase } from '../sections/url.ts';
import { AdminRouteMetaKey } from './constants.ts';
import type { RecordTabRoutesOptions } from './types.ts';

/** The bare tab route: the tab page replaces it with the first visible view. */
const TabIndex = defineComponent({ render: () => null });

/**
 * The child routes of a record page: one per tab holding a view of the
 * section, with one child route per view, plus a redirect from every retired
 * per-relation route and every `?view=` link onto its tab and view, so
 * bookmarks keep working.
 */
export function buildRecordTabRoutes(options: RecordTabRoutesOptions) : RouteRecordRaw[] {
    const { section } = options;
    const base = normalizeAdminBase(options.base);
    const views = section.views ?? [];
    const tabs = [...RECORD_TABS, ...(section.tabs ?? [])]
        .map((tab) => tab.key)
        .filter((tab) => views.some((view) => view.tab === tab));

    // params are decoded, a path is not
    const buildViewURL = (to: RouteLocation, view: RecordView) => buildAdminSectionURL(
        base,
        section,
        encodeURIComponent(String(to.params.id)),
        view.tab,
        view.key,
    );

    const buildRedirect = (path: string, view: RecordView) : RouteRecordRaw => ({
        path,
        redirect: (to) => ({ path: buildViewURL(to, view), query: to.query }),
    });

    return [
        ...tabs.map((tab) : RouteRecordRaw => {
            const tabViews = views.filter((view) => view.tab === tab);

            return {
                path: tab,
                component: () => import('../record/RecordTabPage.vue'),
                props: { section: section.name, tab },
                children: [
                    {
                        path: '',
                        component: TabIndex,
                        beforeEnter: (to) => {
                            const { view, ...query } = to.query;

                            const target = typeof view === 'string' ?
                                tabViews.find((entry) => entry.key === view || entry.aliases?.includes(view)) :
                                undefined;

                            return target ? { path: buildViewURL(to, target), query } : true;
                        },
                    },
                    ...tabViews.map((view) : RouteRecordRaw => ({
                        path: view.key,
                        component: () => import('../record/RecordViewPage.vue'),
                        props: { section: section.name, view: view.key },
                        meta: { [AdminRouteMetaKey.RECORD_VIEW]: view.key },
                    })),
                    ...tabViews.flatMap((view) => (view.aliases ?? []).map((alias) => buildRedirect(alias, view))),
                ],
            };
        }),
        ...views.flatMap((view) => [view.key, ...(view.aliases ?? [])].map((path) => buildRedirect(path, view))),
    ];
}
