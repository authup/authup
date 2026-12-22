/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RecordView } from '../record/types.ts';

/**
 * Identifies the catalog entry whose value replaces a label at render time.
 */
export type NavigationItemTranslation = {
    namespace: string,
    key: string,
    count?: number,
};

export type AdminSection = {
    name: string,
    /** Relative to the admin base, without a slash at either end: `users`. */
    path: string,
    icon: string,
    label: NavigationItemTranslation,
    /** Shown until the `label` lookup resolves. */
    fallbackLabel: string,
    /** The navigation entry is shown when any of them is held; none means any signed-in session. */
    permissions: string[],
    /** The views of the section's record page; without any the page has no tabs. */
    views?: RecordView[],
};

/** The routes a section owns, for the consumers that address both. */
export type AdminSectionURLs = {
    overviewUrl: string,
    addUrl: string,
};
