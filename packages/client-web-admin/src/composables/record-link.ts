/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { usePermissionCheck } from '@authup/client-web-kit';
import { provideRecordLinkResolver } from '@authup/client-web-components';
import { EntityType } from '@authup/core-kit';
import type { Ref } from 'vue';
import type { RouteLocationResolved, Router } from 'vue-router';
import { useRouter } from 'vue-router';
import { injectAdmin } from '../admin/inject.ts';
import type { IAdmin } from '../admin/types.ts';
import { AdminRouteMetaKey } from '../route/index.ts';
import { AdminSectionName } from '../sections/name.ts';

/** The section whose record page shows a record of the type. */
const RECORD_SECTIONS : Partial<Record<`${EntityType}`, AdminSectionName>> = {
    [EntityType.CLIENT]: AdminSectionName.CLIENTS,
    [EntityType.EVENT]: AdminSectionName.EVENTS,
    [EntityType.IDENTITY_PROVIDER]: AdminSectionName.IDENTITY_PROVIDERS,
    [EntityType.KEY]: AdminSectionName.KEYS,
    [EntityType.PATH]: AdminSectionName.PATHS,
    [EntityType.PERMISSION]: AdminSectionName.PERMISSIONS,
    [EntityType.POLICY]: AdminSectionName.POLICIES,
    [EntityType.REALM]: AdminSectionName.REALMS,
    [EntityType.ROLE]: AdminSectionName.ROLES,
    [EntityType.SCOPE]: AdminSectionName.SCOPES,
    [EntityType.SESSION]: AdminSectionName.SESSIONS,
    [EntityType.TRUST_ANCHOR]: AdminSectionName.TRUST_ANCHORS,
    [EntityType.USER]: AdminSectionName.USERS,
};

// shaped like a real id, since a host may restrict the param to one
const PROBE_ID = '00000000-0000-7000-8000-000000000000';

/** The route of a section's record page, undefined when the host mounts none. */
function resolveRecordRoute(admin: IAdmin, router: Router, section: string) : RouteLocationResolved | undefined {
    const url = admin.buildRecordURL(section, PROBE_ID);
    const route = url ? router.resolve(url) : undefined;

    // a host's catch-all matches any url, only a record route has the id as a param
    return route && Object.values(route.params).includes(PROBE_ID) ? route : undefined;
}

/**
 * Builds the record urls of a section, undefined when the host mounts no
 * record page for it. Says nothing about permissions, see `useRecordLink`.
 * Resolves through `inject()`: call it synchronously in `setup()`.
 */
export function useRecordURL(section: string) : ((id: string) => string) | undefined {
    const admin = injectAdmin();

    return resolveRecordRoute(admin, useRouter(), section) ?
        (id) => admin.buildRecordURL(section, id)! :
        undefined;
}

/**
 * The detail url of a record in one of the given sections, or undefined
 * when the section is not mounted or the router guard would turn the viewer
 * away (its route requires a permission the viewer lacks). Reads the route's
 * own permission rule, so a link and its destination cannot disagree.
 * Resolves through `inject()`: call it synchronously in `setup()`.
 */
export function useRecordLink(sections: string[]) : (section: string, id: string | null | undefined) => string | undefined {
    const admin = injectAdmin();
    const router = useRouter();

    const checks = new Map<string, Ref<boolean>[]>();

    for (const section of sections) {
        const route = resolveRecordRoute(admin, router, section);

        if (route) {
            checks.set(section, route.matched
                .map((match) => match.meta?.[AdminRouteMetaKey.REQUIRED_PERMISSIONS] as string[] | undefined)
                .filter((permissions): permissions is string[] => !!permissions && permissions.length > 0)
                .map((permissions) => usePermissionCheck({ name: permissions })));
        }
    }

    return (section, id) => {
        const allowed = checks.get(section);
        const denied = !allowed || allowed.some((check) => !check.value);

        if (!id || denied) {
            return undefined;
        }

        return admin.buildRecordURL(section, id);
    };
}

/**
 * Links the record views of the components package to the admin record
 * pages, under the same route permission rule as `useRecordLink`. Call it
 * synchronously in the root component's `setup()`.
 */
export function provideRecordLinks() : void {
    const link = useRecordLink([...new Set(Object.values(RECORD_SECTIONS))]);

    provideRecordLinkResolver((type, id) => {
        const section = RECORD_SECTIONS[type];

        return section ? link(section, id) : undefined;
    });
}
