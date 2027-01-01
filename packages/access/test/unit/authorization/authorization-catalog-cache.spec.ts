/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { z } from 'zod';
import type { AuthorizationCatalog, AuthorizationGrant, IdentityPolicyData } from '../../../src/index.ts';
import {
    AUTHORIZATION_CATALOG_CACHE_MAX_AGE,
    AuthorizationCatalogCache,
    AuthorizationCatalogStaleError,
    PolicyDefaultEvaluators,
    PolicyDefaultValidators,
    buildAuthorizationDefinitions,
    buildAuthorizationGrants,
    createAuthorizationEvaluatorFactory,
    isAuthorizationCatalogStaleError,
    reachesRecord,
} from '../../../src/index.ts';

const identity : IdentityPolicyData = {
    id: '245e3c5d-5747-4fbd-8554-c33d34780c58',
    type: 'user',
    realmId: 'c641912c-21e5-4cb4-84b6-169e2b2bb023',
    realmName: 'master',
    clientId: null,
};

function buildCatalog(names: string[]) : AuthorizationCatalog {
    return {
        policies: { binding: { type: 'permissionBinding' } },
        permissions: names.map((name) => ({
            name,
            realmId: null,
            clientId: null,
            decisionStrategy: null,
            policies: ['binding'],
        })),
    };
}

function buildGrant(name: string) : AuthorizationGrant {
    return {
        name,
        realm_id: null,
        client_id: null,
        realm_scope: 'any',
        policies: [],
    };
}

