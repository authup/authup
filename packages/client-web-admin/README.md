# @authup/client-web-admin

**The building blocks of the Authup admin console, for apps that mount its pages into their own shell.**

You decide which sections of the admin area your app shows and under which path. The package supplies the section registry, the urls, the breadcrumbs and the record tabs for them, so your app does not keep its own copy.

[Installation](#installation) · [Quick start](#quick-start) · [Sections](#sections) · [Host context](#host-context) · [Pages](#pages) · [Record views](#record-views) · [API](#api) · [Notes](#notes)

> [!NOTE]
> The package is being filled in stages. It holds the registry, the host context, the composables every admin page shares and the record view components today. The pages themselves (`/users`, `/roles`, ...) and a route builder still live in Authup's own console, [`apps/client-admin-console`](../../apps/client-admin-console), and move here next. Until then a host writes its own page components on top of what is listed below, as that console does.

## Why @authup/client-web-admin?

An app that embeds Authup's user, role or client management needs more than the list and form components of [`@authup/client-web-components`](../client-web-components): it needs to know which sections exist, who may see them, where each record lives and which tabs a record has. Without a shared source, every host copies that from Authup's console and falls behind with each release.

| Concern | Without it | With it |
|---------|------------|---------|
| Which sections exist | A hand-written list of routes, icons and labels | `adminSections`, selected with `pickAdminSections` / `omitAdminSections` |
| Who sees a navigation entry | Permission names copied per entry | `section.permissions`, the list Authup's console uses |
| Mounting under a prefix | `/users/...` literals to rewrite | One `base` on the context; every url is derived from it |
| Breadcrumbs | A descriptor per page | `useSectionBreadcrumb(section)`, with your own root crumb |
| Links between records | A resolver per host | `provideRecordLinks()`; a section you did not mount yields no link |
| Record tabs | A tab bar and a view list per entity | `section.views`, rendered by `ARecordTabPage` and `ARecordViewPage` |

## Installation

```shell
npm install @authup/client-web-admin @authup/client-web-components @authup/client-web-kit @authup/client-web-components-theme
```

- ESM only, Vue 3. Every module renders on a server (no `window` or `document` at setup).
- Peer dependencies: `vue`, `vue-router`, `pinia`, `@ilingo/vue` and the vuecs packages `@vuecs/core`, `@vuecs/button`, `@vuecs/elements`, `@vuecs/forms`, `@vuecs/link`, `@vuecs/navigation`, `@vuecs/overlays`.
- Install [`@authup/client-web-kit`](../client-web-kit) (`install()`) and vuecs in your app first. The package reads the kit's store, HTTP client and translator.

## Quick start

Provide the context once, where you create the app:

```ts
import {
    adminSections,
    pickAdminSections,
    provideAdminContext,
} from '@authup/client-web-admin';

provideAdminContext(app, {
    base: '/admin',
    sections: pickAdminSections(adminSections, ['users', 'roles', 'permissions']),
    config: { apiUrl: 'https://auth.example.com' },
    breadcrumbRoot: { label: 'Admin', url: '/admin', icon: 'fa6-solid:gear' },
});
```

Call `provideRecordLinks()` in the `setup()` of your root component, so the kit's record views link to the sections you mounted:

```ts
import { provideRecordLinks } from '@authup/client-web-admin';
import { defineComponent } from 'vue';

export default defineComponent({
    setup() {
        provideRecordLinks();
    },
});
```

A page then reads its urls and breadcrumb from the context:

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

With the context above, `urls` is `{ overviewUrl: '/admin/roles', addUrl: '/admin/roles/add' }`, and the breadcrumb starts with your `Admin` crumb, followed by `Roles` and, on the add route, `Add`.

## Sections

A section is one area of the admin console: a path, an icon, a translated label, the permissions of its navigation entry and the views of its record page.

```ts
type AdminSection = {
    name: string,                 // 'users'
    path: string,                 // one url segment: 'users'
    icon: string,                 // 'fa6-solid:user'
    label: AdminSectionLabel,     // a lookup in the @authup/i18n catalogs
    fallbackLabel: string,        // shown until the label resolves
    permissions: string[],        // any of these shows the navigation entry
    views?: AdminRecordView[],    // the tabs of the record page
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
- `defineAdminSection` throws for an empty `name`, an empty `path` and a `path` containing `/`.
- A section of your own is an `AdminSection` like any other. Its `label` has to resolve in a catalog your app registered.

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

## Pages

These composables are what a collection or record page of the console is built from. All of them read the context, the router or the translator through `inject()`, so call them synchronously in `setup()`, before the first `await`.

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
| `useEntityStats(options)`, `useEventStats(options)` | The counts behind `AEntityActivity` and the dashboard, with the `24h` / `7d` / `30d` / `90d` windows |
| `AEntityActivity`, `AStatsWindowSwitch` | The count cards above a collection and their window switch |

## Record views

A record page has an overview and up to three tabs: `access`, `security` and `activity`. Each tab shows the views the section lists for it, and a view is hidden from a session that lacks its `permissions`.

```ts
type AdminRecordView = {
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

Mount the two page components below your record route. `ARecordTabPage` renders the view navigation of one tab and forwards to its first visible view; `ARecordViewPage` renders one view.

```ts
import {
    ADMIN_RECORD_VIEW_TABS,
    ARecordTabPage,
    ARecordViewPage,
    AdminRouteMetaKey,
    adminSections,
    findAdminSection,
} from '@authup/client-web-admin';
import type { RouteRecordRaw } from 'vue-router';

function recordTabRoutes(section: string) : RouteRecordRaw[] {
    const views = findAdminSection(adminSections, section)?.views ?? [];

    return ADMIN_RECORD_VIEW_TABS
        .filter((tab) => views.some((view) => view.tab === tab))
        .map((tab) : RouteRecordRaw => ({
            path: tab,
            component: ARecordTabPage,
            props: { section, tab },
            children: views
                .filter((view) => view.tab === tab)
                .map((view) : RouteRecordRaw => ({
                    path: view.key,
                    component: ARecordViewPage,
                    props: { section, view: view.key },
                    meta: { [AdminRouteMetaKey.RECORD_VIEW]: view.key },
                })),
        }));
}
```

- Both components take the record as an `entity` prop (`{ id }`); pass it from your record page's `<RouterView>`.
- The route of a view carries its key under `AdminRouteMetaKey.RECORD_VIEW`. `useRecordViewRoute` and `useRecordViewCrumb` read it.
- `useRecordTabs(section, entityId)` returns the tab bar items, and `<ARecordSummaries :section :entity-id>` renders the summary cards of the overview. `<ARealmCounts :realm-id>` is the realm overview's count row.
- Authup's console also redirects `?view=<key>` and each alias to the view's route; see `recordTabRoutes` in [its router](../../apps/client-admin-console/src/router.ts).

## API

| Group | Exports |
|-------|---------|
| Sections | `adminSections`, `AdminSectionName`, `defineAdminSection`, `pickAdminSections`, `omitAdminSections`, `findAdminSection`, `normalizeAdminBase`, `buildAdminSectionURL`, `buildAdminSectionURLs`; types `AdminSection`, `AdminSectionLabel`, `AdminSectionURLs` |
| Context | `provideAdminContext`, `injectAdminContext`; types `IAdminContext`, `AdminContextOptions`, `AdminContextConfig`, `AdminBreadcrumbRoot` |
| Routes | `AdminRouteMetaKey` (`requireLoggedIn`, `requireLoggedOut`, `requirePermissions`, `recordView`), `AdminRouteName` |
| Pages | the composables and components of [Pages](#pages) |
| Record views | `ARecordTabPage`, `ARecordViewPage`, `ARecordViewNav`, `ARecordSummaries`, `ARealmCounts`, `useVisibleViews`, `useRecordTabs`, `useRecordViewRoute`, `useRecordViewCrumb`, `ADMIN_RECORD_VIEW_TABS`; types `AdminRecordView`, `AdminRecordTab`, `AdminRecordViewTab`, `AdminVisibleViews` |
| Client sign-in test | `readClientTestAttempt`, `saveClientTestResult`, consumed by the console's callback page; they stay public only while that page lives outside the package |

## Notes

- **No styles.** The package ships no CSS. The stylesheet of [`@authup/client-web-components-theme`](../client-web-components-theme) scans it for class names.
- **No icon data.** A host that bundles its icons (`NuxtIconBundle` or its own registration) has to scan this package's `dist/` too, or icons render as empty slots without a build error.
- **Toasts and dialogs.** Render one `<VCToaster>` and one `<VCAlertDialogProvider>` in your shell. The components here raise toasts and confirmations through `@vuecs/overlays`.
- **Suspense.** The record pages of the console use `async setup()`. Wrap the router view that renders them in `<Suspense>`.
- **Client sign-in test.** The clients section's authorization view runs a sign-in against your app. It needs a route in your router named `AdminRouteName.CLIENT_TEST_CALLBACK`, and a route guard that treats `?code=` as a login must skip that route. Without the route, opening the view fails with a vue-router error. Drop the `authorization` view from the clients section if you do not want it.
- **An unmounted section is not an error for links.** A record link, a breadcrumb ancestor or a summary that points at a section you did not mount renders as plain text.
- **Realm scope.** Collections follow the realm the kit's store manages (`realmManagementId`). A host without a realm switcher shows the session's own realm.

## License

Made with 💚

Published under [Apache 2.0](./LICENSE).
