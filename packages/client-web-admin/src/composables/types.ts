/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    EntityStatsMeta,
    EntityStatsQuery,
    EventStatsResponse,
    IClient,
    StatsBucketUnit,
} from '@authup/core-http-kit';
import type { IGroups } from '@rapiq/core';
import type { BreadcrumbItem, NavigationItem } from '@vuecs/navigation';
import type { MaybeRefOrGetter, Ref } from 'vue';

/**
 * A leaf crumb shown only on its own route. Only the entry whose `url` matches
 * the current path is appended, so a page may declare several and let the
 * router decide.
 */
export type BreadcrumbChild = {
    url: string,
    label: string,
    icon?: string
};

export type SectionBreadcrumbOptions = {
    /**
     * Append the section's `add` route as a leaf crumb while it is open.
     * Set on the sections that have an add page.
     */
    add?: boolean,
    /** Further leaf crumbs, each shown only on its own route. */
    children?: BreadcrumbChild[]
};

/** A crumb between the section and the record, one folder of its path. */
export type EntityBreadcrumbAncestor = {
    label: string,
    /** Absent when no mounted page shows the folder. */
    url?: string
};

export type EntityBreadcrumbContext = {
    /** The `Home > Section` head, from {@see useSectionBreadcrumb}. */
    base: BreadcrumbItem[],
    /**
     * The folder trail of a record filed under a path, from
     * {@see usePathAncestors}. A record without a folder passes none.
     */
    ancestors?: EntityBreadcrumbAncestor[],
    /** The record: its display label and its own route. */
    entity: {
        label: string,
        url: string
    },
    /** The current path (`route.path`), which selects the tab crumb. */
    path?: string,
    /**
     * The detail page's tab rail. Only the tab matching `path` is appended, and
     * only when it is a real sibling tab: the back arrow (no label) and the tab
     * that IS the record route are skipped, since neither adds a level.
     */
    tabs?: NavigationItem[],
    /**
     * The record view the route opens inside the tab. When set, the tab crumb
     * links to the tab and the view becomes the last crumb.
     */
    view?: {
        label: string,
        url: string
    }
};

export type RecordNamed = {
    id?: string | null,
    name?: string | null,
    displayName?: string | null,
    description?: string | null,
    builtIn?: boolean | null
};

export type RecordHeading = {
    /**
     * The page `<h1>` AND the record's breadcrumb crumb. One value, so the
     * two cannot disagree.
     */
    label: string,
    /** The line under the heading. Empty when there is nothing left to say. */
    subTitle: string
};

type LegacyVariant = 'success' | 'danger' | 'warning' | 'info' | 'primary' | 'secondary' | 'light' | 'dark';

export type ToastShowOptions = {
    body?: string;
    title?: string;
    variant?: LegacyVariant;
    position?: string;
    [key: string]: unknown;
};

export type EntityStatsWindow = '24h' | '7d' | '30d' | '90d';

export type EntityStatsWindowEntry = {
    days: number,
    unit: StatsBucketUnit,
};

/**
 * What the server reports about how far back a statistic reaches: the raw
 * retention in days (0 = forever) and the oldest day the daily rollups hold.
 */
export type StatsWindowCoverage = {
    retentionDays: number,
    aggregateFrom?: string | null,
};

/**
 * What any `GET /<collection>/@stats` answers, stated structurally so the
 * event read (whose buckets carry `scope` and `name`, and whose meta carries
 * `enabled`), the plain entity reads and those of another service, which owes
 * the total alone, fit the same composable.
 */
export type EntityStatsResponseLike = {
    data: { createdAt?: string, count: number }[],
    meta: Pick<EntityStatsMeta, 'total'> & Partial<EntityStatsMeta>,
};

/**
 * The query the composable builds. The groups are already defined, so the
 * same query fits every entity's typed `getStats`.
 */
export type EntityStatsLoadQuery = Omit<EntityStatsQuery, 'groups'> & { groups: IGroups };

/**
 * One entity's statistics read, `client.<entity>.getStats` bound to its
 * client. A parameter rather than the client itself, so the composable
 * knows no entity and a page hands it whichever facet it lists.
 */
export type EntityStatsLoadFn<R extends EntityStatsResponseLike = EntityStatsResponseLike> = (query: EntityStatsLoadQuery) => Promise<R>;

/**
 * What the event read of the activity boxes answers: rows counted per event
 * `name`. The meta may carry the source's own coverage.
 */
export type EntityEventStatsResponse = {
    data: {
        createdAt?: string,
        name: string,
        count: number
    }[],
    meta: { total: number } & Record<string, any>,
};

export type EntityEventStatsLoadFn = EntityStatsLoadFn<EntityEventStatsResponse>;

export type EntityStatsOptions<R extends EntityStatsResponseLike = EntityStatsResponseLike> = {
    load: EntityStatsLoadFn<R>,
    /**
     * The rows to count, in the entity's own filter vocabulary: the header
     * realm switcher's scope, a list page's folder scope. The window's lower
     * bound is appended to them from `window`.
     */
    filters?: MaybeRefOrGetter<EntityStatsQuery['filters']>,
    /**
     * The `{ days, unit }` pair: one of `ENTITY_STATS_WINDOWS` for a
     * dashboard window, or a caller's own fixed one.
     */
    window: MaybeRefOrGetter<EntityStatsWindowEntry>,
    /**
     * The columns each bucket is grouped by next to its time bucket.
     */
    groups?: string[],
    /**
     * While true, a scope change waits instead of reloading: a caller whose
     * filters are still being resolved (a folder scope looking up its
     * subtree) would otherwise count the unresolved, wider scope first.
     */
    paused?: MaybeRefOrGetter<boolean>,
    /**
     * Called for a failed read the caller should surface. A 403 is not one
     * of them: it sets `forbidden` instead, since a control the actor may
     * not see hides itself rather than complaining.
     */
    onError?: (error: unknown) => void,
};

export type EntityStats<R extends EntityStatsResponseLike = EntityStatsResponseLike> = {
    response: Ref<R | null>,
    busy: Ref<boolean>,
    /**
     * The last read answered 403: the actor may not read this entity's
     * list, so nothing derived from the read should render.
     */
    forbidden: Ref<boolean>,
    load: () => Promise<void>,
};

export type EventStatsWindow = EntityStatsWindow;

export type EventStatsWindowEntry = EntityStatsWindowEntry;

export type EventStatsOptions = {
    client: IClient,
    /**
     * The header realm switcher's realm; the read counts its rows plus the
     * global ones, the scope every list page applies.
     */
    realmId: Ref<string | null | undefined>,
    window?: EventStatsWindow,
    onError?: (error: unknown) => void,
};

export type EventStats = {
    window: Ref<EventStatsWindow>,
    response: Ref<EventStatsResponse | null>,
    busy: Ref<boolean>,
    forbidden: Ref<boolean>,
    load: () => Promise<void>,
};
