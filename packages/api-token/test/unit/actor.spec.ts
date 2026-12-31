/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Grant } from '@authup/access';
import {
    BuiltInPolicyType,
    PolicyData,
    evaluateRecord,
    evaluateRecordUpdate,
    isPermissionError,
    scopeQuery,
} from '@authup/access';
import { defineQuery } from '@rapiq/core';
import { describe, expect, it } from 'vitest';
import { createApiTokenActor } from '../../src/actor/index.ts';
import { StaticApiTokenVerifier } from '../../src/index.ts';
import { REALM_ID, REALM_ID_OTHER, SUBJECT_ID } from '../utils/creator.ts';

const TEAM_A = { type: 'attributes', query: { team: 'a' } };

function build(grants: Grant[], realm: { realmId?: string, realmName?: string } = { realmId: REALM_ID, realmName: 'blog' }) {
    return createApiTokenActor({
        id: SUBJECT_ID,
        name: 'ci',
        grants,
    }, {
        type: 'apiToken',
        id: SUBJECT_ID,
        ...realm,
    }, false);
}

async function passes(fn: () => Promise<unknown>) : Promise<boolean> {
    try {
        await fn();

        return true;
    } catch (e) {
        expect(isPermissionError(e)).toBe(true);

        return false;
    }
}

describe('createApiTokenActor', () => {
    it.each([
        ['any identity', { type: 'identity' }, true],
        ['users', { type: 'identity', types: ['user'] }, false],
        ['clients', { type: 'identity', types: ['client'] }, false],
        ['API tokens', { type: 'identity', types: ['apiToken'] }, true],
        ['all but users', {
            type: 'identity',
            types: ['user'],
            invert: true,
        }, true],
        ['the own realm', { type: 'realmMatch', attributeName: 'realmId' }, true],
        ['the own client', { type: 'clientMatch' }, false],
        ['a matching attribute', TEAM_A, true],
        ['another attribute', { type: 'attributes', query: { team: 'b' } }, false],
        ['a held grant, on a grant', { type: 'permissionBinding' }, false],
        ['an unknown type, inverted', {
            type: 'composite',
            invert: true,
            children: [{ type: 'date', end: 1 }, { type: 'time', start: 'x' }],
        }, false],
    ])('decides a policy for %s', async (_name, policy, expected) => {
        let actual = false;

        try {
            const { permissionEvaluator } = await build([{ permission: { name: 'post_update' }, policies: [policy] }]);

            actual = await passes(() => evaluateRecord(permissionEvaluator, {
                name: 'post_update',
                realm: REALM_ID,
                client: SUBJECT_ID,
                data: { attributes: { realmId: REALM_ID, team: 'a' } },
            }));
        } catch (e) {
            // a stored tree that does not project refuses the token
            expect(e).toHaveProperty('issues');
        }

        expect(actual).toBe(expected);
    });

    it('narrows to the grants named', async () => {
        const actor = await build([
            { permission: { name: 'post_update' }, policies: [TEAM_A] },
            { permission: { name: 'post_update' }, realmScope: 'any' },
        ]);
        const [restricted] = await actor.grants();
        const narrowed = actor.permissionEvaluator.narrowGrants([restricted!]);
        const check = {
            name: 'post_update',
            realm: REALM_ID_OTHER,
            data: { attributes: { team: 'a' } },
        };

        expect(await passes(() => evaluateRecord(actor.permissionEvaluator, check))).toBe(true);
        expect(await passes(() => evaluateRecord(narrowed, check))).toBe(false);
        expect(await passes(() => evaluateRecord(narrowed, { ...check, realm: REALM_ID }))).toBe(true);
    });
});

