/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RouteRecordRaw } from 'vue-router';
import type { RecordView } from '../record/types.ts';
import type { AdminSectionPages, AdminSectionRoutesContext } from '../route/types.ts';

/**
 * Identifies the catalog entry whose value replaces a label at render time.
 */
export type AdminSectionLabel = {
    namespace: string,
    key: string,
    count?: number,
};

export type AdminSection = {
    name: string,
    /** Relative to the admin base, without a slash at either end: `users`. */
    path: string,
    icon: string,
    label: AdminSectionLabel,
    /** Shown until the `label` lookup resolves. */
    fallbackLabel: string,
    /** The navigation entry is shown when any of them is held; none means any signed-in session. */
    permissions: string[],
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
