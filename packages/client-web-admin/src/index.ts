/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

export type { IAdmin, AdminBreadcrumbRoot, AdminOptions } from './admin/index.ts';
export { defineAdmin, injectAdmin } from './admin/index.ts';
export type {
    BreadcrumbChild,
    EntityBreadcrumbAncestor,
    EntityBreadcrumbContext,
    RecordHeading,
    RecordNamed,
    SectionBreadcrumbOptions,
} from './composables/index.ts';
export {
    buildEntityBreadcrumb,
    buildRecordHeading,
    provideRecordLinks,
    useRecordLink,
    useRecordURL,
    usePathAncestors,
    useSectionBreadcrumb,
    useSectionURLs,
} from './composables/index.ts';
export type { AdminNavigationItemMeta, AdminNavigationOptions } from './navigation/index.ts';
export { buildAdminNavigation } from './navigation/index.ts';
export type { RecordTab, RecordView, VisibleViews } from './record/index.ts';
export {
    ARealmCounts,
    ARecordSummaries,
    useRecordTabs,
    useRecordViewCrumb,
    useRecordViewRoute,
    useVisibleViews,
} from './record/index.ts';
export type {
    AdminAddPageEmits,
    AdminListPageEmits,
    AdminOverviewPageEmits,
    AdminOverviewPageProps,
    AdminRealmOverviewPageProps,
    AdminRoutesOptions,
    AdminSectionPage,
    AdminSectionPages,
    AdminSectionRoutesContext,
    RecordTabRoutesOptions,
} from './route/index.ts';
export {
    AdminRouteMetaKey,
    AdminRouteName,
    buildAdminRoutes,
    buildRecordTabRoutes,
    canOpenAdminRoute,
} from './route/index.ts';
export { default as APageOutlet } from './route/PageOutlet.ts';
export type {
    AdminLabel,
    AdminLabelLookup,
    AdminSection,
    AdminSectionURLs,
} from './sections/index.ts';
export {
    AdminSectionName,
    adminSections,
    buildAdminSectionURL,
    defineAdminSection,
    findAdminSection,
    omitAdminSections,
    pickAdminSections,
} from './sections/index.ts';

export type {
    EntityEventStatsLoadFn,
    EntityEventStatsResponse,
    EntityStats,
    EntityStatsLoadFn,
    EntityStatsLoadQuery,
    EntityStatsOptions,
    EntityStatsResponseLike,
    EntityStatsWindow,
    EntityStatsWindowEntry,
    StatsWindowCoverage,
} from './composables/index.ts';
export { ENTITY_STATS_WINDOWS, useEntityStats } from './composables/index.ts';
export { AEntityActivity, AStatsWindowSwitch } from './stats/index.ts';

// Used by the dashboard and the login page of Authup's console only. Not part
// of the public API.
export { useAdminErrorToast, useEventStats } from './composables/index.ts';
