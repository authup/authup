/*
 * Copyright (c) 2021-2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { NavigationItem } from '@vuecs/navigation';
import { AdminRouteMetaKey } from '../../../route/constants.ts';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import type { IAdmin } from '../../../admin/types.ts';
import type { NavigationItemMeta } from './types.ts';

export const LayoutTopNavigation : NavigationItem<NavigationItemMeta>[] = [
    {
        name: 'General',
        icon: 'fa6-solid:house',
        meta: { i18n: { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.GENERAL } },
    },
];

/** The sidebar: home, then one link per mounted section. */
export function buildLayoutSideNavigation(admin: IAdmin) : NavigationItem<NavigationItemMeta>[] {
    return [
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
                [AdminRouteMetaKey.REQUIRED_LOGGED_IN]: true,
                i18n: { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.RESOURCES },
            },
        },
        ...admin.navigation,
    ];
}
