/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Store } from '@authup/client-web-kit';
import { describe, expect, it } from 'vitest';
import type { RouteLocationNormalized } from 'vue-router';
import { canOpenAdminRoute } from '../../src/index.ts';

function createStore(held: string[]) {
    return {
        userId: 'u1',
        permissionEvaluator: {
            async preEvaluateOneOf({ name }: { name: string[] }) {
                const isMissing = name.every((el) => !held.includes(el));

                if (isMissing) {
                    throw new Error('denied');
                }
            },
        },
    } as unknown as Store;
}

function createRoute(...lists: string[][]) {
    return { matched: lists.map((requirePermissions) => ({ meta: { requirePermissions } })) } as unknown as RouteLocationNormalized;
}

describe('canOpenAdminRoute', () => {
    it('opens a route without a requirement', async () => {
        expect(await canOpenAdminRoute(createRoute([]), createStore([]))).toBe(true);
    });

    it('requires one permission of every matched list', async () => {
        const route = createRoute(['user_read', 'user_update'], ['user_create']);

        expect(await canOpenAdminRoute(route, createStore(['user_update', 'user_create']))).toBe(true);
        expect(await canOpenAdminRoute(route, createStore(['user_read', 'user_update']))).toBe(false);
        expect(await canOpenAdminRoute(route, createStore(['user_create']))).toBe(false);
    });
});