// skrivo: apps/server-core/src/core/entities/{slug-entity,post}
describe('the checks of a service with records in a named realm', () => {
    const name = 'post_update';
    const data = (attributes: Record<string, any>) => ({ [BuiltInPolicyType.ATTRIBUTES]: attributes });

    it.each([
        ['the realm owns the permissions', REALM_ID, { realmId: REALM_ID, realmName: 'blog' }, 'own' as const],
        ['no authup and no realm', undefined, {}, 'any' as const],
    ])('decides writes: %s', async (_name, realmId, realm, realmScope) => {
        const { permissionEvaluator, identity } = await build([{
            permission: { name, realmId },
            realmScope,
            policies: [TEAM_A],
        }], realm);

        expect(identity.realmId).toBe(realmId);
        expect(await passes(() => permissionEvaluator.preEvaluate({ name, realmId: identity.realmId }))).toBe(true);
        expect(await passes(() => permissionEvaluator.preEvaluateOneOf({ name: ['post_create', name], realmId: identity.realmId }))).toBe(true);
        expect(await passes(() => permissionEvaluator.preEvaluate({ name: 'post_delete', realmId: identity.realmId }))).toBe(false);

        const update = (from: string, to: string) => passes(() => evaluateRecordUpdate(permissionEvaluator, {
            name,
            realmId: identity.realmId,
            current: { realm: 'blog', data: data({ team: from }) },
            next: { realm: 'blog', data: data({ team: to }) },
        }));

        expect(await update('a', 'a')).toBe(true);
        expect(await update('a', 'b')).toBe(false);
        expect(await update('b', 'a')).toBe(false);
    });

    it('denies a token without a realm whose grant reaches its own realm only', async () => {
        const { permissionEvaluator } = await build([{ permission: { name } }], {});

        expect(await passes(() => evaluateRecord(permissionEvaluator, { name, realm: 'blog' }))).toBe(false);
    });

    it('lowers a policy into the list query', async () => {
        const { permissionEvaluator } = await build([
            { permission: { name: 'post_read', realmId: REALM_ID }, policies: [TEAM_A] },
        ]);
        const scope = await scopeQuery(defineQuery({}), permissionEvaluator, {
            names: ['post_read'],
            realmId: REALM_ID,
            realm: 'blog',
        });

        expect(scope.post).toBe(false);
        expect(JSON.stringify(scope.query)).toContain('team');
        expect(await permissionEvaluator.compile({
            name: 'post_read',
            realmId: REALM_ID,
            realm: 'other',
        })).toEqual({ verdict: 'deny' });
        expect(await permissionEvaluator.compile({ name: 'post_read', realmId: REALM_ID })).toMatchObject({ verdict: 'conditional' });
    });
});

// chamvi: packages/access/src/check/module.ts
describe('the checks of a framework without records', () => {
    const name = 'agent_run';
    const check = (attributes?: Record<string, any>, realm?: string) => {
        const input = new PolicyData();

        if (attributes) {
            input.set(BuiltInPolicyType.ATTRIBUTES, attributes);
        }

        if (realm) {
            input.set(BuiltInPolicyType.REALM_MATCH, realm);
        }

        input.set(BuiltInPolicyType.DATE, new Date(1_000));
        input.set(BuiltInPolicyType.TIME, new Date(1_000));

        return { name, data: input };
    };

    it('decides one resource, every resource and some resource', async () => {
        const { permissionEvaluator } = await build([{ permission: { name }, policies: [TEAM_A] }], {});

        expect(await passes(() => permissionEvaluator.evaluate(check({ team: 'a' })))).toBe(true);
        expect(await passes(() => permissionEvaluator.evaluate(check({ team: 'b' })))).toBe(false);
        expect(await passes(() => permissionEvaluator.evaluate(check()))).toBe(false);
        expect(await passes(() => permissionEvaluator.preEvaluate(check()))).toBe(true);
    });

    it('takes the clock of the caller', async () => {
        const { permissionEvaluator } = await build([
            { permission: { name }, policies: [{ type: 'date', end: 2_000 }] },
        ]);

        expect(await passes(() => permissionEvaluator.evaluate(check()))).toBe(true);
    });

    it('reaches the realm of the resource by the grant alone', async () => {
        const own = await build([{ permission: { name } }], {});
        const any = await build([{ permission: { name }, realmScope: 'any' }], {});

        expect(await passes(() => own.permissionEvaluator.evaluate(check(undefined, REALM_ID)))).toBe(false);
        expect(await passes(() => any.permissionEvaluator.evaluate(check(undefined, REALM_ID)))).toBe(true);
    });
});

