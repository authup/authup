/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Component } from 'vue';
import type { LayoutKey } from './contants.ts';

/**
 * Identifies the catalog entry whose value replaces a nav item's
 * `name` at render time. Resolved in `Navigation.reduce()` via the
 * imperative translator supplied by the sidebar component.
 */
export type NavigationItemTranslation = {
    namespace: string,
    key: string,
    count?: number,
};

export type NavigationItemMeta = {
    [LayoutKey.REQUIRED_LOGGED_IN]?: boolean,
    [LayoutKey.REQUIRED_LOGGED_OUT]?: boolean,
    [LayoutKey.REQUIRED_PERMISSIONS]?: string | string[],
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

/** The tabs that hold `?view=` switched views (everything but Overview). */
export type RecordViewTab = Exclude<RecordTab, 'overview'>;

export type RecordView = {
    /** The `?view=` value, also the path of the retired child route. */
    key: string,
    tab: RecordViewTab,
    label: NavigationItemTranslation,
    /** The view is visible when the actor holds any of them; none means always. */
    permissions?: string[],
    /** Receives the record as `entity`. */
    component: () => Promise<Component>,
};
