# @authup/client-web-admin

**The pages of the Authup admin console, for apps that mount them into their own shell.**

You decide which sections of the admin area your app shows and under which path. The package supplies their pages, routes, navigation entries, breadcrumbs and record tabs, so your app does not keep its own copy.

[Installation](#installation) · [Quick start](#quick-start) · [Sections](#sections) · [Routes and navigation](#routes-and-navigation) · [The admin definition](#the-admin-definition) · [Page building blocks](#page-building-blocks) · [Record views](#record-views) · [Statistics](#statistics) · [API](#api) · [Notes](#notes)

## Why @authup/client-web-admin?

An app that embeds Authup's user, role or client management needs more than the list and form components of [`@authup/client-web-components`](../client-web-components): it needs to know which sections exist, who may see them, where each record lives and which tabs a record has. Without a shared source, every host copies that from Authup's console and falls behind with each release.

| Concern | Without it | With it |
|---------|------------|---------|
| Which sections exist | A hand-written list of routes, icons and labels | `adminSections`, selected with `pickAdminSections` / `omitAdminSections` |
| The pages of a section | Collection, add and record pages written per entity | `admin.routes` |
| Navigation entries | Icons, labels and permission names copied per entry | `admin.navigation` |
| Mounting under a prefix | `/users/...` literals to rewrite | One `base`; every url is derived from it |
| Links between records | A resolver per host | `provideRecordLinks()`; a section you did not mount yields no link |
| Record tabs | A tab bar and a view list per entity | `section.views`, with tabs of your own in `section.tabs` |

## Installation

```shell
npm install @authup/client-web-admin @authup/client-web-components @authup/client-web-kit @authup/client-web-components-theme
```

- ESM only, Vue 3. Every module renders on a server (no `window` or `document` at setup).
- Peer dependencies: `vue`, `vue-router`, `pinia`, `@ilingo/vue` and the vuecs packages `@vuecs/core`, `@vuecs/button`, `@vuecs/elements`, `@vuecs/forms`, `@vuecs/icon`, `@vuecs/link`, `@vuecs/navigation`, `@vuecs/overlays`.
- The package reads the store, HTTP client and translator of [`@authup/client-web-kit`](../client-web-kit), and its pages render the views of [`@authup/client-web-components`](../client-web-components). [Host plugins](#host-plugins) lists what your app installs for both.

## Quick start

Define your admin area once:

```ts
import { adminSections, defineAdmin, pickAdminSections } from '@authup/client-web-admin';

export const admin = defineAdmin({
    sections: pickAdminSections(adminSections, ['users', 'roles', 'permissions']),
    base: '/admin',
    breadcrumbRoot: {
        label: 'Admin',
        url: '/admin',
        icon: 'fa6-solid:gear',
    },
    meta: { layout: 'admin' },
});
```

Then mount its routes and install it on the app:

```ts
import { createApp } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { admin } from './admin.ts';
import App from './App.ts';

const router = createRouter({ history: createWebHistory(), routes: admin.routes });

const app = createApp(App);

app.use(router);
app.use(admin);
```

Your root component, `App.ts` here, calls `provideRecordLinks()`, so the kit's record views link to the sections you mounted, and wraps the `<RouterView>` in `<Suspense>`, since the record pages use `async setup()`. The page is keyed by the route params, since a record page loads its record once:

```ts
import { provideRecordLinks } from '@authup/client-web-admin';
import { Suspense, defineComponent, h } from 'vue';
import type { VNode } from 'vue';
import type { RouteLocationNormalizedLoaded } from 'vue-router';
import { RouterView } from 'vue-router';

type RouterViewSlot = { Component?: VNode, route: RouteLocationNormalizedLoaded };

export default defineComponent({
    setup() {
        provideRecordLinks();

        return () => h(Suspense, null, {
            default: () => h(RouterView, null, {
                default: ({ Component: page, route }: RouterViewSlot) => page && h(page, { key: JSON.stringify(route.params) }),
            }),
        });
    },
});
```

### Host plugins

The pages need these on the app before it mounts. Call it after the `app.use(router)` of the quick start:

```ts
import { provideEntityCollectionViewStore } from '@authup/client-web-components';
import clientWebComponentsTheme from '@authup/client-web-components-theme';
import { install } from '@authup/client-web-kit';
import vuecs from '@vuecs/core';
import { createRouteFilterStore } from '@vuecs/filters/router';
import installForms from '@vuecs/forms';
import installIcon from '@vuecs/icon';
import installNavigation from '@vuecs/navigation';
import installOverlays from '@vuecs/overlays';
import installTable from '@vuecs/table';
import installTree from '@vuecs/tree';
import { createPinia } from 'pinia';
import type { App } from 'vue';
import type { Router } from 'vue-router';

export function installHostPlugins(app: App, router: Router) {
    const pinia = createPinia();

    app.use(pinia);
    provideEntityCollectionViewStore(createRouteFilterStore(router), app);

    install(app, { baseURL: 'https://auth.example.com', pinia });

    app.use(vuecs, { themes: [clientWebComponentsTheme()] });
    app.use(installForms);
    app.use(installOverlays);
    app.use(installTable);
    app.use(installIcon);
    app.use(installNavigation);
    app.use(installTree);
}
```

- **One writer for the route query.** With `provideEntityCollectionViewStore`, every collection keeps its filters, sort and folder in the route query, so a filtered list survives a reload and can be linked. Without it they live in memory. Do not write the query from a second place: spreading `route.query` drops keys the store has just written.
- **Global components.** Some components are resolved by name, so a missing install renders an unknown element: `VCFormGroup`, `VCFormInput`, `VCFormSelect` and `VCFormTextarea` in the client form, `VCTable` in the record views, `VCIcon` in titles, navigation items and breadcrumbs, `VCNavItems` in the record tabs, `VCDropdownMenuItem` in delete menus and `VCTree` in the folder tree.

### Route access

- **Page access is your guard's job.** The package writes `requireLoggedIn` and `requirePermissions` into the meta of the page routes, next to your own `meta`, and enforces neither.
- **Check every matched route, not `to.meta`.** The collection route and its `add` child each carry a list. Vue Router merges the meta of all matched routes into `to.meta`, so a guard reading that sees the deepest list only.
- **Record view permissions are checked by the package.** A view route carries its key as `recordView`, and a view the session may not see hands over to its tab.

`canOpenAdminRoute(to, store)` applies this rule in your guard. Call it once the store is resolved and `requireLoggedIn` is checked. It answers whether the session holds a permission of every list in `to.matched`; a list passes on any one of its permissions. It names no record, so the pages and the API still decide about the single one.

```ts
import { canOpenAdminRoute } from '@authup/client-web-admin';
import type { Store } from '@authup/client-web-kit';
import type { Router } from 'vue-router';

export function guardAdminRoutes(router: Router, store: Store) {
    router.beforeEach(async (to) => (await canOpenAdminRoute(to, store)) || { path: '/' });
}
```

### In a Nuxt app

Keep the definition in a file of its own and add its routes to the file-based pages in `router.options.ts`. Nuxt reads that from the source directory, or from `app/` when `pages/` sits at the project root:

```ts
import type { RouterConfig } from '@nuxt/schema';
import { admin } from '../config/admin';

export default {
    routes: (routes) => [
        ...routes,
        ...admin.routes,
    ],
} satisfies RouterConfig;
```

Call `nuxtApp.vueApp.use(admin)` in a plugin and `provideRecordLinks()` in `app.vue`. `<NuxtPage>` supplies the `<Suspense>` and the page key, and the middleware of [`@authup/client-web-nuxt`](../client-web-nuxt) applies the route access rule.

A Nuxt module adds such a file through a hook. Do not mark it `optional`: with `experimental.staticRoutes`, Nuxt then answers 404 for every route it adds.

```ts
nuxt.hook('pages:routerOptions', ({ files }) => {
    files.push({ path: resolver.resolve('./runtime/router.options.ts') });
});
```

## Sections

A section is one area of the admin console: a path, an icon, a translated label, the permissions of its navigation entry, the views of its record page and its pages.

```ts
type AdminSection = {
    name: string,                 // 'users'
    path: string,                 // one url segment: 'users'
    icon: string,                 // 'fa6-solid:user'
    label: AdminLabel,            // text, or a lookup in the app's catalogs
    permissions: string[],        // any of these shows the navigation entry
    tabs?: RecordTab[],           // own tabs of the record page
    views?: RecordView[],         // what the tabs show
    pages?: AdminSectionPages,    // a section without them gets its `routes` only
    routes?: (ctx: AdminSectionRoutesContext) => RouteRecordRaw[], // extra routes
};

type AdminSectionPage = {
    component: () => Promise<Component>,
    permissions: string[],        // any of these opens the page
};

type AdminSectionPages = {
    collection: AdminSectionPage,        // the title row and a router view
    list: () => Promise<Component>,      // inside the collection
    add?: AdminSectionPage,              // inside the collection, at `add`
    record?: AdminSectionPage,           // at `:id`
    overview?: () => Promise<Component>, // inside the record
};
```

`adminSections` lists the thirteen built-in sections in the console's sidebar order: realms, clients, scopes, identity providers, keys, trust anchors, users, paths, roles, policies, permissions, sessions and events. `AdminSectionName` names them.

```ts
import {
    AdminSectionName,
    adminSections,
    defineAdminSection,
    findAdminSection,
    omitAdminSections,
} from '@authup/client-web-admin';

// everything except key management
const sections = omitAdminSections(adminSections, [
    AdminSectionName.KEYS,
    AdminSectionName.TRUST_ANCHORS,
]);

// the users section without its authenticators view
const users = findAdminSection(adminSections, AdminSectionName.USERS)!;
const trimmed = defineAdminSection({
    ...users,
    views: (users.views ?? []).filter((view) => view.key !== 'authenticators'),
});
```

- `pickAdminSections` and `omitAdminSections` keep the order of the list you pass, not the order of the names.
- `defineAdminSection` throws for an empty `name`, an empty `path`, a `path` containing `/` and an `overview` page without a `record` page. Tab keys, view keys and aliases consist of `a-z`, `0-9` and `-` and are unique within the section, and a view names a tab that exists.
- A section of your own is an `AdminSection` like any other. Its `label` is plain text, or a `{ namespace, key }` lookup in a catalog your app registered.

### Replace one page

A page is a lazy component, so a section with one page swapped is a new section:

```ts
import {
    AdminSectionName,
    adminSections,
    defineAdminSection,
} from '@authup/client-web-admin';

const sections = adminSections.map((section) => {
    if (section.name !== AdminSectionName.USERS || !section.pages) {
        return section;
    }

    return defineAdminSection({
        ...section,
        pages: { ...section.pages, overview: () => import('./UserOverview.vue') },
    });
});
```

A replaced page takes over the contract of the built-in one:

| Page | Receives | Emits | Types |
|------|----------|-------|-------|
| `list` | nothing | `deleted`, `failed` | `AdminListPageEmits` |
| `add` | nothing | `failed`; opens the created record itself | `AdminAddPageEmits` |
| `overview` | the record as `entity` | `updated`, `failed` | `AdminOverviewPageProps`, `AdminOverviewPageEmits` |

- The `overview` of the realms section also receives the realm's `endpoints` (`AdminRealmOverviewPageProps`).
- Sessions and events have no page that edits them. Their frames handle `failed` only, so `deleted` and `updated` have no effect there.
- A `collection` or `record` page is a frame: a replacement renders the pages inside it and handles what they emit. Use `<APageOutlet>` in place of a nested `<RouterView>`. It keeps showing the page's own child while a host such as Nuxt suspends on the next page, where a `<RouterView>` would render the next route's child without its props.

## Routes and navigation

`admin.routes` and `admin.navigation` are built by two plain functions, which you can also call yourself.

`buildAdminRoutes(options)` returns the routes of every section: the collection with its list and add page, the section's own `routes`, and the record with its overview and view tabs. A section without `pages` gets its own `routes` only. Two sections with the same `name` or `path` are refused with an error.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `sections` | `AdminSection[]` | required | The sections to mount |
| `base` | `string` | `''` | Path prefix, relative to the router's history base |
| `meta` | `RouteMeta` | none | Merged into the meta of every page |

A host that builds its own record route takes the view tabs, with their redirects, from `buildRecordTabRoutes({ section, base })`, where `base` defaults to `''`:

```ts
import {
    AdminRouteMetaKey,
    AdminSectionName,
    adminSections,
    buildRecordTabRoutes,
    findAdminSection,
} from '@authup/client-web-admin';
import type { RouteRecordRaw } from 'vue-router';
import UserRecord from './UserRecord.vue';

const users = findAdminSection(adminSections, AdminSectionName.USERS)!;

const route : RouteRecordRaw = {
    path: '/admin/users/:id',
    component: UserRecord,
    meta: {
        [AdminRouteMetaKey.REQUIRED_LOGGED_IN]: true,
        [AdminRouteMetaKey.REQUIRED_PERMISSIONS]: users.pages?.record?.permissions,
    },
    children: buildRecordTabRoutes({ section: users, base: '/admin' }),
};
```

The `<APageOutlet>` of your record page has to pass the record as `entity`, and the route has to name its param `id`.

`buildAdminNavigation({ sections, base })` returns one `@vuecs/navigation` link per section, in the order given. Each carries `requireLoggedIn`, the section's `requirePermissions` and the lookup of its label as `i18n` in `meta`, for your navigation to filter and translate. A plain-text label is the entry's `name`; otherwise `name` is the section's name until you resolve `i18n`. Home entries and separators are yours:

```ts
import { admin } from './admin.ts';

const items = [
    {
        name: 'Home',
        type: 'link',
        url: '/',
    },
    ...admin.navigation,
];
```

## The admin definition

`defineAdmin(options)` returns an immutable object, which is also the Vue plugin. It holds nothing of a request or a session, so one module constant serves every app of a process, server renders included. `injectAdmin()` reads it inside `setup()` and throws `The admin definition has not been installed.` without one.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `sections` | `AdminSection[]` | required | The sections this app mounts |
| `base` | `string` | `''` | Path prefix of the admin area. `admin`, `/admin` and `/admin/` are the same |
| `breadcrumbRoot` | `{ label, url, icon? }` | the Home crumb at `base` | First crumb of every breadcrumb |
| `meta` | `RouteMeta` | none | Merged into the route meta of every page |

| Member | Returns |
|--------|---------|
| `routes` | The routes of every section, for your router |
| `navigation` | One link per section, as new items on every read |
| `sections`, `base`, `breadcrumbRoot` | The options, with `base` normalized to `''` or `/admin` |
| `findSection(name)` | The section, or `undefined` when it is not mounted |
| `buildSectionURLs(name)` | `{ overviewUrl, addUrl }`. Throws when the section is not mounted |
| `buildRecordURL(name, id, ...segments)` | `/admin/users/<id>/access`, or `undefined` when the section is not mounted |

## Page building blocks

These are what the built-in pages are made of, for pages of your own. The composables (`use*` and `provideRecordLinks`) read the admin definition, the router or the translator through `inject()`, so call them synchronously in `setup()`, before the first `await`. The `build*` functions are plain and may run after it.

```ts
import { useSectionBreadcrumb, useSectionURLs } from '@authup/client-web-admin';
import { defineComponent } from 'vue';

export default defineComponent({
    setup() {
        const urls = useSectionURLs('roles');
        const breadcrumb = useSectionBreadcrumb('roles', { add: true });

        return { urls, breadcrumb };
    },
});
```

With `base: '/admin'` and the `Admin` root crumb of the [quick start](#quick-start), `urls` is `{ overviewUrl: '/admin/roles', addUrl: '/admin/roles/add' }`, and the breadcrumb is `Admin`, `Roles` and, on the add route, `Add`.

| Export | Purpose |
|--------|---------|
| `useSectionURLs(name)` | The section's overview and add urls |
| `useSectionBreadcrumb(name, { add?, children? })` | Root crumb, section crumb and at most one leaf for the current route |
| `buildEntityBreadcrumb({ base, entity, path, ancestors?, tabs?, view? })` | Extends a section breadcrumb with the record, its tab and its view. A plain function, safe after an `await` |
| `usePathAncestors()` | Returns a builder that turns a record's folder path into breadcrumb ancestors |
| `buildRecordHeading(entity, localizeName?)` | Heading and sub title of a record: the display name where there is one, else the name |
| `useRecordURL(section)` | A function from id to record url, which answers `undefined` when no mounted route takes the id. Checks no permission |
| `useRecordLink(sections)` | A function from section and id to the record url, `undefined` when the session may not open it or no mounted route takes the id |
| `provideRecordLinks()` | Feeds those links to the record views of `@authup/client-web-components` |

## Record views

A record page has an overview and the tabs `access`, `security` and `activity`, followed by the section's own `tabs`. Each tab shows the views the section lists for it. A view is hidden from a session that lacks its `permissions`, and a tab without a visible view is hidden too.

```ts
type RecordView = {
    key: string,                              // url segment and identity: 'roles'
    tab: string,                              // the key of a tab: 'access'
    label: AdminLabel,
    permissions?: string[],                   // any of these shows the view
    component: () => Promise<Component>,      // loaded when the view opens
    props?: Record<string, unknown> | ((entity: { id: string }) => Record<string, unknown>),
    aliases?: string[],                       // older url segments that redirect here
    summary?: RecordSummaryLoader,            // the card on the overview
    summaryLabel?: AdminLabel,
};
```

Adding a view is the lightest way to show your own data on a record. It needs no copy of a page:

```ts
import {
    AdminSectionName,
    adminSections,
    defineAdminSection,
    findAdminSection,
} from '@authup/client-web-admin';

const users = findAdminSection(adminSections, AdminSectionName.USERS)!;

const section = defineAdminSection({
    ...users,
    tabs: [{ key: 'billing', label: 'Billing' }],
    views: [
        ...(users.views ?? []),
        {
            key: 'invoices',
            tab: 'billing',
            label: 'Invoices',
            component: () => import('./UserInvoices.vue'),
        },
    ],
});
```

- A view component receives the record as `entity`, next to its `props`. A `props` function returns all of its props instead.
- The routes of the tabs and views come from `buildAdminRoutes`, or from `buildRecordTabRoutes` for your own record route. A tab forwards to its first visible view, and `?view=<key>` as well as each alias redirect to the view's route.
- The route of a view carries its key under `AdminRouteMetaKey.RECORD_VIEW`. `useRecordViewRoute` and `useRecordViewCrumb` read it.
- `useRecordTabs(section, entityId)` returns the tab bar items, and `<ARecordSummaries :section :entity-id>` renders the summary cards of the overview. `<ARealmCounts :realm-id>` is the realm overview's count row.

## Statistics

`<AEntityActivity>` renders the boxes above an entity list: its total, and how many records were created, updated and deleted in the chosen window. For an entity of Authup, `type` and `load` are enough:

```vue
<AEntityActivity type="user" :load="(query) => client.user.getStats(query)" />
```

An app with entities and events of its own passes the event read as well. Here the events come from another service, which names its retention `retentionDays`:

```vue
<script setup lang="ts">
import { AEntityActivity } from '@authup/client-web-admin';
import type { EntityEventStatsLoadFn, EntityStatsLoadFn } from '@authup/client-web-admin';

defineProps<{ loadProjects: EntityStatsLoadFn, loadEvents: EntityEventStatsLoadFn }>();
</script>
<template>
    <AEntityActivity
        type="project"
        :load="loadProjects"
        :load-events="loadEvents"
        :event-coverage="(meta) => ({ retentionDays: meta.retentionDays })"
    />
</template>
```

| Prop | Purpose |
|------|---------|
| `type` | The entity type, the `refType` of its events |
| `load` | The statistic of the entity, for the total (`meta.total`) |
| `audited` | `false` for an entity without events: only the total is shown |
| `realmScoped` | `false` for an entity without a realm: neither read is filtered by the managed realm |
| `loadEvents` | The event read. It receives the query (`filters`, a time bucket and `name` as `groups`, the `count` aggregate) and answers `{ data, meta }`: rows with `name` and `count`, and a `meta` with `total`. Default: `client.event.getStats` |
| `eventFilters` | Merged over the filters of the event read, which are `scope: 'entity'`, `refType` and `realmId` (the managed realm and `null`). A key set to `undefined` drops that filter |
| `eventNames` | The event names behind the boxes, e.g. `{ deleted: 'removed' }`. Default: `created`, `updated`, `deleted` |
| `eventCoverage` | How far back the events reach, from the `meta` of the answer: `{ retentionDays, aggregateFrom? }`, with `0` for no limit. A window past it is disabled, and a selected one gives way to the longest that is covered. Default: the retention Authup reports, so an event source of your own that deletes old events has to pass it, or a long window counts too few |
| `eventPermission` | The permission the three operation boxes need. Default: `event_read` |

A new `loadEvents` alone does not reload the boxes, so an inline function is fine. Give the component a `:key` to switch it to another source.

The query a read receives is built with `@rapiq/core` and bounds `createdAt` from below. Hand it to a client that takes such a query, or encode it with `buildQueryString` of `@authup/core-http-kit`; it is not plain JSON.

The `aside` slot sits at the end of the row of the window switch.

For boxes of your own, `useEntityStats({ load, filters, window, groups?, paused?, onError? })` runs one read and repeats it when its filters or its window change. It returns `response`, `busy`, `forbidden` (the read answered 403) and `load`. `ENTITY_STATS_WINDOWS` holds the windows `24h`, `7d`, `30d` and `90d`, and `<AStatsWindowSwitch v-model :coverage :disabled-title>` lets a visitor pick one.

## API

| Group | Exports |
|-------|---------|
| Definition | `defineAdmin`, `injectAdmin`; types `IAdmin`, `AdminOptions`, `AdminBreadcrumbRoot` |
| Sections | `adminSections`, `AdminSectionName`, `defineAdminSection`, `pickAdminSections`, `omitAdminSections`, `findAdminSection`, `buildAdminSectionURL`; types `AdminSection`, `AdminLabel`, `AdminLabelLookup`, `AdminSectionURLs` |
| Routes | `buildAdminRoutes`, `buildRecordTabRoutes`, `canOpenAdminRoute`, `AdminRouteMetaKey` (`requireLoggedIn`, `requireLoggedOut`, `requirePermissions`, `ignoreAuthorizationCode`, `recordView`), `AdminRouteName`; types `AdminRoutesOptions`, `RecordTabRoutesOptions`, `AdminSectionPage`, `AdminSectionPages`, `AdminSectionRoutesContext`, `AdminListPageEmits`, `AdminAddPageEmits`, `AdminOverviewPageProps`, `AdminRealmOverviewPageProps`, `AdminOverviewPageEmits` |
| Navigation | `buildAdminNavigation`; types `AdminNavigationOptions`, `AdminNavigationItemMeta` |
| Page building blocks | `APageOutlet` and the values of [Page building blocks](#page-building-blocks); types `SectionBreadcrumbOptions`, `BreadcrumbChild`, `EntityBreadcrumbContext`, `EntityBreadcrumbAncestor`, `RecordNamed`, `RecordHeading` |
| Record views | `ARecordSummaries`, `ARealmCounts`, `useVisibleViews`, `useRecordTabs`, `useRecordViewRoute`, `useRecordViewCrumb`; types `RecordView`, `RecordTab`, `VisibleViews` |
| Statistics | `AEntityActivity`, `AStatsWindowSwitch`, `useEntityStats`, `ENTITY_STATS_WINDOWS`; types `EntityStatsLoadFn`, `EntityStatsLoadQuery`, `EntityStatsResponseLike`, `EntityStatsOptions`, `EntityStats`, `EntityStatsWindow`, `EntityStatsWindowEntry`, `EntityEventStatsLoadFn`, `EntityEventStatsResponse`, `StatsWindowCoverage` |

The page components are not exported: they are reached through `section.pages`. `useEventStats` and `useAdminErrorToast` are exported for Authup's console and are not part of the API.

## Notes

- **No styles.** The package ships no CSS. The stylesheet of [`@authup/client-web-components-theme`](../client-web-components-theme) scans it for class names.
- **Heading classes.** A page heading has a default style (`a-title`, `a-sub-title`) in `@authup/client-web-components-theme`. It also carries `title` and `no-border`, the classes of Authup's own app theme, so a host that styles `.title` applies its own look.
- **No icon data.** A host that bundles its icons (`NuxtIconBundle` or its own registration) has to scan this package's `dist/` too, or icons render as empty slots without a build error.
- **Toasts and dialogs.** Render one `<VCToaster>` and one `<VCAlertDialogProvider>` in your shell. The components here raise toasts and confirmations through `@vuecs/overlays`.
- **Client sign-in test.** The clients section's authorization view runs a sign-in against your app. It sends the browser to the base url of the kit's HTTP client, so a client you pass to the kit yourself needs a public one. `buildAdminRoutes` registers its callback route, `<base>/clients/test/callback`, named `AdminRouteName.CLIENT_TEST_CALLBACK`. It carries `ignoreAuthorizationCode` in its `meta`: a route guard that redeems a `?code=` as a login must skip it. The middleware of `@authup/client-web-nuxt` does. A host that builds its own routes and registers none sees the test disabled, with a hint.
- **An unmounted section is not an error for links.** A record link, a breadcrumb ancestor or a summary that points at a section you did not mount renders as plain text.
- **Realm scope.** Collections follow the realm the kit's store manages (`realmManagementId`). A host without a realm switcher shows the session's own realm.

## License

Made with 💚

Published under [Apache 2.0](./LICENSE).
