/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { RECORD_VIEW_TABS } from '../record/constants.ts';
import type { AdminSection } from './types.ts';

/** A view key or alias is the path segment of a route. */
const VIEW_KEY_REGEX = /^[a-z0-9-]+$/;

export function defineAdminSection(input: AdminSection) : AdminSection {
    if (!input.name) {
        throw new Error('An admin section requires a name.');
    }

    if (!input.path) {
        throw new Error(`The admin section ${input.name} requires a path.`);
    }

    if (input.path.includes('/')) {
        throw new Error(`The path of the admin section ${input.name} must not contain a slash.`);
    }

    // the overview fills the record frame: without one it would get no route
    if (input.pages?.overview && !input.pages.record) {
        throw new Error(`The admin section ${input.name} has an overview page but no record page.`);
    }

    const tabs = new Set<string>(RECORD_VIEW_TABS);
    const keys = new Set<string>();

    for (const view of input.views ?? []) {
        for (const key of [view.key, ...(view.aliases ?? [])]) {
            if (!VIEW_KEY_REGEX.test(key)) {
                throw new Error(`The view key "${key}" of the admin section ${input.name} must only contain a-z, 0-9 and dashes.`);
            }

            // the tab route would shadow the redirect `:id/<key>`
            if (tabs.has(key)) {
                throw new Error(`The view key "${key}" of the admin section ${input.name} is the name of a tab.`);
            }

            if (keys.has(key)) {
                throw new Error(`The admin section ${input.name} uses the view key "${key}" more than once.`);
            }

            keys.add(key);
        }
    }

    return input;
}

export function pickAdminSections(sections: AdminSection[], names: string[]) : AdminSection[] {
    return sections.filter((section) => names.includes(section.name));
}

export function omitAdminSections(sections: AdminSection[], names: string[]) : AdminSection[] {
    return sections.filter((section) => !names.includes(section.name));
}

export function findAdminSection(sections: AdminSection[], name: string) : AdminSection | undefined {
    return sections.find((section) => section.name === name);
}
