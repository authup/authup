/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RouteMeta, RouteRecordRaw } from 'vue-router';
import { buildAdminSectionURL, normalizeAdminBase } from '../sections/url.ts';
import { AdminRouteMetaKey } from './constants.ts';
import { buildRecordTabRoutes } from './record.ts';
import type { AdminRoutesOptions } from './types.ts';

/**
 * The routes of every section that carries pages: the collection, the
 * section's own extra routes and the record with its view tabs. Every page is
 * a lazy import, so each keeps its own chunk.
 */
export function buildAdminRoutes(options: AdminRoutesOptions) : RouteRecordRaw[] {
    const base = normalizeAdminBase(options.base);

    const meta = (permissions: string[] = []) : RouteMeta => ({
        ...options.meta,
        [AdminRouteMetaKey.REQUIRED_LOGGED_IN]: true,
        ...(permissions.length > 0 ? { [AdminRouteMetaKey.REQUIRED_PERMISSIONS]: permissions } : {}),
    });

    return options.sections.flatMap((section) : RouteRecordRaw[] => {
        const { pages } = section;

        if (!pages) {
            return [];
        }

        const routes : RouteRecordRaw[] = [
            {
                path: buildAdminSectionURL(base, section),
                component: pages.collection.component,
                meta: meta(pages.collection.permissions),
                children: [
                    { path: '', component: pages.list },
                    ...(pages.add ? [{
                        path: 'add',
                        component: pages.add.component,
                        meta: meta(pages.add.permissions),
                    }] : []),
                ],
            },
            ...(section.routes?.({
                base,
                section,
                meta,
            }) ?? []),
        ];

        if (pages.record) {
            routes.push({
                path: buildAdminSectionURL(base, section, ':id'),
                component: pages.record.component,
                meta: meta(pages.record.permissions),
                children: [
                    ...(pages.overview ? [{ path: '', component: pages.overview }] : []),
                    ...buildRecordTabRoutes(section, base),
                ],
            });
        }

        return routes;
    });
}
