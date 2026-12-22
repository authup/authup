/*
 * Copyright (c) 2021-2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { NavigationItem } from '@vuecs/navigation';
import type { AdminSection } from '@authup/client-web-admin';
import { adminSections, buildAdminSectionURLs } from '@authup/client-web-admin';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import type { NavigationItemMeta } from './types.ts';

export enum LayoutKey {
    REQUIRED_LOGGED_IN = 'requireLoggedIn',
    REQUIRED_LOGGED_OUT = 'requireLoggedOut',

    REQUIRED_PERMISSIONS = 'requirePermissions',
}

/**
 * Build a sidebar link for one entity section. Route, icon, label and
 * permissions come from the section, so the sidebar and the page breadcrumbs
 * can never disagree about them.
 */
function defineSectionNavigationItem(section: AdminSection) : NavigationItem<NavigationItemMeta> {
    return {
        name: section.fallbackLabel,
        type: 'link',
        url: buildAdminSectionURLs('', section).overviewUrl,
        icon: section.icon,
        meta: {
            [LayoutKey.REQUIRED_LOGGED_IN]: true,
            [LayoutKey.REQUIRED_PERMISSIONS]: section.permissions,
            i18n: section.label,
        },
    };
}

export const LayoutTopNavigation : NavigationItem<NavigationItemMeta>[] = [
    {
        name: 'General',
        icon: 'fa6-solid:house',
        meta: { i18n: { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.GENERAL } },
    },
];

export const LayoutSideDefaultNavigation : NavigationItem<NavigationItemMeta>[] = [
    {
        name: 'Home',
        type: 'link',
        url: '/',
        icon: 'fa6-solid:house',
        meta: { i18n: { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.HOME } },
    },
    {
        name: 'Resources',
        type: 'separator',
        meta: {
            [LayoutKey.REQUIRED_LOGGED_IN]: true,
            i18n: { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.RESOURCES },
        },
    },
    ...adminSections.map((section) => defineSectionNavigationItem(section)),
];
