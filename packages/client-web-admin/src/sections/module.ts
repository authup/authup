/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AdminSection } from './types.ts';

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
