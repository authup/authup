/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RealmEndpoints } from '@authup/core-http-kit';
import type { Realm } from '@authup/core-kit';
import type { Component } from 'vue';
import type { RouteMeta } from 'vue-router';
import type { AdminSection } from '../sections/types.ts';
import type { AdminRouteMetaKey } from './constants.ts';

declare module 'vue-router' {
    interface RouteMeta {
        [AdminRouteMetaKey.REQUIRED_LOGGED_IN]?: boolean,
        [AdminRouteMetaKey.REQUIRED_LOGGED_OUT]?: boolean,
        /** The page opens when the actor holds any of them. */
        [AdminRouteMetaKey.REQUIRED_PERMISSIONS]?: string[],
        [AdminRouteMetaKey.IGNORE_AUTHORIZATION_CODE]?: boolean,
        /** The key of the record view a route opens. */
        [AdminRouteMetaKey.RECORD_VIEW]?: string,
    }
}

export type AdminSectionPage = {
    component: () => Promise<Component>,
    /** The page opens when the actor holds any of them; none means any signed-in session. */
    permissions: string[],
};

/** What a `list` page emits to its collection frame. */
export type AdminListPageEmits<T> = {
    deleted: [entity: T],
    failed: [error: Error],
};

/** What an `add` page emits to its collection frame. It opens the created record itself. */
export type AdminAddPageEmits = {
    failed: [error: Error],
};

/** What an `overview` page receives from its record frame. */
export type AdminOverviewPageProps<T> = {
    entity: T,
};

/** What the `overview` page of the realms section receives. */
export type AdminRealmOverviewPageProps = AdminOverviewPageProps<Realm> & {
    endpoints: RealmEndpoints,
};

/** What an `overview` page emits to its record frame. */
export type AdminOverviewPageEmits<T> = {
    updated: [entity: T],
    failed: [error: Error],
};

/** The pages of a section, each loaded with its route. */
export type AdminSectionPages = {
    /** The frame of the collection at `<base>/<path>`: its title row and a router view. */
    collection: AdminSectionPage,
    /** Fills the collection frame. */
    list: () => Promise<Component>,
    /** Fills the collection frame at `add`. */
    add?: AdminSectionPage,
    /** The record at `<base>/<path>/:id`: the frame of the overview and the view tabs, if any. */
    record?: AdminSectionPage,
    /** Fills the record frame. */
    overview?: () => Promise<Component>,
};

export type AdminSectionRoutesContext = {
    /** In the form `normalizeAdminBase` returns. */
    base: string,
    section: AdminSection,
    /** The meta of a page: the host's, the login gate and the given permissions. */
    meta: (permissions?: string[]) => RouteMeta,
};

export type RecordTabRoutesOptions = {
    section: AdminSection,
    /** Path the admin pages are mounted under, the root by default like `defineAdmin`. */
    base?: string,
};

export type AdminRoutesOptions = {
    sections: readonly AdminSection[],
    /** Path the admin pages are mounted under, the root by default like `defineAdmin`. */
    base?: string,
    /** Merged into the meta of every page. */
    meta?: RouteMeta,
};
