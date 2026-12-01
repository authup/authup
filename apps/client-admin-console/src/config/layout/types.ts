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

/** The tabs that hold record views (everything but Overview). */
export type RecordViewTab = Exclude<RecordTab, 'overview'>;

/** What an Overview panel shows of a view: the total and its first rows. */
export type RecordViewSummary = {
    total: number,
    items: { id: string, label: string }[],
    /**
     * The newest row and when it happened, for a summary whose rows repeat
     * (events): the card shows it instead of the item list.
     */
    latest?: { label: string, at: string },
};

/** Which events an activity view lists: those about the record, or those it performed. */
export type ActivityDirection = 'changes' | 'actions';

/** What a summary loader may use beyond the client: the display name of an entity row. */
export type RecordSummaryContext = {
    translateEntityName: (type: string, entity: { name?: string, displayName?: string }) => string,
};

export type RecordView = {
    /** The path segment of the view's route under its tab. */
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

/** The junction types an assigned-only view lists. */
export type JunctionEntityType = `${EntityType.USER_ROLE}` |
    `${EntityType.USER_PERMISSION}` |
    `${EntityType.CLIENT_ROLE}` |
    `${EntityType.CLIENT_PERMISSION}` |
    `${EntityType.CLIENT_SCOPE}` |
    `${EntityType.ROLE_PERMISSION}` |
    `${EntityType.PERMISSION_POLICY}` |
    `${EntityType.IDENTITY_PROVIDER_ROLE_MAPPING}`;

/**
 * A control an assigned-only view renders on each row besides Remove.
 * `policyBinding` edits a permission junction's policy and realm scope.
 */
export type JunctionRowAction = 'policyBinding';

/**
 * The junction an assigned-only view lists: the owner's rows with the other
 * side included. A junction both sides list has one definition per direction.
 */
export type JunctionDefinition = {
    junction: JunctionEntityType,
    ownerKey: string,
    targetKey: string,
    target: `${EntityType}`,
    /** The relation the junction row carries the target in, also the prefix of its filter and sort keys. */
    targetRelation: string,
    /** Narrows the targets the Assign dialog offers (a permission takes root policies only). */
    targetFilters?: Record<string, string | null>,
    /**
     * The target service's own list read set. Without one of them the server
     * strips every dotted `<targetRelation>.*` filter, so the view offers no search.
     */
    targetReadPermissions: PermissionName[],
    rowAction?: JunctionRowAction,
    createPermission: PermissionName,
    deletePermission: PermissionName,
};
