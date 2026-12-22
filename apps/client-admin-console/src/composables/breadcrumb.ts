/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { useTranslation } from '@authup/client-web-kit';
import type { Path } from '@authup/core-kit';
import { PATH_SEPARATOR, splitPath } from '@authup/core-kit';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import type { AdminSectionName } from '@authup/client-web-admin';
import { adminSections, buildAdminSectionURLs, findAdminSection } from '@authup/client-web-admin';
import type { BreadcrumbItem, NavigationItem } from '@vuecs/navigation';
import type { ComputedRef } from 'vue';
import { computed } from 'vue';
import { useRoute } from 'vue-router';

const HOME_URL = '/';
const HOME_ICON = 'fa6-solid:house';
const ADD_ICON = 'fa6-solid:plus';

/**
 * A leaf crumb shown only on its own route. Only the entry whose `url` matches
 * the current path is appended, so a page may declare several and let the
 * router decide.
 */
export type BreadcrumbChild = {
    url: string,
    label: string,
    icon?: string
};

export type SectionBreadcrumbOptions = {
    /**
     * Append the section's `add` route as a leaf crumb while it is open.
     * Set on the ten sections that carry a `pages/<section>/index/add.vue`.
     */
    add?: boolean,
    /** Further leaf crumbs, each shown only on its own route. */
    children?: BreadcrumbChild[]
};

/**
 * A trailing slash is a distinct `route.path` but the same page.
 */
function normalizePath(value: string) : string {
    return value.length > 1 && value.endsWith('/') ?
        value.slice(0, -1) :
        value;
}

/**
 * The `Home > Section [> Leaf]` trail shared by every collection page.
 *
 * Home is always the root crumb: the sections are top level, so without it a
 * collection page would carry a single crumb, which is no trail at all. It is
 * the same route the sidebar's first entry points at.
 *
 * Route, icon and label of the section crumb come from the section descriptor
 * (`adminSections`), so a page cannot spell them differently than the sidebar.
 *
 * Detail pages do NOT use this: their trail names resolved entities
 * (`Clients > acme-app > Roles`), which has to be built from the loaded record
 * rather than from url segments so it cannot go stale. They call this for the
 * `Home > Section` head and extend it with {@see buildEntityBreadcrumb}.
 *
 * MUST be called synchronously during `setup()` (before any `await` in an
 * `async setup`): the label lookups and `useRoute()` resolve through `inject()`,
 * which no longer sees the component once the setup context is lost.
 */
export function useSectionBreadcrumb(
    section: `${AdminSectionName}`,
    options: SectionBreadcrumbOptions = {},
) : ComputedRef<BreadcrumbItem[]> {
    const descriptor = findAdminSection(adminSections, section)!;
    const urls = buildAdminSectionURLs('', descriptor);
    const route = useRoute();

    const homeLabel = useTranslation({
        namespace: TranslatorTranslationNamespace.APP,
        key: TranslatorTranslationAppKey.HOME,
    });
    const sectionLabel = useTranslation(descriptor.label);
    const addLabel = useTranslation({
        namespace: TranslatorTranslationNamespace.ACTION,
        key: TranslatorTranslationActionKey.ADD,
    });

    return computed<BreadcrumbItem[]>(() => {
        const items : BreadcrumbItem[] = [
            {
                label: homeLabel.value,
                to: HOME_URL,
                icon: HOME_ICON,
            },
            {
                label: sectionLabel.value,
                to: urls.overviewUrl,
                icon: descriptor.icon,
            },
        ];

        const children : BreadcrumbChild[] = [
            ...(options.add ? [{
                url: urls.addUrl,
                label: addLabel.value,
                icon: ADD_ICON,
            }] : []),
            ...(options.children ?? []),
        ];

        const path = normalizePath(route.path);
        const child = children.find((entry) => normalizePath(entry.url) === path);

        if (child) {
            items.push({ label: child.label, icon: child.icon });
        }

        return items;
    });
}

/** A crumb between the section and the record, one folder of its path. */
export type EntityBreadcrumbAncestor = {
    label: string,
    url: string
};

export type EntityBreadcrumbContext = {
    /** The `Home > Section` head, from {@see useSectionBreadcrumb}. */
    base: BreadcrumbItem[],
    /**
     * The folder trail of a record filed under a path, from
     * {@see buildPathAncestors}. A record without a folder passes none.
     */
    ancestors?: EntityBreadcrumbAncestor[],
    /** The record: its display label and its own route. */
    entity: {
        label: string,
        url: string
    },
    /** The current path (`route.path`), which selects the tab crumb. */
    path?: string,
    /**
     * The detail page's tab rail. Only the tab matching `path` is appended, and
     * only when it is a real sibling tab: the back arrow (no label) and the tab
     * that IS the record route are skipped, since neither adds a level.
     */
    tabs?: NavigationItem[],
    /**
     * The record view the route opens inside the tab. When set, the tab crumb
     * links to the tab and the view becomes the last crumb.
     */
    view?: {
        label: string,
        url: string
    }
};

/**
 * Extend a section trail into the `Home > Section > <record> [> Tab]` trail a
 * detail page shows. A plain function, not a composable: the record is only
 * known after its fetch has been awaited, at which point `inject()` no longer
 * resolves, so the page passes the already-resolved values in.
 *
 * `VCBreadcrumb` marks the last crumb as the current page and keeps it a real
 * link (W3C APG), so every crumb may carry its route.
 */
export function buildEntityBreadcrumb(ctx: EntityBreadcrumbContext) : BreadcrumbItem[] {
    const items : BreadcrumbItem[] = [
        ...ctx.base,
        ...(ctx.ancestors ?? []).map((ancestor) => ({
            label: ancestor.label,
            to: ancestor.url,
        })),
        {
            label: ctx.entity.label,
            to: ctx.entity.url,
        },
    ];

    if (!ctx.path || !ctx.tabs) {
        return items;
    }

    const path = normalizePath(ctx.path);
    const entityURL = normalizePath(ctx.entity.url);

    const tab = ctx.tabs.find((entry) => {
        if (!entry.name || !entry.url) {
            return false;
        }

        const url = normalizePath(entry.url);

        return url !== entityURL &&
            (url === path || path.startsWith(`${url}/`));
    });

    if (!tab) {
        return items;
    }

    if (ctx.view) {
        items.push({
            label: tab.name,
            icon: tab.icon,
            to: tab.url,
        });
        items.push({ label: ctx.view.label });
    } else {
        items.push({ label: tab.name, icon: tab.icon });
    }

    return items;
}

/**
 * The folder trail of a record filed under a path, as the ancestor crumbs
 * {@see buildEntityBreadcrumb} places between the section and the record.
 *
 * Only the leaf is a folder the record names, so it is the only segment
 * whose own record route is known; every segment above it links to the
 * folder collection scoped to that prefix instead.
 *
 * Takes the two columns it reads rather than the whole record, so a caller
 * may hand over a `Path` relation or just its projection.
 */
export function buildPathAncestors(
    path?: Pick<Path, 'id' | 'path'> | null,
) : EntityBreadcrumbAncestor[] {
    if (!path) {
        return [];
    }

    const segments = splitPath(path.path);

    return segments.map((segment, index) => ({
        label: segment,
        url: index === segments.length - 1 ?
            `/paths/${path.id}` :
            `/paths?path=${encodeURIComponent(segments.slice(0, index + 1).join(PATH_SEPARATOR))}`,
    }));
}
