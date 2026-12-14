/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describeThemeManifest } from '@authup/server-console-kit';
import { defineCommand } from 'citty';

export function defineCLIThemeCommand() {
    return defineCommand({
        meta: {
            name: 'theme',
            description: 'Work with the theme of the consoles.',
        },
        subCommands: {
            schema: defineCommand({
                meta: {
                    name: 'schema',
                    description: 'Print the JSON Schema of a theme manifest (theme.json).',
                },
                run() {
                    // The docs workflow redirects this stream into
                    // docs/src/public/schema/theme.json, so the document has
                    // to be the only thing on stdout.
                    // eslint-disable-next-line no-console
                    console.log(JSON.stringify(describeThemeManifest(), null, 4));
                },
            }),
        },
    });
}
