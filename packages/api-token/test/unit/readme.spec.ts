/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { run } from '../fixtures/readme-example.ts';

it('runs the example of the README, which holds it verbatim', async () => {
    const read = (path: string) => readFile(new URL(path, import.meta.url), 'utf8');

    expect(await run()).toBe('refused');
    expect(await read('../../README.md')).toContain(await read('../fixtures/readme-example.ts'));
});
