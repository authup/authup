# @authup/client-web-admin

**The pages of the Authup admin console, for apps that mount them into their own shell.**

You decide which sections of the admin area your app shows and under which path. The package supplies their pages, routes, navigation entries, breadcrumbs and record tabs, so your app does not keep its own copy.

[Installation](#installation) · [Quick start](#quick-start) · [Sections](#sections) · [Routes and navigation](#routes-and-navigation) · [Host context](#host-context) · [Page building blocks](#page-building-blocks) · [Record views](#record-views) · [API](#api) · [Notes](#notes)

## Why @authup/client-web-admin?

An app that embeds Authup's user, role or client management needs more than the list and form components of [`@authup/client-web-components`](../client-web-components): it needs to know which sections exist, who may see them, where each record lives and which tabs a record has. Without a shared source, every host copies that from Authup's console and falls behind with each release.

| Concern | Without it | With it |
|---------|------------|---------|
| Which sections exist | A hand-written list of routes, icons and labels | `adminSections`, selected with `pickAdminSections` / `omitAdminSections` |
| The pages of a section | Collection, add and record pages written per entity | `buildAdminRoutes({ sections })` |
| Navigation entries | Icons, labels and permission names copied per entry | `buildAdminNavigation({ sections })` |
| Mounting under a prefix | `/users/...` literals to rewrite | One `base`; every url is derived from it |
| Links between records | A resolver per host | `provideRecordLinks()`; a section you did not mount yields no link |
| Record tabs | A tab bar and a view list per entity | `section.views`, routed by `buildAdminRoutes` or `buildRecordTabRoutes` |

## Installation

```shell
npm install @authup/client-web-admin @authup/client-web-components @authup/client-web-kit @authup/client-web-components-theme
```

- ESM only, Vue 3. Every module renders on a server (no `window` or `document` at setup).
- Peer dependencies: `vue`, `vue-router`, `pinia`, `@ilingo/vue` and the vuecs packages `@vuecs/core`, `@vuecs/button`, `@vuecs/elements`, `@vuecs/forms`, `@vuecs/icon`, `@vuecs/link`, `@vuecs/navigation`, `@vuecs/overlays`.
- The package reads the store, HTTP client and translator of [`@authup/client-web-kit`](../client-web-kit), and its pages render the views of [`@authup/client-web-components`](../client-web-components). [Host plugins](#host-plugins) lists what your app installs for both.
- The page headings use the classes `title` and `no-border`, which `@authup/client-web-components-theme` does not style. Import the stylesheet of [`@authup/client-web-theme`](../client-web-theme) as well, or style these two classes yourself.

## Quick start

Where you create the app, pick your sections, mount their routes and provide the context:

```ts
import {
    adminSections,
    buildAdminRoutes,
    pickAdminSections,
    provideAdminContext,
} from '@authup/client-web-admin';
import { createApp } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import App from './App.ts';

const app = createApp(App);
const sections = pickAdminSections(adminSections, ['users', 'roles', 'permissions']);

const router = createRouter({
    history: createWebHistory(),
    routes: buildAdminRoutes({
        sections,
        base: '/admin',
        meta: { layout: 'admin' },
    }),
});

app.use(router);

provideAdminContext(app, {
    base: '/admin',
    sections,
    config: { apiUrl: 'https://auth.example.com' },
    breadcrumbRoot: {
        label: 'Admin',
        url: '/admin',
        icon: 'fa6-solid:gear',
    },
});
```

Give `buildAdminRoutes` and `provideAdminContext` the same `sections` and `base`. Your root component, `App.ts` here, calls `provideRecordLinks()`, so the kit's record views link to the sections you mounted, and wraps the `<RouterView>` in `<Suspense>`, since the record pages use `async setup()`. The page is keyed by the route params, since a record page loads its record once:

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

Authup's console applies this rule: a session is required when any route in `to.matched` carries `requireLoggedIn`. Then every route in `to.matched` with a non-empty `requirePermissions` must pass, and a list passes when the session holds any one of its permissions. It evaluates each list with `store.permissionEvaluator.preEvaluateOneOf({ name: permissions, data })`, where `data` is a `PolicyData` of `@authup/access` carrying the signed-in user as `identity`. The call throws on a denial. It names no record, so the pages and the API still decide about the single record.

### In a Nuxt app

Add the routes to the file-based pages in `router.options.ts`. Nuxt reads it from the source directory, or from `app/` when `pages/` sits at the project root:

```ts
import { buildAdminRoutes } from '@authup/client-web-admin';
import type { RouterConfig } from '@nuxt/schema';
import { sections } from '../config/admin';

export default {
    routes: (routes) => [
        ...routes,
        ...buildAdminRoutes({ sections, base: '/admin' }),
    ],
} satisfies RouterConfig;
```

Call `provideAdminContext` in a plugin and `provideRecordLinks()` in `app.vue`. `<NuxtPage>` supplies the `<Suspense>` and the page key, and the middleware of [`@authup/client-web-nuxt`](../client-web-nuxt) applies the route access rule.

## Sections

A section is one area of the admin console: a path, an icon, a translated label, the permissions of its navigation entry, the views of its record page and its pages.

```ts
type AdminSection = {
    name: string,                 // 'users'
    path: string,                 // one url segment: 'users'
    icon: string,                 // 'fa6-solid:user'
    label: AdminSectionLabel,     // a lookup in the @authup/i18n catalogs
    fallbackLabel: string,        // shown until the label resolves
    permissions: string[],        // any of these shows the navigation entry
    views?: RecordView[],         // the tabs of the record page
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
- `defineAdminSection` throws for an empty `name`, an empty `path`, a `path` containing `/` and an `overview` page without a `record` page. A view key or alias must consist of `a-z`, `0-9` and `-`, be unique within the section and not be a tab name (`access`, `security`, `activity`).
- A section of your own is an `AdminSection` like any other. Its `label` has to resolve in a catalog your app registered.

### Replace one page

A page is a lazy component, so a section with one page swapped is a new section:

```ts
import {
    AdminSectionName,
    adminSections,
    defineAdminSection,
} from '@authup/client-web-admin';
import UserOverview from './UserOverview.vue';

const sections = adminSections.map((section) => {
    if (section.name !== AdminSectionName.USERS || !section.pages) {
        return section;
    }

    return defineAdminSection({
        ...section,
        pages: { ...section.pages, overview: async () => UserOverview },
    });
});
```

A replaced page takes over the contract of the built-in one. An `overview` receives the record as `entity` and emits `updated` and `failed`. A `list` emits `deleted` and `failed`. An `add` page navigates to the new record itself and emits `failed`.

## Routes and navigation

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

The `<RouterView>` of your record page has to pass the record as `entity`.

`buildAdminNavigation({ sections, base })` returns one `@vuecs/navigation` link per section, in the order given. Each carries `requireLoggedIn`, the section's `requirePermissions` and its `i18n` label in `meta`, for your navigation to filter and translate. Home entries and separators are yours:

```ts
import { adminSections, buildAdminNavigation } from '@authup/client-web-admin';

const items = [
    {
        name: 'Home',
        type: 'link',
        url: '/',
    },
    ...buildAdminNavigation({ sections: adminSections, base: '/admin' }),
];
```

## Host context

`provideAdminContext(app, options)` stores the context on the app and returns it. `injectAdminContext()` reads it inside `setup()` and throws `The admin context has not been provided.` without one.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `sections` | `AdminSection[]` | required | The sections this app mounts |
| `config.apiUrl` | `string` | required | The Authup API. The client sign-in test calls it |
| `base` | `string` | `''` | Path prefix of the admin area. `admin`, `/admin` and `/admin/` are the same |
| `breadcrumbRoot` | `{ label, url, icon? }` | the Home crumb at `base` | First crumb of every breadcrumb |

| Member | Returns |
|--------|---------|
| `base` | The normalized prefix: `''` or `/admin` |
| `findSection(name)` | The section, or `undefined` when it is not mounted |
| `buildSectionURLs(name)` | `{ overviewUrl, addUrl }`. Throws when the section is not mounted |
| `buildRecordURL(name, id, ...segments)` | `/admin/users/<id>/access`, or `undefined` when the section is not mounted |

The context belongs to one app. Two apps in one process (two server renders, two hosts) each resolve their own urls.

## Page building blocks

These are what the built-in pages are made of, for pages of your own. The composables (`use*` and `provideRecordLinks`) read the context, the router or the translator through `inject()`, so call them synchronously in `setup()`, before the first `await`. The `build*`, `is*` and `replace*` functions are plain and may run after it.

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
| `replaceRecordKeyWithId(router, route, id)` | Replaces a record opened by name with its id in the address bar |
| `useRecordLink(sections)` | A function from section and id to the record url, `undefined` when the session may not open it |
| `provideRecordLinks()` | Feeds those links to the record views of `@authup/client-web-components` |
| `useAdminToast()`, `useAdminErrorToast()` | `show(...)` over the `@vuecs/overlays` toaster; the error variant translates the error first |
| `useEntityStats(options)`, `useEventStats(options)` | The counts behind `AEntityActivity` and the dashboard |
| `ENTITY_STATS_WINDOWS`, `EVENT_STATS_WINDOWS` | The `24h` / `7d` / `30d` / `90d` windows by name; both are the same table |
| `buildStatsWindowStart(entry, now)` | The lower bound of a window, given as an entry such as `ENTITY_STATS_WINDOWS['7d']`, snapped to the start of its first hour or day |
| `isStatsWindowCovered(entry, coverage, now)` | Whether the event retention and rollups answer the whole window of such an entry |
| `AEntityActivity`, `AStatsWindowSwitch` | The count cards above a collection and their window switch |

## Record views

A record page has an overview and up to three tabs: `access`, `security` and `activity`. Each tab shows the views the section lists for it, and a view is hidden from a session that lacks its `permissions`.

```ts
type RecordView = {
    key: string,                              // url segment and identity: 'roles'
    tab: 'access' | 'security' | 'activity',
    label: AdminSectionLabel,
    permissions?: string[],                   // any of these shows the view
    component: () => Promise<Component>,      // loaded when the view opens
    props?: Record<string, unknown> | ((entity: { id: string }) => Record<string, unknown>),
    aliases?: string[],                       // older url segments that redirect here
    summary?: RecordSummaryLoader,            // the card on the overview
    summaryLabel?: AdminSectionLabel,
};
```

- The routes of the tabs and views come from `buildAdminRoutes`, or from `buildRecordTabRoutes` for your own record route. A tab forwards to its first visible view, and `?view=<key>` as well as each alias redirect to the view's route.
- The route of a view carries its key under `AdminRouteMetaKey.RECORD_VIEW`. `useRecordViewRoute` and `useRecordViewCrumb` read it.
- `useRecordTabs(section, entityId)` returns the tab bar items, and `<ARecordSummaries :section :entity-id>` renders the summary cards of the overview. `<ARealmCounts :realm-id>` is the realm overview's count row.

## API

| Group | Exports |
|-------|---------|
| Sections | `adminSections`, `AdminSectionName`, `defineAdminSection`, `pickAdminSections`, `omitAdminSections`, `findAdminSection`, `normalizeAdminBase`, `buildAdminSectionURL`, `buildAdminSectionURLs`; types `AdminSection`, `AdminSectionLabel`, `AdminSectionURLs` |
| Context | `provideAdminContext`, `injectAdminContext`, `AdminContext`; types `IAdminContext`, `AdminContextOptions`, `AdminContextConfig`, `AdminBreadcrumbRoot` |
| Routes | `buildAdminRoutes`, `buildRecordTabRoutes`, `AdminRouteMetaKey` (`requireLoggedIn`, `requireLoggedOut`, `requirePermissions`, `ignoreAuthorizationCode`, `recordView`), `AdminRouteName`; types `AdminRoutesOptions`, `RecordTabRoutesOptions`, `AdminSectionPage`, `AdminSectionPages`, `AdminSectionRoutesContext` |
| Navigation | `buildAdminNavigation`; types `AdminNavigationOptions`, `AdminNavigationItemMeta` |
| Page building blocks | the values of [Page building blocks](#page-building-blocks); types `SectionBreadcrumbOptions`, `BreadcrumbChild`, `EntityBreadcrumbContext`, `EntityBreadcrumbAncestor`, `RecordNamed`, `RecordHeading`, `ToastShowOptions`, `EntityStatsOptions`, `EntityStats`, `EntityStatsLoadFn`, `EntityStatsLoadQuery`, `EntityStatsResponseLike`, `EntityStatsWindow`, `EntityStatsWindowEntry`, `StatsWindowCoverage`, `EventStatsOptions`, `EventStats`, `EventStatsWindow`, `EventStatsWindowEntry` |
| Record views | `ARecordViewNav`, `ARecordSummaries`, `ARealmCounts`, `useVisibleViews`, `useRecordTabs`, `useRecordViewRoute`, `useRecordViewCrumb`, `RECORD_VIEW_TABS`; types `RecordView`, `RecordTab`, `RecordViewTab`, `VisibleViews` |

The page components are not exported: they are reached through `section.pages`.

## Notes

- **No styles.** The package ships no CSS. The stylesheet of [`@authup/client-web-components-theme`](../client-web-components-theme) scans it for class names.
- **Heading classes.** `title` and `no-border` on the page headings are styled by [`@authup/client-web-theme`](../client-web-theme) alone. A host that does not import it styles them itself, or the headings render as plain text. The description below (`a-sub-title`) comes with `@authup/client-web-components-theme`.
- **No icon data.** A host that bundles its icons (`NuxtIconBundle` or its own registration) has to scan this package's `dist/` too, or icons render as empty slots without a build error.
- **Toasts and dialogs.** Render one `<VCToaster>` and one `<VCAlertDialogProvider>` in your shell. The components here raise toasts and confirmations through `@vuecs/overlays`.
- **Client sign-in test.** The clients section's authorization view runs a sign-in against your app. `buildAdminRoutes` registers its callback route, `<base>/clients/test/callback`, named `AdminRouteName.CLIENT_TEST_CALLBACK`. It carries `ignoreAuthorizationCode` in its `meta`: a route guard that redeems a `?code=` as a login must skip it. The middleware of `@authup/client-web-nuxt` does. A host that builds its own routes and registers none sees the test disabled, with a hint.
- **An unmounted section is not an error for links.** A record link, a breadcrumb ancestor or a summary that points at a section you did not mount renders as plain text.
- **Realm scope.** Collections follow the realm the kit's store manages (`realmManagementId`). A host without a realm switcher shows the session's own realm.

## License

Made with 💚

Published under [Apache 2.0](./LICENSE).
