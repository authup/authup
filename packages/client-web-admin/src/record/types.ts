/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RecordSummaryLoader } from '@authup/client-web-components';
import type { Component, Ref } from 'vue';
import type { AdminLabel } from '../sections/types.ts';

/** A tab of a record page. It shows while the actor may see one of its views. */
export type RecordTab = {
    /** The path segment of the tab's route. */
    key: string,
    label: AdminLabel,
};

export type RecordView = {
    /** The path segment of the view's route under its tab. */
    key: string,
    /** Retired keys of the view: their links redirect to it. */
    aliases?: string[],
    /** The key of a tab: `access`, `security`, `activity` or one of the section's own `tabs`. */
    tab: string,
    label: AdminLabel,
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
    summaryLabel?: AdminLabel,
    /** Feeds the Overview panel; a view without one gets no panel. */
    summary?: RecordSummaryLoader,
};

export type VisibleViews = {
    views: Ref<RecordView[]>,
    /** Whether every permission check has answered, so `views` is final. */
    settled: Ref<boolean>,
};
