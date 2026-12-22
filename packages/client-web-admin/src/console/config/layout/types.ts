/* * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AdminLabelLookup } from '../../../sections/index.ts';
import type { AdminRouteMetaKey } from '../../../route/constants.ts';

export type NavigationItemMeta = {
    [AdminRouteMetaKey.REQUIRED_LOGGED_IN]?: boolean,
    [AdminRouteMetaKey.REQUIRED_LOGGED_OUT]?: boolean,
    [AdminRouteMetaKey.REQUIRED_PERMISSIONS]?: string | string[],
    i18n?: AdminLabelLookup,
};

/**
 * Resolves a nav item's `i18n` descriptor to its localized label.
 * Supplied by the sidebar component (which has the Vue injection
 * context the imperative translator needs).
 */
export type NavigationTranslate = (input: AdminLabelLookup) => Promise<string>;
