/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AuthorizationCatalog, PermissionPolicyBinding } from '@authup/access';
import { AuthorizationCatalogCache, isPermissionError } from '@authup/access';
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

function grant(name: string) : PermissionPolicyBinding {
    return { permission: { name }, realmScope: 'any' };
}

function build(grants: PermissionPolicyBinding[]) {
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
        actor: buildRequestActor(request, { catalog, grants }), 
        reads: () => reads, 
    };
}

describe('buildRequestActor', () => {
    it('memoizes per request', () => {
        const { request, actor } = build([]);

        expect(buildRequestActor(request, {})).toBe(actor);
    });

    it('reads the catalog only on first evaluation', async () => {
        const { actor, reads } = build([grant('post_read')]);

        expect(reads()).toBe(0);
        await actor.permissionEvaluator.evaluate({ name: 'post_read' });
        expect(reads()).toBe(1);
    });

    it('passes a held grant and rejects one not held', async () => {
        const { actor } = build([grant('post_read')]);

        await expect(actor.permissionEvaluator.evaluate({ name: 'post_read' })).resolves.toBeUndefined();
        await expect(actor.permissionEvaluator.evaluate({ name: 'post_write' })).rejects.toSatisfy(isPermissionError);
    });

    it('narrows grants', async () => {
        const { actor } = build([grant('post_read')]);
        const narrowed = actor.permissionEvaluator.narrowGrants([grant('post_write')]);

        await expect(narrowed.evaluate({ name: 'post_read' })).rejects.toSatisfy(isPermissionError);

        const same = actor.permissionEvaluator.narrowGrants([grant('post_read')]);

        await expect(same.evaluate({ name: 'post_read' })).resolves.toBeUndefined();
    });

    it('denies everything without a catalog', async () => {
        const request = new Request('http://localhost/');
        const actor = buildRequestActor(request, { grants: [grant('post_read')] });

        await expect(actor.permissionEvaluator.evaluate({ name: 'post_read' })).rejects.toSatisfy(isPermissionError);
    });

    it('exposes identity and grants', async () => {
        const grants = [grant('post_read')];
        const { actor } = build(grants);

        expect(actor.identity).toBe(identity);
        await expect(actor.grants?.()).resolves.toEqual(grants);
    });
});
