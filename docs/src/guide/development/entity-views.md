# Embedding Entity Views

`@authup/client-web-components` ships the collection views of the admin console
as Vue components: a sortable table, a filter panel and pagination per entity
(`AUsersView`, `AClientsView`, `ARolesView`, `AEventsView`, ...).
The admin console renders its own pages with them, so an embedded view behaves
exactly like the console's.

Embed a view where an entity list belongs inside your own screen, for example
the members of a project or the events of one robot. For plain administration
(create, edit, delete), link to the admin console instead of rebuilding it.

## Install

The views build on `@authup/client-web-kit`, so its `install()` (HTTP client,
store, translator) must already run in the app.

```bash
npm install @authup/client-web-components @authup/client-web-components-theme @vuecs/filters
```

Add the translated labels of the filter components to the `defaults` you pass
to `@vuecs/core`, inside the app's scope, and install the table (its theme
and defaults) and the overlays (the delete prompt):

```typescript
import { buildFilterDefaults } from '@authup/client-web-components';
import { runInAppScope } from '@authup/client-web-kit';
import vuecs from '@vuecs/core';
import installOverlays from '@vuecs/overlays';
import installTable from '@vuecs/table';

app.use(vuecs, {
    // ...
    defaults: {
        ...runInAppScope(app, () => buildFilterDefaults()),
    },
});
app.use(installOverlays);
app.use(installTable);
```

Mount `<VCAlertDialogProvider />` (from `@vuecs/overlays`) once in your
layout, or pass `read-only` to every view: the delete action asks for
confirmation through it.

Import the stylesheet after your main theme:

```css
@import "@authup/client-web-theme";
```

## Where a view keeps its state

Filters, sort order and folder live in one store per app.

- **Nothing provided:** each view keeps its state in memory, and your URL stays
  yours. This is the default for an embedded view.
- **The route query:** provide a route store, and a filtered view survives a
  reload and can be shared as a link. The admin console does this.

```typescript
import { provideEntityCollectionViewStore } from '@authup/client-web-components';
import { createRouteFilterStore } from '@vuecs/filters/router';

provideEntityCollectionViewStore(createRouteFilterStore(router), app);
```

Never write the same route query from a second place: one writer spreading
`route.query` drops the keys of the other.

## Props

Every entity view accepts:

| Prop | Purpose |
|---|---|
| `filter` | A condition the view always applies (rapiq `ICondition`), e.g. the events of one robot. The user's filters narrow it further. |
| `recordTo` | `(row) => string`, the details link of a row. Without it a row has no details button. |
| `readOnly` | Hides every write (delete), whatever the user may do. |
| `placement` | Where the filter panel goes: `right` (default), `left`, `drawer` or `none`. |

`AEventsView` also takes `realmScoped` (default `false`): narrow the list to
the managed realm and global events, as the admin console's events page does.

The `header` slot renders above the page, and the view emits `deleted` with
the removed entity.

```vue
<script lang="ts">
import { AEventsView } from '@authup/client-web-components';
import { eq } from '@rapiq/core';
import { computed, defineComponent } from 'vue';

export default defineComponent({
    components: { AEventsView },
    props: { robotId: { type: String, required: true } },
    setup(props) {
        return { filter: computed(() => eq('actorId', props.robotId)) };
    },
});
</script>
<template>
    <AEventsView
        :filter="filter"
        placement="drawer"
    />
</template>
```

## Table or grid

Every view can also draw its page as a grid of cards. The switch above the
list chooses; the choice is kept in the view's store as `presentation`
(`?presentation=grid` with the route store), next to the filters, so it
survives a reload and a shared link. Switching keeps the current page.
`AEntityCollectionPresentationSwitch` places the switch elsewhere inside the
view, e.g. in its `header` slot, in place of the view's own. A view whose
`body` slot you fill offers no switch.

## Drawing the page yourself

A view draws its page as a table by default. Its `body` slot replaces the
table and receives the rows of the current page (`data`), `busy`, the row
actions (`deleted`, `updated`, `reload`) and the `view`. Filters, sorting,
pagination and loading stay with the view.

```vue
<AUsersView>
    <template #body="{ data }">
        <ul>
            <li
                v-for="user in data"
                :key="user.id"
            >
                {{ user.name }}
            </li>
        </ul>
    </template>
</AUsersView>
```

To keep the table but choose your own columns, render `AEntityTable` in the
slot. Its `cell-<key>` slots draw single cells, with the `row` and the same
row actions. `AEntityGrid` works the same way, with one `item` slot per card
(`AEntityCard` gives it the standard layout). Both are generic components,
typed by the rows of their columns, so render them from a `<script setup>`
component: an Options-API `components: {}` does not accept a generic
component.

```vue
<AUsersView>
    <template #body="page">
        <AEntityTable
            :view="page.view"
            :page="page"
            :columns="[{ key: 'name', label: 'Name' }]"
        >
            <template #cell-name="{ row }">
                <strong>{{ row.name }}</strong>
            </template>
        </AEntityTable>
    </template>
</AUsersView>
```

## Summary card

`ARecordSummary` shows the total of one of a record's lists, with its newest
event or first entries, as on the overview page of the admin console.

| Prop | Purpose |
|---|---|
| `label` | The card title, already translated. |
| `entityId` | The id of the record. |
| `load` | A `RecordSummaryLoader`: `summarizeUserSessions`, `summarizeUserAuthenticators`, the result of `buildActivitySummary(entityType)`, or your own. |
| `to` | Optional link to the full list. |

```vue
<script lang="ts">
import { ARecordSummary, summarizeUserSessions } from '@authup/client-web-components';
import { defineComponent } from 'vue';

export default defineComponent({
    components: { ARecordSummary },
    props: { userId: { type: String, required: true } },
    setup() {
        return { summarizeUserSessions };
    },
});
</script>
<template>
    <ARecordSummary
        label="Sessions"
        :entity-id="userId"
        :load="summarizeUserSessions"
        :to="`/users/${userId}/sessions`"
    />
</template>
```

The card checks no permission itself: render it only for a user who may read
the list.

## Permissions

A view asks the API with the signed-in user's token, so it lists only what
that user may read. Actions follow the user's permissions: a button the user
may not use is disabled, and `readOnly` hides the writes altogether.
