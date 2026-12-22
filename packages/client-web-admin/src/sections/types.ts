/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RouteRecordRaw } from 'vue-router';
import type { RecordTab, RecordView } from '../record/types.ts';
import type { AdminSectionPages, AdminSectionRoutesContext } from '../route/types.ts';

/** A label in the catalogs of the app's translator. */
export type AdminLabelLookup = {
    namespace: string,
    key: string,
    count?: number,
};

/** The text itself, or its lookup in the catalogs. */
export type AdminLabel = string | AdminLabelLookup;

export type AdminSection = {
    name: string,
    /** Relative to the admin base, without a slash at either end: `users`. */
    path: string,
    icon: string,
    label: AdminLabel,
    /** The navigation entry is shown when any of them is held; none means any signed-in session. */
    permissions: string[],
    /** Tabs of the record page next to the built-in `access`, `security` and `activity`, shown after them. */
    tabs?: RecordTab[],
    /** The views of the section's record page; without any the page has no tabs. */
    views?: RecordView[],
    /** The pages `buildAdminRoutes` mounts; a section without any gets its `routes` only. */
    pages?: AdminSectionPages,
    /** Extra absolute routes of the section, mounted after its collection and before its record. */
    routes?: (ctx: AdminSectionRoutesContext) => RouteRecordRaw[],
};

/** The routes a section owns, for the consumers that address both. */
export type AdminSectionURLs = {
    overviewUrl: string,
    addUrl: string,
};
