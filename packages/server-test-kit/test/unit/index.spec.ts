/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ActorIdentity } from '@authup/server-kit/core';
import { describe, expect, it } from 'vitest';
import {
    FakePermissionEvaluator,
    createAllowAllActor,
    createDenyAllActor,
    createMasterRealmActor,
    createNonMasterRealmActor,
} from '../../src/index.ts';

describe('FakePermissionEvaluator', () => {
    it('records evaluation calls', async () => {
        const evaluator = new FakePermissionEvaluator();

        await evaluator.evaluate({ name: 'foo' });
        await evaluator.preEvaluate({ name: 'bar' });
        expect(evaluator.evaluateCalls).toHaveLength(1);
        expect(evaluator.preEvaluateCalls).toHaveLength(1);
    });

    it('denyAll throws for every call', async () => {
        const evaluator = new FakePermissionEvaluator();

        evaluator.denyAll();
        await expect(evaluator.evaluate({ name: 'foo' })).rejects.toThrow();
        await expect(evaluator.preEvaluate({ name: 'bar' })).rejects.toThrow();
    });

    it('deny scopes denial to one method', async () => {
        const evaluator = new FakePermissionEvaluator();

        evaluator.deny('evaluate');
        await expect(evaluator.evaluate({ name: 'foo' })).rejects.toThrow();
        await expect(evaluator.preEvaluate({ name: 'bar' })).resolves.toBeUndefined();
    });
});

describe('actor factories', () => {
    it('createAllowAllActor returns an actor without an identity', () => {
        const actor = createAllowAllActor();

        expect(actor.permissionEvaluator).toBeInstanceOf(FakePermissionEvaluator);
        expect(actor.identity).toBeUndefined();
    });

    it('keeps a supplied identity even when it is falsy', () => {
        expect(createAllowAllActor(0)).toHaveProperty('identity', 0);
        expect(createDenyAllActor(false)).toHaveProperty('identity', false);
    });

    it('createDenyAllActor sets the evaluator to deny every call', async () => {
        const actor = createDenyAllActor();

        await expect(actor.permissionEvaluator.evaluate({ name: 'x' })).rejects.toThrow();
    });

    it('createMasterRealmActor sets master realm identity', () => {
        const actor = createMasterRealmActor();

        expect(actor.identity?.data.realm?.name).toBe('master');
    });

    it('createNonMasterRealmActor sets a non-master realm identity', () => {
        const actor = createNonMasterRealmActor();

        expect(actor.identity?.data.realm?.name).toBe('test-realm');
    });
});

describe('actor factories', () => {
    it('carry a consumer-sized identity', async () => {
        const identity: ActorIdentity = {
            type: 'user',
            id: 'u1',
            realmId: 'r1',
            realmName: 'blog',
            clientId: null,
        };

        const allow = createAllowAllActor<ActorIdentity>(identity);
        const deny = createDenyAllActor<ActorIdentity>(identity);

        expect(allow.identity).toBe(identity);
        expect(deny.identity).toBe(identity);
        await expect(allow.permissionEvaluator.evaluate({ name: 'post_read' })).resolves.toBeUndefined();
        await expect(deny.permissionEvaluator.evaluate({ name: 'post_read' })).rejects.toBeDefined();
    });

    it('carry no identity unless given one', () => {
        expect('identity' in createAllowAllActor()).toBe(false);
        expect('identity' in createDenyAllActor()).toBe(false);
    });
});
