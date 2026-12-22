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
import type { BreadcrumbItem } from '@vuecs/navigation';
import type { ComputedRef } from 'vue';
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { injectAdminContext } from '../context/index.ts';
import { AdminSectionName } from '../sections/name.ts';
import { buildAdminSectionURLs } from '../sections/url.ts';
import type {
    AdminBreadcrumbChild,
    EntityBreadcrumbAncestor,
    EntityBreadcrumbContext,
    SectionBreadcrumbOptions,
} from './types.ts';

const HOME_ICON = 'fa6-solid:house';
const ADD_ICON = 'fa6-solid:plus';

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
 * A root crumb always comes first: the sections are top level, so without it a
 * collection page would carry a single crumb, which is no trail at all. It is
 * the host's `breadcrumbRoot` when given, else Home at the admin base.
 *
 * Route, icon and label of the section crumb come from the mounted section of
 * the admin context, so a page cannot spell them differently than the sidebar.
 *
 * Detail pages do NOT use this: their trail names resolved entities
 * (`Clients > acme-app > Roles`), which has to be built from the loaded record
 * rather than from url segments so it cannot go stale. They call this for the
 * `Home > Section` head and extend it with {@see buildEntityBreadcrumb}.
 *
 * MUST be called synchronously during `setup()` (before any `await` in an
 * `async setup`): the context, the label lookups and `useRoute()` resolve through `inject()`,
 * which no longer sees the component once the setup context is lost.
 */
export function useSectionBreadcrumb(
    section: string,
    options: SectionBreadcrumbOptions = {},
) : ComputedRef<BreadcrumbItem[]> {
    const context = injectAdminContext();
    const urls = context.buildSectionURLs(section);
    const descriptor = context.findSection(section)!;
    const root = context.breadcrumbRoot;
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
            root ? {
                label: root.label,
                to: root.url,
                icon: root.icon,
            } : {
                label: homeLabel.value,
                to: context.base || '/',
                icon: HOME_ICON,
            },
            {
                label: sectionLabel.value,
                to: urls.overviewUrl,
                icon: descriptor.icon,
            },
        ];

        const children : AdminBreadcrumbChild[] = [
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
            ...(ancestor.url ? { to: ancestor.url } : {}),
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
 * Builds the folder trail of a record filed under a path, as the ancestor
 * crumbs {@see buildEntityBreadcrumb} places between the section and the record.
 *
 * Only the leaf is a folder the record names, so it is the only segment
 * whose own record route is known; every segment above it links to the
 * folder collection scoped to that prefix instead. Without a mounted paths
 * section the crumbs keep their labels and link nowhere.
 *
 * The builder takes the two columns it reads rather than the whole record, so
 * a caller may hand over a `Path` relation or just its projection. Call the
 * composable synchronously in `setup()`; the builder itself injects nothing.
 */
export function usePathAncestors() : (path?: Pick<Path, 'id' | 'path'> | null) => EntityBreadcrumbAncestor[] {
    const context = injectAdminContext();
    const section = context.findSection(AdminSectionName.PATHS);
    const collectionURL = section ? buildAdminSectionURLs(context.base, section).overviewUrl : undefined;

    return (path) => {
        if (!path) {
            return [];
        }

        const segments = splitPath(path.path);

        return segments.map((segment, index) => {
            let url : string | undefined;

            if (index === segments.length - 1) {
                url = context.buildRecordURL(AdminSectionName.PATHS, path.id);
            } else if (collectionURL) {
                url = `${collectionURL}?path=${encodeURIComponent(segments.slice(0, index + 1).join(PATH_SEPARATOR))}`;
            }

            return { label: segment, url };
        });
    };
}
