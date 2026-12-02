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
import { useRouter } from 'vue-router';
import { LayoutKey, LayoutSection } from '../config/layout/index.ts';

/** The section whose record page shows a record of the type. */
const RECORD_SECTIONS : Partial<Record<`${EntityType}`, LayoutSection>> = {
    [EntityType.CLIENT]: LayoutSection.CLIENTS,
    [EntityType.EVENT]: LayoutSection.EVENTS,
    [EntityType.IDENTITY_PROVIDER]: LayoutSection.IDENTITY_PROVIDERS,
    [EntityType.KEY]: LayoutSection.KEYS,
    [EntityType.PATH]: LayoutSection.PATHS,
    [EntityType.PERMISSION]: LayoutSection.PERMISSIONS,
    [EntityType.POLICY]: LayoutSection.POLICIES,
    [EntityType.REALM]: LayoutSection.REALMS,
    [EntityType.ROLE]: LayoutSection.ROLES,
    [EntityType.SCOPE]: LayoutSection.SCOPES,
    [EntityType.SESSION]: LayoutSection.SESSIONS,
    [EntityType.TRUST_ANCHOR]: LayoutSection.TRUST_ANCHORS,
    [EntityType.USER]: LayoutSection.USERS,
};

/**
 * The detail url of a record in one of the given sections, or undefined
 * when the router guard would turn the viewer away (its route requires a
 * permission the viewer lacks). Reads the route's own permission rule, so a
 * link and its destination cannot disagree. Resolves permissions through
 * `inject()`: call it synchronously in `setup()`.
 */
export function useRecordLink(sections: LayoutSection[]) : (section: LayoutSection, id: string | null | undefined) => string | undefined {
    const router = useRouter();

    const checks = new Map<LayoutSection, Ref<boolean>[]>(sections.map((section) => [
        section,
        router.resolve(`/${section}/record`).matched
            .map((match) => match.meta?.[LayoutKey.REQUIRED_PERMISSIONS] as string[] | undefined)
            .filter((permissions): permissions is string[] => !!permissions && permissions.length > 0)
            .map((permissions) => usePermissionCheck({ name: permissions })),
    ]));

    return (section, id) => {
        const allowed = checks.get(section);
        const denied = !allowed || allowed.some((check) => !check.value);

        if (!id || denied) {
            return undefined;
        }

        return `/${section}/${id}`;
    };
}

/**
 * Links the record views of the components package to the console's record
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
