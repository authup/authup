/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EntityType } from '@authup/core-kit';
import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { buildFilterSearchCondition, composeFilters } from '../../src/composables/filter-condition.ts';
import { writeRouteQuery } from '../../src/composables/route-query.ts';

async function createTestRouter(guard?: () => Promise<void>) {
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [{ path: '/', component: { template: '<div />' } }],
    });

    if (guard) {
        router.beforeEach(guard);
    }

    await router.push('/');

    return router;
}

function flushMicrotasks() {
    return new Promise((resolve) => {
        setTimeout(resolve, 0);
    });
}

describe('src/composables/route-query.ts', () => {
    it('should merge writes made in one tick into one navigation', async () => {
        const router = await createTestRouter();

        writeRouteQuery(router, { q: 'john' });
        writeRouteQuery(router, { sort: '-createdAt' });
        await flushMicrotasks();

        expect(router.currentRoute.value.query).toEqual({ q: 'john', sort: '-createdAt' });
    });

    it('should keep a key written while an earlier navigation is still pending', async () => {
        const gate = Promise.withResolvers<void>();
        const release = () => gate.resolve();
        let hold = false;
        const router = await createTestRouter(() => (hold ? gate.promise : Promise.resolve()));

        hold = true;
        writeRouteQuery(router, { sort: 'name' });
        await flushMicrotasks();

        // the first navigation waits in its guard; the route still has no `sort`
        expect(router.currentRoute.value.query).toEqual({});

        hold = false;
        writeRouteQuery(router, { path: 'sales' });
        await flushMicrotasks();
        release();
        await flushMicrotasks();

        expect(router.currentRoute.value.query).toEqual({ sort: 'name', path: 'sales' });
    });

    it('should not carry a pending write into another page', async () => {
        const gate = Promise.withResolvers<void>();
        let hold = false;
        const router = createRouter({
            history: createMemoryHistory(),
            routes: [
                { path: '/a', component: { template: '<div />' } },
                { path: '/b', component: { template: '<div />' } },
            ],
        });

        router.beforeEach(() => (hold ? gate.promise : undefined));
        await router.push('/a');

        hold = true;
        writeRouteQuery(router, { sort: 'name' });
        await flushMicrotasks();

        hold = false;
        await router.push('/b');
        writeRouteQuery(router, { q: 'john' });
        await flushMicrotasks();
        gate.resolve();
        await flushMicrotasks();

        expect(router.currentRoute.value.path).toEqual('/b');
        expect(router.currentRoute.value.query).toEqual({ q: 'john' });
    });

    it('should remove a key written empty', async () => {
        const router = await createTestRouter();

        writeRouteQuery(router, { q: 'john', in: 'name' });
        await flushMicrotasks();
        writeRouteQuery(router, { q: '', in: null });
        await flushMicrotasks();

        expect(router.currentRoute.value.query).toEqual({});
    });
});

describe('src/composables/filter-condition.ts', () => {
    it('should search one field the page offers', () => {
        const condition = buildFilterSearchCondition({
            type: EntityType.USER,
            text: 'john',
            field: 'displayName',
            fields: ['name', 'displayName'],
        });

        expect(JSON.stringify(condition)).toContain('displayName');
        expect(JSON.stringify(condition)).not.toContain('"name"');
    });

    it('should fall back to the default search for a field the page does not offer', () => {
        const condition = buildFilterSearchCondition({
            type: EntityType.USER,
            text: 'john',
            field: 'password',
            fields: ['name', 'displayName'],
        });

        expect(JSON.stringify(condition)).not.toContain('password');
        expect(JSON.stringify(condition)).toContain('name');
    });

    it('should add no condition without a search term', () => {
        expect(buildFilterSearchCondition({
            type: EntityType.USER,
            text: '',
            field: 'name',
            fields: ['name'],
        })).toBeUndefined();
    });

    it('should leave the page filters untouched when the rail adds nothing', () => {
        const base = { realmId: ['abc', null] };

        expect(composeFilters(base, [undefined])).toBe(base);
    });
});
