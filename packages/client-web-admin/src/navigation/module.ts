/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { NavigationItem } from '@vuecs/navigation';
import { AdminRouteMetaKey } from '../route/constants.ts';
import { buildAdminSectionURL } from '../sections/url.ts';
import type { AdminNavigationItemMeta, AdminNavigationOptions } from './types.ts';

/**
 * One link per section, in the order given. Home entries and separators are
 * the host's. An entry with `meta.i18n` is named by that lookup, which the
 * host resolves; its `name` is the section's own until then.
 */
export function buildAdminNavigation(options: AdminNavigationOptions) : NavigationItem<AdminNavigationItemMeta>[] {
    return options.sections.map((section) : NavigationItem<AdminNavigationItemMeta> => ({
        name: typeof section.label === 'string' ? section.label : section.name,
        type: 'link',
        url: buildAdminSectionURL(options.base ?? '', section),
        icon: section.icon,
        meta: {
            [AdminRouteMetaKey.REQUIRED_LOGGED_IN]: true,
            [AdminRouteMetaKey.REQUIRED_PERMISSIONS]: [...section.permissions],
            ...(typeof section.label === 'string' ? {} : { i18n: { ...section.label } }),
        },
    }));
}
