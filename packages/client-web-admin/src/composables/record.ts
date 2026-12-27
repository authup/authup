/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { inject } from 'vue';
import type { RouteLocationNormalizedLoaded, Router } from 'vue-router';
import { matchedRouteKey, useRoute } from 'vue-router';
import type { RecordHeading, RecordNamed } from './types.ts';

/**
 * How a record names itself on its detail page.
 *
 * The heading leads with the display name where there is one, and the line
 * under it answers "what is this record", the same question the collection
 * pages answer one level up with their section descriptions.
 *
 * It is a ladder, because no single field is present on every entity, and
 * every rung must carry something the heading is not already showing:
 *
 *   1. the record's own `description` (client, role, scope, permission,
 *      policy and realm carry the column; the other six do not)
 *   2. else the `name`, the identifier an operator types into a config file,
 *      which the heading is no longer showing because a display name took it
 *   3. else the `id`, which is what an API call or a support ticket needs
 *
 * The entity type deliberately does NOT appear. It was the original rung 3,
 * and it is what the breadcrumb and the sidebar already state twice over, so
 * a record with neither a description nor a display name (the provisioned
 * `master` realm, for one) got a line that told the reader nothing.
 *
 * A description is free text and can run long, so `.a-sub-title` clamps it. The
 * heading block sits above the tab rail, and an unclamped paragraph would push
 * the rail down the page.
 *
 * `localizeName` fills an empty display name from the `@authup/i18n` catalogs
 * (a built-in permission, policy or scope, or an event name), so the raw name moves to rung 2;
 * it answers the raw name for any other record, which keeps the ladder above
 * unchanged for those.
 */
export function buildRecordHeading(
    entity: RecordNamed,
    localizeName?: (entity: RecordNamed) => string,
) : RecordHeading {
    const name = entity.name || '';
    const displayName = (entity.displayName || '').trim() ||
        (localizeName && name ? localizeName(entity) : '');
    const description = (entity.description || '').trim();

    const label = displayName.length > 0 ?
        displayName :
        name;

    if (description.length > 0) {
        return { label, subTitle: description };
    }

    if (label !== name && name.length > 0) {
        return { label, subTitle: name };
    }

    return { label, subTitle: entity.id || '' };
}

/**
 * Gives a record opened by its name the URL of its id. A detail page accepts
 * either, but its tabs, breadcrumb and links are built from the id, so a URL
 * that keeps the name matches none of them. The view and the query are kept.
 */
export async function replaceRecordKeyWithId(
    router: Router,
    route: RouteLocationNormalizedLoaded,
    id: string | undefined,
) : Promise<void> {
    const key = route.params.id;
    const segments = route.path.split('/');
    // where the record route has `:id`, with or without a param pattern, whatever the admin base in front of it
    const index = route.matched.at(-1)?.path.split('/')
        .findIndex((segment) => segment === ':id' || segment.startsWith(':id(')) ?? -1;

    if (!id || typeof key !== 'string' || key === id || segments[index] !== encodeURIComponent(key)) {
        return;
    }

    segments[index] = id;

    await router.replace({
        path: segments.join('/'),
        query: route.query,
        hash: route.hash,
    });
}

/**
 * Whether the visitor is still on the record page that asks. A read answers
 * whenever it wants, and a host may keep this page mounted while the next one
 * loads, so a page checks this before it navigates on the answer. The key in
 * the URL alone does not tell: two sections may hold a record of one name.
 *
 * Resolves through `inject()`: call it synchronously in `setup()`.
 */
export function useIsCurrentRecord() : () => boolean {
    const route = useRoute();
    const page = inject(matchedRouteKey)?.value;
    const { id } = route.params;

    return () => route.params.id === id && (!page || route.matched.includes(page));
}
