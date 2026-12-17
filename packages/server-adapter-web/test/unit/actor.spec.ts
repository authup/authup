/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AuthorizationCatalog, INarrowablePermissionEvaluator } from '@authup/access';
import {
    AuthorizationCatalogCache,
    PolicyDefaultEvaluators,
    PolicyDefaultValidators,
    isPermissionError,
} from '@authup/access';
import { isUpstreamError, isUpstreamTimeoutError } from '@authup/errors';
import { createValidator } from '@validup/zod';
import { Client, MemoryTransport } from 'hapic';
import { Container } from 'validup';
import { z } from 'zod';
import type { OAuth2TokenPermission } from '@authup/specs';
import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { buildActor } from '../../src/index.ts';

class WeekdayPolicyValidator extends Container<{ weekday: number }> {
    override initialize() {
        super.initialize();

        this.mount('weekday', createValidator(z.number().int().min(0).max(6)));
    }
}

const weekdayOptions = {
    validators: { ...PolicyDefaultValidators, weekday: new WeekdayPolicyValidator() },
    evaluators: {
        ...PolicyDefaultEvaluators,
        weekday: {
            async evaluate(value: { weekday: number }) {
                return { success: value.weekday === 3 };
            },
        },
    },
};

function buildWeekdayCatalog(weekday: number) : AuthorizationCatalog {
    return {
        policies: { binding: { type: 'permissionBinding' }, day: { type: 'weekday', weekday } },
        permissions: [{
            name: 'post_read',
            realmId: null,
            clientId: null,
            decisionStrategy: null,
            policies: ['binding'],
        }],
    };
}

const identity = {
    type: 'user',
    id: '245e3c5d-5747-4fbd-8554-c33d34780c58',
    realmId: null,
    realmName: null,
};

function buildCatalog(names: string[]) : AuthorizationCatalog {
    return {
        policies: { binding: { type: 'permissionBinding' }, junction: { type: 'realmMatch' } },
        permissions: names.map((name) => ({
            name,
            realmId: null,
            clientId: null,
            decisionStrategy: null,
            policies: ['binding'],
        })),
    };
}

function grant(name: string, extra: Partial<OAuth2TokenPermission> = {}) : OAuth2TokenPermission {
    return { name, ...extra };
}

function build(grants: OAuth2TokenPermission[], withCatalog = true) {
    let reads = 0;
    const catalog = new AuthorizationCatalogCache({
        read: async () => {
            reads++;

            return buildCatalog(['post_read', 'post_write']);
        },
    });

    return {
        actor: buildActor({
            identity,
            catalogCache: withCatalog ? catalog : undefined,
            grants,
        }),
        reads: () => reads,
    };
}

