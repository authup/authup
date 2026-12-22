/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { App } from 'vue';
import { inject } from 'vue';
import type { AdminSection, AdminSectionURLs } from '../sections/types.ts';
import { findAdminSection } from '../sections/module.ts';
import {
    buildAdminSectionURL,
    buildAdminSectionURLs,
    normalizeAdminBase,
} from '../sections/url.ts';
import type {
    AdminBreadcrumbRoot,
    AdminContextConfig,
    AdminContextOptions,
    IAdminContext,
} from './types.ts';

// Registered globally: one process may load this package as dist and as source.
const sym = Symbol.for('AuthupAdminContext');

export class AdminContext implements IAdminContext {
    readonly base: string;

    readonly sections: AdminSection[];

    readonly config: AdminContextConfig;

    readonly breadcrumbRoot: AdminBreadcrumbRoot | undefined;

    constructor(options: AdminContextOptions) {
        this.base = normalizeAdminBase(options.base);
        this.sections = options.sections;
        this.config = options.config;
        this.breadcrumbRoot = options.breadcrumbRoot;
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

export function provideAdminContext(app: App, options: AdminContextOptions): IAdminContext {
    const context = new AdminContext(options);

    app.provide(sym, context);

    return context;
}

export function injectAdminContext(): IAdminContext {
    const context = inject<IAdminContext>(sym);

    if (!context) {
        throw new Error('The admin context has not been provided.');
    }

    return context;
}
