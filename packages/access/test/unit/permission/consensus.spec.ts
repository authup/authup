/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import type { DecisionStrategy } from '@authup/kit';
import {
    PermissionEvaluator,
    PermissionMemoryProvider,
    createAuthorizationSnapshotEvaluator,
} from '../../../src/index.ts';

const BINDING = { type: 'permissionBinding' };

describe('several names under consensus', () => {
    const evaluators = async () => [
        new PermissionEvaluator({ provider: new PermissionMemoryProvider([{ permission: { name: 'a' } }, { permission: { name: 'b' } }]) }),
        await createAuthorizationSnapshotEvaluator({
            identity: { type: 'user', id: '0198f0a0-0000-7000-8000-000000000001' },
            snapshot: {
                definitions: [
                    { permission: { name: 'a' }, policies: [BINDING] },
                    { permission: { name: 'b' }, policies: [BINDING] },
                    { permission: { name: 'not_held' }, policies: [BINDING] },
                ],
                grants: [{ permission: { name: 'a' } }, { permission: { name: 'b' } }],
            },
        }),
    ];

    it.each([
        ['a name nobody defines counts against', ['a', 'unknown'], false],
        ['first or last', ['unknown', 'a'], false],
        ['as a defined one that is not held', ['a', 'not_held'], false],
        ['and is outvoted like any other', ['a', 'b', 'unknown'], true],
    ])('%s: %j', async (_name, name, expected) => {
        const options = { decisionStrategy: 'consensus' as DecisionStrategy };

        for (const evaluator of await evaluators()) {
            for (const method of ['evaluate', 'preEvaluate'] as const) {
                const passes = await evaluator[method]({ name, options }).then(() => true, () => false);

                expect(passes, method).toBe(expected);
            }
        }
    });
});