describe('buildActor', () => {
    it('builds independent actors', async () => {
        const first = build([grant('post_read', { realm_scope: 'any' })]);
        const second = build([]);

        await expect(first.actor.permissionEvaluator.evaluate({ name: 'post_read' })).resolves.toBeUndefined();
        await expect(second.actor.permissionEvaluator.evaluate({ name: 'post_read' })).rejects.toSatisfy(isPermissionError);
        expect(first.reads()).toBe(1);
        expect(second.reads()).toBe(1);
    });

    it('reads the catalog only on first evaluation', async () => {
        const { actor, reads } = build([grant('post_read', { realm_scope: 'any' })]);

        expect(reads()).toBe(0);
        expect(reads()).toBe(0);
        await actor.permissionEvaluator.evaluate({ name: 'post_read' });
        expect(reads()).toBe(1);
    });

    it('passes a held grant and rejects one not held', async () => {
        const { actor } = build([grant('post_read', { realm_scope: 'any' })]);

        await expect(actor.permissionEvaluator.evaluate({ name: 'post_read' })).resolves.toBeUndefined();
        await expect(actor.permissionEvaluator.evaluate({ name: 'post_write' })).rejects.toSatisfy(isPermissionError);
    });

    it('narrows grants to those a binding names', async () => {
        const { actor, reads } = build([
            grant('post_read', { realm_scope: 'any' }),
            grant('post_write', { realm_scope: 'any', policies: ['junction'] }),
        ]);

        expect(reads()).toBe(0);

        const bindings = await actor.grants!();

        expect(bindings.map((b) => b.permission.name)).toEqual(['post_read', 'post_write']);

        const onlyRead = actor.permissionEvaluator.narrowGrants([bindings[0]]);

        await expect(onlyRead.evaluate({ name: 'post_read' })).resolves.toBeUndefined();
        await expect(onlyRead.evaluate({ name: 'post_write' })).rejects.toSatisfy(isPermissionError);

        const none = actor.permissionEvaluator.narrowGrants([]);

        await expect(none.evaluate({ name: 'post_read' })).rejects.toSatisfy(isPermissionError);
    });

    it('denies everything without a catalog', async () => {
        const actor = buildActor({ identity, grants: [grant('post_read')] });

        await expect(actor.permissionEvaluator.evaluate({ name: 'post_read' })).rejects.toSatisfy(isPermissionError);
    });

    it('rejects with an upstream error when the catalog can not be read, then reads again', async () => {
        const url = 'http://authup.internal/authorization';
        const failures : unknown[] = [];
        const client = new Client({
            baseURL: 'http://authup.internal',
            transport: new MemoryTransport({
                fetch: async () => {
                    const failure = failures.shift();

                    if (Error.isError(failure)) {
                        throw failure;
                    }

                    return failure as Response ?? Response.json({ data: buildCatalog(['post_read']), meta: {} });
                },
            }),
        });
        const catalogCache = new AuthorizationCatalogCache({ read: async () => (await client.get(url)).data.data });
        const actor = buildActor({
            identity, 
            grants: [grant('post_read')], 
            catalogCache, 
        });

        failures.push(Response.json({ message: 'nope' }, { status: 401 }), new TypeError('fetch failed'));

        const refused = await actor.permissionEvaluator.evaluate({ name: 'post_read' }).catch((e: unknown) => e);

        expect(isUpstreamError(refused)).toBe(true);
        expect((refused as Error).message).not.toContain('nope');
        expect((refused as Error).cause).toBeDefined();

        const unreachable = await actor.grants!().catch((e: unknown) => e);

        expect(isUpstreamError(unreachable)).toBe(true);
        expect((unreachable as Error).message).not.toContain('authup.internal');

        await expect(actor.permissionEvaluator.evaluate({ name: 'post_read' })).resolves.toBeUndefined();
    });

    it('rejects with an upstream timeout error when the catalog read runs out of time', async () => {
        const client = new Client({ transport: new MemoryTransport({ fetch: () => new Promise<Response>(() => {}) }) });
        const catalogCache = new AuthorizationCatalogCache({ read: async () => (await client.get('http://authup.internal/authorization', { timeout: 20 })).data });
        const actor = buildActor({
            identity, 
            grants: [grant('post_read')], 
            catalogCache, 
        });

        const error = await actor.permissionEvaluator.preEvaluate({ name: 'post_read' }).catch((e: unknown) => e);

        expect(isUpstreamTimeoutError(error)).toBe(true);
    });

    it('exposes identity and resolves grants to bindings once', async () => {
        const { actor, reads } = build([grant('post_read', { realm_scope: 'any' })]);

        expect(actor.identity).toBe(identity);

        const first = await actor.grants!();

        expect(first).toHaveLength(1);
        expect(first[0].permission.name).toBe('post_read');
        expect(first[0].realmScope).toBe('any');
        expect(await actor.grants!()).toEqual(first);
        expect(reads()).toBe(1);
    });

    it('answers no grants and evaluates denied for an anonymous actor', async () => {
        const catalog = new AuthorizationCatalogCache({ read: async () => buildCatalog(['post_read']) });
        const actor = buildActor({ catalogCache: catalog, grants: [grant('post_read', { realm_scope: 'any' })] });

        expect(await actor.grants!()).toEqual([]);
        await expect(actor.permissionEvaluator.evaluate({ name: 'post_read' })).rejects.toSatisfy(isPermissionError);
    });

    it('resolves the grants once for grants() and every narrowGrants', async () => {
        let reads = 0;
        const catalog = new AuthorizationCatalogCache({
            read: async () => {
                reads++;

                return buildCatalog(['post_read', 'post_write']);
            },
        });
        const spy = vi.spyOn(catalog, 'withCatalog');
        const actor = buildActor({
            identity,
            catalogCache: catalog,
            grants: [grant('post_read', { realm_scope: 'any' }), grant('post_write', { realm_scope: 'any' })],
        });

        const bindings = await actor.grants!();

        for (const binding of bindings) {
            const narrowed = actor.permissionEvaluator.narrowGrants([binding]);

            await narrowed.evaluate({ name: binding.permission.name });
        }

        await actor.permissionEvaluator.narrowGrants([]).evaluate({ name: 'post_read' }).catch(() => undefined);

        expect(spy).toHaveBeenCalledTimes(1);
        expect(reads).toBe(1);
    });

    it('refreshes a stale catalog once when resolving grants', async () => {
        let reads = 0;
        const catalog = new AuthorizationCatalogCache({
            read: async () => {
                reads++;

                return buildCatalog(reads === 1 ? ['post_write'] : ['post_read', 'post_write']);
            },
        });
        const actor = buildActor({
            identity,
            catalogCache: catalog,
            grants: [grant('post_read', { realm_scope: 'any' })],
        });

        const bindings = await actor.grants!();

        expect(bindings).toHaveLength(1);
        expect(reads).toBe(2);
    });

    it('drops a grant the refreshed catalog still lacks', async () => {
        let reads = 0;
        const catalog = new AuthorizationCatalogCache({
            read: async () => {
                reads++;

                return buildCatalog(['post_write']);
            },
        });
        const actor = buildActor({
            identity,
            catalogCache: catalog,
            grants: [grant('post_read', { realm_scope: 'any' })],
        });

        await expect(actor.grants!()).resolves.toEqual([]);
        await expect(actor.permissionEvaluator.evaluate({ name: 'post_read' })).rejects.toSatisfy(isPermissionError);
        expect(reads).toBe(2);
    });

    it('intersects chained narrowing', async () => {
        const { actor } = build([
            grant('post_read', { realm_scope: 'any' }),
            grant('post_write', { realm_scope: 'any' }),
        ]);
        const [a, b] = await actor.grants!();
        const narrowed = actor.permissionEvaluator.narrowGrants([a]) as INarrowablePermissionEvaluator;

        const denied = narrowed.narrowGrants([b]);

        await expect(denied.evaluate({ name: 'post_write' })).rejects.toSatisfy(isPermissionError);

        const kept = narrowed.narrowGrants([a]);

        await expect(kept.evaluate({ name: 'post_read' })).resolves.toBeUndefined();
    });

    it('resolves grants with the validators of the cache', async () => {
        const catalog = new AuthorizationCatalogCache({
            read: async () => buildWeekdayCatalog(3),
            evaluator: weekdayOptions,
        });
        const actor = buildActor({
            identity,
            catalogCache: catalog,
            grants: [grant('post_read', { realm_scope: 'any', policies: ['day'] })],
        });

        const bindings = await actor.grants!();

        expect(bindings).toHaveLength(1);

        const narrowed = actor.permissionEvaluator.narrowGrants(bindings);

        await expect(narrowed.evaluate({ name: 'post_read' })).resolves.toBeUndefined();
    });

    it('decides every narrowed evaluator by the one catalog the actor read', async () => {
        let weekday = 3;
        const catalog = new AuthorizationCatalogCache({
            read: async () => buildWeekdayCatalog(weekday),
            evaluator: weekdayOptions,
        });
        const actor = buildActor({
            identity,
            catalogCache: catalog,
            grants: [grant('post_read', { realm_scope: 'any', policies: ['day'] })],
        });

        const bindings = await actor.grants!();

        weekday = 4;
        catalog.invalidate();

        const narrowed = actor.permissionEvaluator.narrowGrants(bindings);

        await expect(narrowed.evaluate({ name: 'post_read' })).resolves.toBeUndefined();
        await expect(actor.permissionEvaluator.evaluate({ name: 'post_read' })).resolves.toBeUndefined();

        const fresh = buildActor({
            identity,
            catalogCache: catalog,
            grants: [grant('post_read', { realm_scope: 'any', policies: ['day'] })],
        });

        await expect(fresh.permissionEvaluator.evaluate({ name: 'post_read' })).rejects.toSatisfy(isPermissionError);
    });

    it('pairs the grants in one snapshot pass when one is dropped', async () => {
        const document : AuthorizationCatalog = {
            policies: { binding: { type: 'permissionBinding' }, unknown: { type: 'nope' } },
            permissions: [
                {
                    name: 'post_read',
                    realmId: null,
                    clientId: null,
                    decisionStrategy: null,
                    policies: ['binding'],
                },
                {
                    name: 'post_write',
                    realmId: null,
                    clientId: null,
                    decisionStrategy: null,
                    policies: ['binding', 'unknown'],
                },
                {
                    name: 'post_drop',
                    realmId: null,
                    clientId: null,
                    decisionStrategy: null,
                    policies: ['binding'],
                },
            ],
        };
        const cache = new AuthorizationCatalogCache({ read: async () => document });
        let snapshots = 0;
        const original = cache.withCatalog.bind(cache);

        vi.spyOn(cache, 'withCatalog').mockImplementation((use) => original((view) => use({
            ...view,
            buildSnapshot: (grants) => {
                snapshots++;

                return view.buildSnapshot(grants);
            },
        })));

        const actor = buildActor({
            identity,
            catalogCache: cache,
            grants: [
                grant('post_read', { realm_scope: 'any' }),
                grant('post_write', { realm_scope: 'any' }),
                grant('post_drop', { realm_scope: 'own' }),
            ],
        });

        const bindings = await actor.grants!();

        expect(snapshots).toBe(1);
        expect(bindings.map((b) => b.permission.name)).toEqual(['post_read', 'post_drop']);

        const narrowed = actor.permissionEvaluator.narrowGrants(bindings);

        await expect(narrowed.evaluate({ name: 'post_read' })).resolves.toBeUndefined();
        await expect(narrowed.evaluate({ name: 'post_write' })).rejects.toSatisfy(isPermissionError);
    });

    describe('narrowing by a withheld binding', () => {
        function buildOpaque() {
            const opaque = new Container<{ value: unknown }>();

            opaque.mount('value', createValidator(z.unknown()));

            return new AuthorizationCatalogCache({
                read: async () => ({
                    policies: {
                        binding: { type: 'permissionBinding' },
                        ten: { type: 'opaque', value: 10n },
                        twenty: { type: 'opaque', value: 20n },
                        same: { type: 'opaque', value: 'x' },
                    },
                    permissions: [{
                        name: 'post_read',
                        realmId: null,
                        clientId: null,
                        decisionStrategy: null,
                        policies: ['binding'],
                    }],
                }),
                evaluator: {
                    validators: { ...PolicyDefaultValidators, opaque },
                    evaluators: {
                        ...PolicyDefaultEvaluators,
                        opaque: {
                            async evaluate(value: { value: unknown }) {
                                return { success: value.value === 20n };
                            },
                        },
                    },
                },
            });
        }

        it('keeps none of several different grants a withheld binding names', async () => {
            const actor = buildActor({
                identity,
                catalogCache: buildOpaque(),
                grants: [
                    grant('post_read', { realm_scope: 'any', policies: ['ten'] }),
                    grant('post_read', { realm_scope: 'any', policies: ['twenty'] }),
                ],
            });
            const bindings = await actor.grants!();

            expect(bindings).toHaveLength(2);
            await expect(actor.permissionEvaluator.evaluate({ name: 'post_read' })).resolves.toBeUndefined();
            await expect(actor.permissionEvaluator.narrowGrants([bindings[0]]).evaluate({ name: 'post_read' }))
                .rejects.toSatisfy(isPermissionError);
        });

        it('narrows a single withheld grant to itself', async () => {
            const actor = buildActor({
                identity,
                catalogCache: buildOpaque(),
                grants: [grant('post_read', { realm_scope: 'any', policies: ['twenty'] })],
            });
            const bindings = await actor.grants!();

            await expect(actor.permissionEvaluator.narrowGrants(bindings).evaluate({ name: 'post_read' }))
                .resolves.toBeUndefined();
        });

        it('keeps identical serializable grants', async () => {
            const actor = buildActor({
                identity,
                catalogCache: new AuthorizationCatalogCache({ read: async () => buildCatalog(['post_read']) }),
                grants: [
                    grant('post_read', { realm_scope: 'any' }),
                    grant('post_read', { realm_scope: 'any' }),
                ],
            });
            const bindings = await actor.grants!();
            const narrowed = actor.permissionEvaluator.narrowGrants([bindings[0]]);

            await expect(narrowed.evaluate({ name: 'post_read' })).resolves.toBeUndefined();
        });
    });
});
