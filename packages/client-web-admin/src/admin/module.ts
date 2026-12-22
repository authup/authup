/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { NavigationItem } from '@vuecs/navigation';
import type { App } from 'vue';
import type { RouteRecordRaw } from 'vue-router';
import { buildAdminNavigation } from '../navigation/module.ts';
import type { AdminNavigationItemMeta } from '../navigation/types.ts';
import { buildAdminRoutes } from '../route/module.ts';
import { findAdminSection } from '../sections/module.ts';
import type { AdminSection, AdminSectionURLs } from '../sections/types.ts';
import { buildAdminSectionURL, buildAdminSectionURLs, normalizeAdminBase } from '../sections/url.ts';
import { provideAdmin } from './inject.ts';
import type { AdminBreadcrumbRoot, AdminOptions, IAdmin } from './types.ts';

class Admin implements IAdmin {
    readonly base: string;

    readonly sections: readonly AdminSection[];

    readonly breadcrumbRoot: AdminBreadcrumbRoot | undefined;

    readonly routes: readonly RouteRecordRaw[];

    constructor(options: AdminOptions) {
        this.base = normalizeAdminBase(options.base);
        this.sections = [...options.sections];
        this.breadcrumbRoot = options.breadcrumbRoot;
        this.routes = buildAdminRoutes(options);
    }

    get navigation(): NavigationItem<AdminNavigationItemMeta>[] {
        return buildAdminNavigation({ sections: this.sections, base: this.base });
    }

    install(app: App) {
        provideAdmin(this, app);
    }

    findSection(name: string): AdminSection | undefined {
        return findAdminSection(this.sections, name);
    }

    buildSectionURLs(name: string): AdminSectionURLs {
        const section = this.findSection(name);

        if (!section) {
            throw new Error(`The admin section ${name} is not mounted.`);
        }

        return buildAdminSectionURLs(this.base, section);
    }

    buildRecordURL(name: string, id: string, ...segments: string[]): string | undefined {
        const section = this.findSection(name);

        if (!section) {
            return undefined;
        }

        return buildAdminSectionURL(this.base, section, id, ...segments);
    }
}

/**
 * The admin area of a host: its sections and where they are mounted. Holds no
 * state of a request or a session, so one module constant serves every app of
 * a process, server renders included.
 */
export function defineAdmin(options: AdminOptions): IAdmin {
    return new Admin(options);
}
