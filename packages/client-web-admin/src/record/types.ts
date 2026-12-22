/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RecordSummaryLoader } from '@authup/client-web-components';
import type { Component, Ref } from 'vue';
import type { AdminSectionLabel } from '../sections/types.ts';

/** The tabs a record detail page may carry, in render order after Overview. */
export type AdminRecordTab = 'overview' | 'access' | 'security' | 'activity';

/** The tabs that hold record views (everything but Overview). */
export type AdminRecordViewTab = Exclude<AdminRecordTab, 'overview'>;

export type AdminRecordView = {
    /** The path segment of the view's route under its tab. */
    key: string,
    /** Retired keys of the view: their links redirect to it. */
    aliases?: string[],
    tab: AdminRecordViewTab,
    label: AdminSectionLabel,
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
    summaryLabel?: AdminSectionLabel,
    /** Feeds the Overview panel; a view without one gets no panel. */
    summary?: RecordSummaryLoader,
};

export type AdminVisibleViews = {
    views: Ref<AdminRecordView[]>,
    /** Whether every permission check has answered, so `views` is final. */
    settled: Ref<boolean>,
};
