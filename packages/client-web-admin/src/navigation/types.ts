/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AdminRouteMetaKey } from '../route/constants.ts';
import type { AdminLabelLookup, AdminSection } from '../sections/types.ts';

export type AdminNavigationOptions = {
    sections: readonly AdminSection[],
    /** Path the admin pages are mounted under, the root by default. */
    base?: string,
};

/** What a navigation filters an entry by, and its label lookup. */
export type AdminNavigationItemMeta = {
    [AdminRouteMetaKey.REQUIRED_LOGGED_IN]: boolean,
    [AdminRouteMetaKey.REQUIRED_PERMISSIONS]: string[],
    /** Absent for a section labelled with plain text. */
    i18n?: AdminLabelLookup,
};
