/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RouteMeta, RouteRecordRaw } from 'vue-router';
import { defineAdminSection } from '../sections/module.ts';
import type { AdminSection } from '../sections/types.ts';
import { buildAdminSectionURL, normalizeAdminBase } from '../sections/url.ts';
import { AdminRouteMetaKey } from './constants.ts';
import { buildRecordTabRoutes } from './record.ts';
import type { AdminRoutesOptions } from './types.ts';

/** Each section is valid, and no two shadow each other by name or path. */
function assertSections(sections: readonly AdminSection[]) {
    sections.forEach((section) => defineAdminSection(section));

    for (const key of ['name', 'path'] as const) {
        const values = new Set<string>();

        for (const section of sections) {
            if (values.has(section[key])) {
                throw new Error(`Two admin sections have the ${key} ${section[key]}.`);
            }

            values.add(section[key]);
        }
    }
}

/**
 * The routes of every section: the collection, the section's own extra routes
 * and the record with its view tabs. A section without pages gets its extra
 * routes only. Every page is a lazy import, so each keeps its own chunk.
 */
export function buildAdminRoutes(options: AdminRoutesOptions) : RouteRecordRaw[] {
    assertSections(options.sections);

    const base = normalizeAdminBase(options.base);

    const meta = (permissions: string[] = []) : RouteMeta => ({
        ...options.meta,
        [AdminRouteMetaKey.REQUIRED_LOGGED_IN]: true,
        ...(permissions.length > 0 ? { [AdminRouteMetaKey.REQUIRED_PERMISSIONS]: permissions } : {}),
    });

    return options.sections.flatMap((section) : RouteRecordRaw[] => {
        const { pages } = section;
        const extra = section.routes?.({
            base,
            section,
            meta,
        }) ?? [];

        if (!pages) {
            return extra;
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
            ...extra,
        ];

        if (pages.record) {
            routes.push({
                path: buildAdminSectionURL(base, section, ':id'),
                component: pages.record.component,
                meta: meta(pages.record.permissions),
                children: [
                    ...(pages.overview ? [{ path: '', component: pages.overview }] : []),
                    ...buildRecordTabRoutes({ section, base }),
                ],
            });
        }

        return routes;
    });
}