describe('core/authorization/catalog-cache', () => {
    it('reads the catalog once and shares it between concurrent callers', async () => {
        const pending = Promise.withResolvers<AuthorizationCatalog>();
        let reads = 0;
        const cache = new AuthorizationCatalogCache({
            read: () => {
                reads++;

                return pending.promise;
            },
        });

        const all = Promise.all([cache.get(), cache.get(), cache.get()]);

        pending.resolve(buildCatalog(['post_read']));

        const [a, b, c] = await all;

        expect(reads).toBe(1);
        expect(a).toBe(b);
        expect(b).toBe(c);
        expect(await cache.get()).toBe(a);
        expect(reads).toBe(1);
    });

    it('does not keep a failed read', async () => {
        let reads = 0;
        const cache = new AuthorizationCatalogCache({
            read: async () => {
                reads++;

                if (reads === 1) {
                    throw new Error('unreachable');
                }

                return buildCatalog(['post_read']);
            },
        });

        await expect(cache.get()).rejects.toThrow('unreachable');
        await expect(cache.get()).resolves.toEqual(buildCatalog(['post_read']));
        expect(reads).toBe(2);
    });

    it('builds an evaluator over the cached catalog', async () => {
        let reads = 0;
        const cache = new AuthorizationCatalogCache({
            read: async () => {
                reads++;

                return buildCatalog(['post_read']);
            },
        });

        const first = await cache.createEvaluator({ identity, grants: [buildGrant('post_read')] });
        const second = await cache.createEvaluator({ identity, grants: [buildGrant('post_read')] });

        expect(await reachesRecord(first, { name: 'post_read', realm: false })).toBe(true);
        expect(await reachesRecord(second, { name: 'post_read', realm: false })).toBe(true);
        expect(reads).toBe(1);
    });

    it('refetches once when the catalog is stale', async () => {
        const catalogs = [buildCatalog(['post_read']), buildCatalog(['post_read', 'post_update'])];
        let reads = 0;
        const cache = new AuthorizationCatalogCache({ read: async () => catalogs[Math.min(reads++, 1)] });

        await cache.get();

        const evaluator = await cache.createEvaluator({ identity, grants: [buildGrant('post_update')] });

        expect(await reachesRecord(evaluator, { name: 'post_update', realm: false })).toBe(true);
        expect(reads).toBe(2);
        expect(await cache.get()).toBe(catalogs[1]);
    });

    it('shares one refetch between concurrent stale callers', async () => {
        const catalogs = [buildCatalog(['post_read']), buildCatalog(['post_read', 'post_update'])];
        let reads = 0;
        const cache = new AuthorizationCatalogCache({ read: async () => catalogs[Math.min(reads++, 1)] });

        await cache.get();

        await Promise.all([
            cache.createEvaluator({ identity, grants: [buildGrant('post_update')] }),
            cache.createEvaluator({ identity, grants: [buildGrant('post_update')] }),
        ]);

        expect(reads).toBe(2);
    });

    it('drops a grant the refetched catalog still lacks, refetching once over many requests', async () => {
        let reads = 0;
        const cache = new AuthorizationCatalogCache({
            read: async () => {
                reads++;

                return buildCatalog(['post_read']);
            },
        });

        const grants = [buildGrant('post_read'), buildGrant('post_delete')];

        for (let i = 0; i < 5; i++) {
            const evaluator = await cache.createEvaluator({ identity, grants });

            expect(await reachesRecord(evaluator, { name: 'post_read', realm: false })).toBe(true);
            expect(await reachesRecord(evaluator, { name: 'post_delete', realm: false })).toBe(false);
        }

        const stored = await cache.withCatalog((catalog, options) => buildAuthorizationGrants({ catalog, grants }, options));

        expect(stored.map((grant) => grant.permission.name)).toEqual(['post_read']);
        expect(reads).toBe(2);
    });

    it('shares one refetch when concurrent callers name a removed permission', async () => {
        let reads = 0;
        const cache = new AuthorizationCatalogCache({
            read: async () => {
                reads++;

                return buildCatalog(['post_read']);
            },
        });

        await cache.get();

        const evaluators = await Promise.all(Array.from({ length: 5 }, () => cache.createEvaluator({
            identity,
            grants: [buildGrant('post_read'), buildGrant('post_delete')],
        })));

        for (const evaluator of evaluators) {
            expect(await reachesRecord(evaluator, { name: 'post_read', realm: false })).toBe(true);
        }

        expect(reads).toBe(2);
    });

    it('withholds a policy the refetched catalog does not declare', async () => {
        let reads = 0;
        const cache = new AuthorizationCatalogCache({
            read: async () => {
                reads++;

                return buildCatalog(['post_read']);
            },
        });

        const evaluator = await cache.createEvaluator({
            identity,
            grants: [{ ...buildGrant('post_read'), policies: ['removed'] }],
        });

        expect(await reachesRecord(evaluator, { name: 'post_read', realm: false })).toBe(false);
        expect(reads).toBe(2);
    });

    it('still refetches for a definition created after a read that dropped a removed one', async () => {
        const catalogs = [
            buildCatalog(['post_read']),
            buildCatalog(['post_read']),
            buildCatalog(['post_read', 'post_create']),
        ];
        let reads = 0;
        const cache = new AuthorizationCatalogCache({
            maxAge: Infinity,
            read: async () => catalogs[Math.min(reads++, catalogs.length - 1)],
        });

        const removed = await cache.createEvaluator({
            identity,
            grants: [buildGrant('post_read'), buildGrant('post_delete')],
        });

        expect(await reachesRecord(removed, { name: 'post_read', realm: false })).toBe(true);
        expect(reads).toBe(2);

        const created = await cache.createEvaluator({
            identity,
            grants: [buildGrant('post_read'), buildGrant('post_create')],
        });

        expect(await reachesRecord(created, { name: 'post_create', realm: false })).toBe(true);
        expect(reads).toBe(3);
    });

    it('refetches once more after maxAge replaces the fresh read', async () => {
        vi.useFakeTimers();

        try {
            let reads = 0;
            const cache = new AuthorizationCatalogCache({
                maxAge: 1_000,
                read: async () => {
                    reads++;

                    return buildCatalog(['post_read']);
                },
            });

            const grants = [buildGrant('post_delete')];

            await cache.createEvaluator({ identity, grants });
            await cache.createEvaluator({ identity, grants });

            expect(reads).toBe(2);

            vi.advanceTimersByTime(1_000);
            await cache.createEvaluator({ identity, grants });

            expect(reads).toBe(4);
        } finally {
            vi.useRealTimers();
        }
    });

    it('drops the cached catalog on invalidate', async () => {
        let reads = 0;
        const cache = new AuthorizationCatalogCache({
            read: async () => {
                reads++;

                return buildCatalog(['post_read']);
            },
        });

        await cache.get();
        cache.invalidate();
        await cache.get();

        expect(reads).toBe(2);
    });

    describe('maxAge', () => {
        afterEach(() => {
            vi.useRealTimers();
        });

        it('reads again after maxAge, sharing that read', async () => {
            vi.useFakeTimers();

            let reads = 0;
            const cache = new AuthorizationCatalogCache({
                maxAge: 1_000,
                read: async () => {
                    reads++;

                    return buildCatalog(['post_read']);
                },
            });

            await cache.get();
            vi.advanceTimersByTime(999);
            await cache.get();

            expect(reads).toBe(1);

            vi.advanceTimersByTime(1);
            await Promise.all([cache.get(), cache.get()]);

            expect(reads).toBe(2);
        });

        it('defaults to a bounded maxAge', async () => {
            vi.useFakeTimers();

            let reads = 0;
            const cache = new AuthorizationCatalogCache({
                read: async () => {
                    reads++;

                    return buildCatalog(['post_read']);
                },
            });

            await cache.get();
            vi.advanceTimersByTime(AUTHORIZATION_CATALOG_CACHE_MAX_AGE - 1);
            await cache.get();

            expect(reads).toBe(1);

            vi.advanceTimersByTime(1);
            await cache.get();

            expect(reads).toBe(2);
        });

        it('keeps the catalog with an infinite maxAge', async () => {
            vi.useFakeTimers();

            let reads = 0;
            const cache = new AuthorizationCatalogCache({
                maxAge: Infinity,
                read: async () => {
                    reads++;

                    return buildCatalog(['post_read']);
                },
            });

            await cache.get();
            vi.advanceTimersByTime(AUTHORIZATION_CATALOG_CACHE_MAX_AGE * 100);
            await cache.get();

            expect(reads).toBe(1);
        });

        it('never expires a pending read, and stamps its age on resolve', async () => {
            vi.useFakeTimers();

            let reads = 0;
            const pending = Promise.withResolvers<AuthorizationCatalog>();
            const cache = new AuthorizationCatalogCache({
                maxAge: 1_000,
                read: () => {
                    reads++;

                    return reads === 1 ? pending.promise : Promise.resolve(buildCatalog(['post_read']));
                },
            });

            const first = cache.get();

            vi.advanceTimersByTime(5_000);

            expect(cache.get()).toBe(first);

            pending.resolve(buildCatalog(['post_read']));
            await first;

            vi.advanceTimersByTime(999);
            await cache.get();

            expect(reads).toBe(1);

            vi.advanceTimersByTime(1);
            await cache.get();

            expect(reads).toBe(2);
        });

        it('shares an in-flight read with maxAge 0', async () => {
            let reads = 0;
            const cache = new AuthorizationCatalogCache({
                maxAge: 0,
                read: async () => {
                    reads++;

                    return buildCatalog(['post_read']);
                },
            });

            await Promise.all([cache.get(), cache.get()]);

            expect(reads).toBe(1);

            await cache.get();

            expect(reads).toBe(2);
        });

        it.each([-1, NaN, '1000'])('refuses maxAge %s', (maxAge) => {
            expect(() => new AuthorizationCatalogCache({
                maxAge: maxAge as number,
                read: async () => buildCatalog([]),
            })).toThrow(TypeError);
        });
    });

    it('withCatalog retries once on a stale catalog', async () => {
        let reads = 0;
        const cache = new AuthorizationCatalogCache({
            read: async () => {
                reads++;

                return buildCatalog(['post_read']);
            },
        });
        let calls = 0;

        const result = await cache.withCatalog(async () => {
            calls++;

            if (calls === 1) {
                throw new AuthorizationCatalogStaleError('stale');
            }

            return 'ok';
        });

        expect(result).toBe('ok');
        expect(reads).toBe(2);
        await expect(cache.withCatalog(async () => {
            throw new AuthorizationCatalogStaleError('stale');
        })).rejects.toSatisfy(isAuthorizationCatalogStaleError);
    });

    it('hands the callback one catalog value, whatever the cache reads meanwhile', async () => {
        let current = buildCatalog(['post_update']);
        const cache = new AuthorizationCatalogCache({ read: async () => current });

        await cache.withCatalog(async (catalog, options) => {
            current = buildCatalog(['post_read']);
            cache.invalidate();

            const definitions = await buildAuthorizationDefinitions(catalog, options);
            const grants = await buildAuthorizationGrants({ catalog, grants: [buildGrant('post_update')] }, options);

            expect(grants).toHaveLength(1);

            const factory = await createAuthorizationEvaluatorFactory({ definitions }, options);
            const evaluator = await factory.create({ ...identity, grants });

            expect(await reachesRecord(evaluator, { name: 'post_update', realm: false })).toBe(true);
        });
    });

    it('hands the callback the cache\'s validators', async () => {
        const validators = { ...PolicyDefaultValidators };
        const cache = new AuthorizationCatalogCache({
            read: async () => buildCatalog(['post_read']),
            evaluator: { validators },
        });

        await cache.withCatalog(async (_catalog, options) => {
            expect(options.validators).toBe(validators);
            expect(options.catalogAbsent).toBeInstanceOf(Set);
        });
    });

    it('projects the definition trees of a read once for every evaluator over it', async () => {
        let projections = 0;
        const validator = new Container<{ value: number }>();

        validator.mount('value', createValidator(z.number().refine(() => {
            projections++;

            return true;
        })));

        const cache = new AuthorizationCatalogCache({
            read: async () => ({
                policies: { binding: { type: 'permissionBinding' }, counted: { type: 'counted', value: 1 } },
                permissions: [
                    {
                        name: 'post_read',
                        realmId: null,
                        clientId: null,
                        decisionStrategy: null,
                        policies: ['binding', 'counted'],
                    },
                ],
            }),
            evaluator: {
                validators: { ...PolicyDefaultValidators, counted: validator },
                evaluators: { ...PolicyDefaultEvaluators, counted: { evaluate: async () => ({ success: true }) } },
            },
        });

        const first = await cache.createEvaluator({ identity, grants: [buildGrant('post_read')] });

        expect(await reachesRecord(first, { name: 'post_read', realm: false })).toBe(true);
        expect(projections).toBe(1);

        const second = await cache.createEvaluator({ identity, grants: [] });

        expect(await reachesRecord(second, { name: 'post_read', realm: false })).toBe(false);
        expect(projections).toBe(1);

        cache.invalidate();

        await cache.createEvaluator({ identity, grants: [buildGrant('post_read')] });

        expect(projections).toBe(2);
    });
});
