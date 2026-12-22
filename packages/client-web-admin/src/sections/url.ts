/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AdminSection, AdminSectionURLs } from './types.ts';

/** `''` for the root, else one leading and no trailing slash: `/admin`. */
export function normalizeAdminBase(base: string = '') : string {
    const segments = base.split('/').filter(Boolean);

    return segments.length > 0 ? `/${segments.join('/')}` : '';
}

/** `base` is expected in the form {@see normalizeAdminBase} returns. */
export function buildAdminSectionURL(base: string, section: AdminSection, ...segments: string[]) : string {
    return `${base}/${[section.path, ...segments].join('/')}`;
}

/**
 * The `add` route is derived here because two consumers address it: the
 * breadcrumb's `Add` leaf and `<AContentAction>`, which renders NOTHING on a
 * route matching neither of its urls.
 */
export function buildAdminSectionURLs(base: string, section: AdminSection) : AdminSectionURLs {
    return {
        overviewUrl: buildAdminSectionURL(base, section),
        addUrl: buildAdminSectionURL(base, section, 'add'),
    };
}
