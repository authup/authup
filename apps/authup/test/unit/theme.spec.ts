/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { runCommand } from 'citty';
import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { createCLIEntryPointCommand } from '../../src/module.ts';

describe('theme command', () => {
    it('should print the JSON Schema of a theme manifest and nothing else', async () => {
        const log = vi.spyOn(console, 'log').mockImplementation(() => {});

        try {
            await runCommand(await createCLIEntryPointCommand(), { rawArgs: ['theme', 'schema'] });

            expect(log).toHaveBeenCalledTimes(1);

            const document = JSON.parse(log.mock.calls[0][0] as string);

            expect(document.title).toEqual('Authup theme manifest');
            expect(document.properties.tokens).toBeDefined();
            expect(document.properties.$schema).toEqual({ type: 'string' });
            expect(document.additionalProperties).toBe(false);
        } finally {
            log.mockRestore();
        }
    });
});
