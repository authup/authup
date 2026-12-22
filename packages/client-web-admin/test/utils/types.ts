/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { FakeHandlerMap } from '@authup/core-http-kit/testing';
import type { Component } from 'vue';
import type { RouteRecordRaw } from 'vue-router';
import type { AdminBreadcrumbRoot } from '../../src/context/index.ts';
import type { AdminSection } from '../../src/sections/index.ts';

export type MountWithAdminContextOptions = {
    base?: string,
    apiUrl?: string,
    sections?: AdminSection[],
    routes?: RouteRecordRaw[],
    /** Navigated to before the mount. */
    path?: string,
    breadcrumbRoot?: AdminBreadcrumbRoot,
    handlers?: FakeHandlerMap,
};

export type MountAdminPageOptions = Pick<
    MountWithAdminContextOptions,
    'sections' | 'base' | 'handlers' | 'routes' | 'breadcrumbRoot'
> & {
    /** What renders the routed page. */
    host?: Component,
};

export type SectionPagesFixture = {
    /** The section name, which is its path too. */
    section: string,
    /** The section label of the breadcrumb and the title. */
    label: string,
    createPermission: string,
    form: Component,
    /** Chosen before the add page renders its form. */
    picker?: Component,
    /** The `meta` of the record response. */
    recordMeta?: Record<string, unknown>,
};