describe('StaticApiTokenVerifier', () => {
    const value = 'a-value-of-the-configuration';
    const grants : Grant[] = [{ permission: { name: 'post_update' }, realmScope: 'any' }];

    it('answers the actor of a value and nothing for another', async () => {
        const verifier = await StaticApiTokenVerifier.create([{
            value,
            name: 'ci',
            grants,
        }]);
        const actor = await verifier.verify(value);

        expect(actor).toMatchObject({ token: { name: 'ci', isStatic: true }, identity: { type: 'apiToken' } });
        expect(await passes(() => evaluateRecord(actor!.permissionEvaluator, { name: 'post_update', realm: REALM_ID }))).toBe(true);

        for (const other of [`${value}x`, '', undefined, null, 1]) {
            expect(await verifier.verify(other as string)).toBeUndefined();
        }
    });

    it('shares nothing between requests, nor with the configuration', async () => {
        const configured = structuredClone(grants);
        const verifier = await StaticApiTokenVerifier.create([{
            value,
            name: 'ci',
            grants: configured,
        }]);
        const first = (await verifier.verify(value))!;

        configured.length = 0;
        (await first.grants()).length = 0;
        first.snapshot.grants!.length = 0;
        first.identity.id = 'changed';

        expect((await verifier.verify(value))!.identity.id).not.toBe('changed');
        expect(await (await verifier.verify(value))!.grants()).toHaveLength(1);
    });

    it('refuses a realm no check could ever read', async () => {
        for (const realm of [{ realmId: 'blog' }, { realmName: 'ab' }]) {
            await expect(StaticApiTokenVerifier.create([{
                value,
                name: 'ci',
                grants,
                ...realm,
            }]), JSON.stringify(realm)).rejects.toThrow('realm of the static API token ci');
        }
    });

    it('takes no owner from the configuration', async () => {
        const token = {
            value,
            name: 'ci',
            grants,
            owner: { type: 'user', id: SUBJECT_ID },
        };
        const verifier = await StaticApiTokenVerifier.create([token]);

        expect((await verifier.verify(value))!.identity.type).toBe('apiToken');
    });

    it('gives one identity to the values of one name, on every start', async () => {
        const build = () => StaticApiTokenVerifier.create([{
            value,
            name: 'ci',
            grants,
        }, {
            value: `${value}-next`,
            name: 'ci',
            grants,
        }]);
        const [first, second] = await Promise.all([build(), build()]);
        const id = await first.verify(value).then((actor) => actor!.identity.id);

        expect((await first.verify(`${value}-next`))!.identity.id).toBe(id);
        expect((await second.verify(value))!.identity.id).toBe(id);
    });

    it.each([
        ['a short value', [{
            value: 'short',
            name: 'ci',
            grants,
        }]],
        ['no name', [{
            value,
            name: '',
            grants,
        }]],
        ['a value given twice', [{
            value,
            name: 'ci',
            grants,
        }, {
            value,
            name: 'other',
            grants,
        }]],
        ['no grants', [{
            value,
            name: 'ci',
            grants: [],
        }]],
        ['no grant', [{
            value,
            name: 'ci',
            grants: [{ name: 'post_update' }] as any,
        }]],
        ['an unknown policy', [{
            value,
            name: 'ci',
            grants: [{ permission: { name: 'x' }, policies: [{ type: 'custom' }] }],
        }]],
    ])('refuses %s without naming the value', async (_name, tokens) => {
        const error = await StaticApiTokenVerifier.create(tokens).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(Error);
        expect(JSON.stringify([error, (error as Error).message, (error as Error).stack])).not.toContain(tokens[0]!.value);
    });
});
