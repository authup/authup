/* * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    AdminRouteMetaKey,
    NavigationItemTranslation,
} from '@authup/client-web-admin';
import type { RecordSummaryLoader } from '@authup/client-web-components';
import type { Component } from 'vue';

export type NavigationItemMeta = {
    [AdminRouteMetaKey.REQUIRED_LOGGED_IN]?: boolean,
    [AdminRouteMetaKey.REQUIRED_LOGGED_OUT]?: boolean,
    [AdminRouteMetaKey.REQUIRED_PERMISSIONS]?: string | string[],
    i18n?: NavigationItemTranslation,
};

/**
 * Resolves a nav item's `i18n` descriptor to its localized label.
 * Supplied by the sidebar component (which has the Vue injection
 * context the imperative translator needs).
 */
export type NavigationTranslate = (input: NavigationItemTranslation) => Promise<string>;

/** The tabs a record detail page may carry, in render order after Overview. */
export type RecordTab = 'overview' | 'access' | 'security' | 'activity';

/** The tabs that hold record views (everything but Overview). */
export type RecordViewTab = Exclude<RecordTab, 'overview'>;

export type RecordView = {
    /** The path segment of the view's route under its tab. */
    key: string,
    /** Retired keys of the view: their links redirect to it. */
    aliases?: string[],
    tab: RecordViewTab,
    label: NavigationItemTranslation,
    /** The view is visible when the actor holds any of them; none means always. */
    permissions?: string[],
    /** Receives the record as `entity`. */
    component: () => Promise<Component>,
    /**
     * Extra props for the component, next to `entity`; or, as a function of
     * the record, all of its props, for a component that takes ids instead.
     */
    props?: Record<string, unknown> | ((entity: { id: string }) => Record<string, unknown>),
    /** Titles the Overview panel when it differs from the view's own label. */
    summaryLabel?: NavigationItemTranslation,
    /** Feeds the Overview panel; a view without one gets no panel. */
    summary?: RecordSummaryLoader,
};
