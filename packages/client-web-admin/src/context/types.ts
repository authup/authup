/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AdminSection, AdminSectionURLs } from '../sections/index.ts';

export type AdminContextConfig = {
    apiUrl: string,
};

export type AdminBreadcrumbRoot = {
    label: string,
    url: string,
    icon?: string,
};

export type AdminContextOptions = {
    sections: AdminSection[],
    config: AdminContextConfig,
    /** Path the admin pages are mounted under, the root by default. */
    base?: string,
    /** Replaces the built-in `Home` crumb at `<base>/`. */
    breadcrumbRoot?: AdminBreadcrumbRoot,
};

export interface IAdminContext {
    /** In the form `normalizeAdminBase` returns. */
    readonly base: string;
    readonly sections: AdminSection[];
    readonly config: AdminContextConfig;
    readonly breadcrumbRoot: AdminBreadcrumbRoot | undefined;

    findSection(name: string): AdminSection | undefined;

    /** Throws for a section that is not mounted. */
    buildSectionURLs(name: string): AdminSectionURLs;

    /** `undefined` for a section that is not mounted. */
    buildRecordURL(name: string, id: string, ...segments: string[]): string | undefined;
}
