/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { Application } from 'orkos';
import { describe, expect, it } from 'vitest';
import { teardownApplications } from '../../src/console/index.ts';

async function setupApplication(teardown: () => Promise<void>) {
    const application = new Application({
        modules: [{
            name: 'http',
            async setup() {
                // nothing to open
            },
            teardown,
        }],
    });

    await application.setup();

    return application;
}

describe('teardownApplications', () => {
    it('should wait for every application before it reports a failed one', async () => {
        const closed : string[] = [];

        const failing = await setupApplication(async () => {
            throw new Error('the listener did not close');
        });
        const slow = await setupApplication(async () => {
            await new Promise((resolve) => {
                setTimeout(resolve, 20);
            });
            closed.push('slow');
        });

        await expect(teardownApplications([failing, slow])).rejects.toThrow();
        expect(closed).toEqual(['slow']);
    });

    it('should resolve when every application closes', async () => {
        const application = await setupApplication(async () => {});

        await expect(teardownApplications([application])).resolves.toBeUndefined();
    });
});
