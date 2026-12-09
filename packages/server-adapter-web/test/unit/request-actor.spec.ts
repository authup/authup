/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AuthorizationCatalog } from '@authup/access';
import { AuthorizationCatalogCache, isPermissionError } from '@authup/access';
import type { OAuth2TokenPermission } from '@authup/specs';
import { describe, expect, it } from 'vitest';
import { buildRequestActor, setRequestIdentity } from '../../src/index.ts';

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
    const request = new Request('http://localhost/');

    setRequestIdentity(request, identity);

    return {
        request,
        actor: buildRequestActor(request, { catalog: withCatalog ? catalog : undefined, grants }),
        reads: () => reads,
    };
}

describe('buildRequestActor', () => {
    it('memoizes per request', () => {
        const { request, actor } = build([]);

        expect(buildRequestActor(request, {})).toBe(actor);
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
        const request = new Request('http://localhost/');
        const actor = buildRequestActor(request, { grants: [grant('post_read')] });

        await expect(actor.permissionEvaluator.evaluate({ name: 'post_read' })).rejects.toSatisfy(isPermissionError);
    });

    it('exposes identity and resolves grants to bindings once', async () => {
        const { actor, reads } = build([grant('post_read', { realm_scope: 'any' })]);

        expect(actor.identity).toBe(identity);

        const first = await actor.grants!();

        expect(first).toHaveLength(1);
        expect(first[0].permission.name).toBe('post_read');
        expect(first[0].realmScope).toBe('any');
        expect(await actor.grants!()).toBe(first);
        expect(reads()).toBe(1);
    });

    it('answers no grants for an anonymous request', async () => {
        const catalog = new AuthorizationCatalogCache({ read: async () => buildCatalog(['post_read']) });
        const actor = buildRequestActor(new Request('http://localhost/'), { catalog, grants: [grant('post_read')] });

        expect(await actor.grants!()).toEqual([]);
    });
});
