/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { RECORD_TABS } from '../record/constants.ts';
import type { AdminSection } from './types.ts';

/** The key of a tab or view is the path segment of a route. */
const KEY_REGEX = /^[a-z0-9-]+$/;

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

    // `overview` names the record route itself
    const tabs = new Set<string>(['overview', ...RECORD_TABS.map((tab) => tab.key)]);

    for (const { key } of input.tabs ?? []) {
        if (!KEY_REGEX.test(key)) {
            throw new Error(`The tab key "${key}" of the admin section ${input.name} must only contain a-z, 0-9 and dashes.`);
        }

        if (tabs.has(key)) {
            throw new Error(`The admin section ${input.name} uses the tab key "${key}", which is taken.`);
        }

        tabs.add(key);
    }

    const keys = new Set<string>();

    for (const view of input.views ?? []) {
        if (view.tab === 'overview' || !tabs.has(view.tab)) {
            throw new Error(`The view "${view.key}" of the admin section ${input.name} names the unknown tab "${view.tab}".`);
        }

        for (const key of [view.key, ...(view.aliases ?? [])]) {
            if (!KEY_REGEX.test(key)) {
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

export function pickAdminSections(sections: readonly AdminSection[], names: string[]) : AdminSection[] {
    return sections.filter((section) => names.includes(section.name));
}

export function omitAdminSections(sections: readonly AdminSection[], names: string[]) : AdminSection[] {
    return sections.filter((section) => !names.includes(section.name));
}

export function findAdminSection(sections: readonly AdminSection[], name: string) : AdminSection | undefined {
    return sections.find((section) => section.name === name);
}
