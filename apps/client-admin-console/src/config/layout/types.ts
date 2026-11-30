/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IClient } from '@authup/core-http-kit';
import type { EntityType, PermissionName } from '@authup/core-kit';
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

/** What an Overview panel shows of a view: the total and its first rows. */
export type RecordViewSummary = {
    total: number,
    items: { id: string, label: string }[],
};

/** Which events an activity view lists: those about the record, or those it performed. */
export type ActivityDirection = 'changes' | 'actions';

/** What a summary loader may use beyond the client: the display name of an entity row. */
export type RecordSummaryContext = {
    translateEntityName: (type: string, entity: { name?: string, displayName?: string }) => string,
};

export type RecordView = {
    /** The `?view=` value, also the path of the retired child route. */
    key: string,
    tab: RecordViewTab,
    label: NavigationItemTranslation,
    /** The view is visible when the actor holds any of them; none means always. */
    permissions?: string[],
    /** Receives the record as `entity`. */
    component: () => Promise<Component>,
    /** Extra props for the component, next to `entity`. */
    props?: Record<string, unknown>,
    /** Titles the Overview panel when it differs from the view's own label. */
    summaryLabel?: NavigationItemTranslation,
    /** Feeds the Overview panel; a view without one gets no panel. */
    summary?: (client: IClient, id: string, context: RecordSummaryContext) => Promise<RecordViewSummary>,
};

/** The junction an assigned-only view lists: the owner's rows with the other side included. */
export type JunctionDefinition = {
    junction: `${EntityType}`,
    ownerKey: string,
    targetKey: string,
    target: `${EntityType}`,
    /** The relation the junction row carries the target in, also the prefix of its filter and sort keys. */
    targetRelation: string,
    createPermission: PermissionName,
    deletePermission: PermissionName,
};

/**
 * The assigned-only views, by id: the junction type for the direction its
 * owner comes first in, `:by<Owner>` for the reverse direction of a junction
 * both sides list (a role's users, a scope's clients).
 */
export type AssignedJunction = `${EntityType.USER_ROLE}` |
    `${EntityType.USER_PERMISSION}` |
    `${EntityType.CLIENT_ROLE}` |
    `${EntityType.CLIENT_PERMISSION}` |
    `${EntityType.CLIENT_SCOPE}` |
    `${EntityType.ROLE_PERMISSION}` |
    `${EntityType.PERMISSION_POLICY}` |
    `${EntityType.IDENTITY_PROVIDER_ROLE_MAPPING}` |
    `${EntityType.USER_ROLE}:byRole` |
    `${EntityType.CLIENT_ROLE}:byRole` |
    `${EntityType.ROLE_PERMISSION}:byPermission` |
    `${EntityType.USER_PERMISSION}:byPermission` |
    `${EntityType.CLIENT_PERMISSION}:byPermission` |
    `${EntityType.CLIENT_SCOPE}:byScope`;
