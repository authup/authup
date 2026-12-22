/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { NavigationItem } from '@vuecs/navigation';
import type { App } from 'vue';
import type { RouteMeta, RouteRecordRaw } from 'vue-router';
import type { AdminNavigationItemMeta } from '../navigation/types.ts';
import type { AdminLabel, AdminSection, AdminSectionURLs } from '../sections/types.ts';

export type AdminBreadcrumbRoot = {
    label: AdminLabel,
    url: string,
    icon?: string,
};

export type AdminOptions = {
    sections: readonly AdminSection[],
    /** Path the admin pages are mounted under, the root by default. */
    base?: string,
    /** Replaces the built-in `Home` crumb at the base. */
    breadcrumbRoot?: AdminBreadcrumbRoot,
    /** Merged into the route meta of every page. */
    meta?: RouteMeta,
};

export interface IAdmin {
    /** In the form `normalizeAdminBase` returns. */
    readonly base: string;
    readonly sections: readonly AdminSection[];
    readonly breadcrumbRoot: AdminBreadcrumbRoot | undefined;
    /** The routes of every section, for the host's router. */
    readonly routes: readonly RouteRecordRaw[];
    /** One link per section, for the host's navigation: new items on every read, so a host may change them. */
    readonly navigation: NavigationItem<AdminNavigationItemMeta>[];

    /** The Vue plugin: gives the pages of the app this definition. */
    install(app: App): void;

    findSection(name: string): AdminSection | undefined;

    /** Throws for a section that is not mounted. */
    buildSectionURLs(name: string): AdminSectionURLs;

    /** `undefined` for a section that is not mounted. */
    buildRecordURL(name: string, id: string, ...segments: string[]): string | undefined;
}
