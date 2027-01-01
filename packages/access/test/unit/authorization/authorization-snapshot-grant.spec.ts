/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { 
    describe, 
    expect, 
    it, 
    vi, 
} from 'vitest';
import type { AuthorizationEvaluatorOptions, Grant } from '../../../src/index.ts';
import {
    AUTHORIZATION_POLICY_WITHHELD_TYPE,
    buildAuthorizationSnapshotGrant,
    createAuthorizationSnapshotEvaluator,
    reachesRecord,
} from '../../../src/index.ts';

const REALM_ID = '0198f0a0-0000-7000-8000-000000000001';
const TEAM_A = { type: 'attributes', query: { team: 'a' } };

describe('buildAuthorizationSnapshotGrant', () => {
    it('answers a detached copy without what no evaluator reads', async () => {
        const query = { team: 'a', name: { $regex: /^a/i } };
        const grant = {
            permission: { name: 'read', id: 'x' },
            id: 'y',
            policies: [
                {
                    id: 'p',
                    name: 'team',
                    type: 'attributes',
                    query,
                },
                { type: 'date', end: new Date(5) },
            ],
        } as Grant;
        const output = await buildAuthorizationSnapshotGrant(grant);

        query.team = 'b';

        expect(output).toEqual({
            permission: {
                name: 'read',
                realmId: null,
                clientId: null,
            },
            realmScope: 'own',
            policies: [
                { type: 'attributes', query: { team: 'a', name: { $regex: '/^a/i' } } },
                { type: 'date', end: 5 },
            ],
        });
        expect(await buildAuthorizationSnapshotGrant(output)).toEqual(output);
    });

    it.each([
        ['no grant', { name: 'read' }],
        ['an unknown policy type', { permission: { name: 'read' }, policies: [{ type: 'custom' }] }],
        ['a refused configuration', { permission: { name: 'read' }, policies: [{ type: 'attributes' }] }],
        ['a value JSON cannot carry', { permission: { name: 'read' }, policies: [{ type: 'attributes', query: { at: new Date(5) } }] }],
    ])('refuses %s', async (_name, input) => {
        await expect(buildAuthorizationSnapshotGrant(input as Grant)).rejects.toHaveProperty('issues');
    });
});

describe('a snapshot evaluator', () => {
    const permission = { name: 'read' };
    const build = (grants: Grant[], type = 'user', options: AuthorizationEvaluatorOptions = {}) => createAuthorizationSnapshotEvaluator({
        snapshot: { definitions: [{ permission, policies: [{ type: 'permissionBinding' }] }], grants },
        identity: {
            type,
            id: REALM_ID,
            realmId: REALM_ID,
        },
    }, options);
    const check = {
        name: 'read',
        realm: null,
        data: { attributes: { team: 'a' } },
    };

    it('narrows to those of its grants that are named', async () => {
        const own : Grant = { permission };
        const any : Grant = {
            permission,
            realmScope: 'any',
            policies: [TEAM_A],
        };
        const evaluator = await build([own, any]);

        expect(await reachesRecord(evaluator, check)).toBe(true);
        expect(await reachesRecord(evaluator.narrowGrants([any]), check)).toBe(true);
        expect(await reachesRecord(evaluator.narrowGrants([own]), check)).toBe(false);
        expect(await reachesRecord(evaluator.narrowGrants([own]), { ...check, realm: REALM_ID })).toBe(true);
        // not held: named without the policy
        expect(await reachesRecord(evaluator.narrowGrants([{ permission, realmScope: 'any' }]), check)).toBe(false);
    });

    it('keeps a grant named as the snapshot holds it, whatever strategy it carries', async () => {
        const policies = [TEAM_A, { type: 'attributes', query: { team: 'b' } }];

        for (const decisionStrategy of ['unanimous', undefined] as const) {
            const grant : Grant = {
                permission: { ...permission, decisionStrategy },
                realmScope: 'any',
                policies,
            };
            const holder = await createAuthorizationSnapshotEvaluator({
                snapshot: {
                    definitions: [{
                        permission: { ...permission, decisionStrategy: 'affirmative' },
                        policies: [{ type: 'permissionBinding' }],
                    }],
                    grants: [grant],
                },
                identity: {
                    type: 'user', 
                    id: REALM_ID, 
                    realmId: REALM_ID, 
                },
            });

            expect(await reachesRecord(holder, check)).toBe(true);
            expect(await reachesRecord(holder.narrowGrants([grant]), check)).toBe(true);
            // still not one with fewer policies or of another namespace
            expect(await reachesRecord(holder.narrowGrants([{ ...grant, policies: [TEAM_A] }]), check)).toBe(false);
            expect(await reachesRecord(holder.narrowGrants([{
                ...grant,
                permission: { ...grant.permission, realmId: REALM_ID },
            }]), check)).toBe(false);
        }
    });

    it('keeps no withheld grant and asks nobody else when narrowed', async () => {
        const withheld : Grant = {
            permission,
            realmScope: 'any',
            policies: [{
                type: 'composite',
                decisionStrategy: 'affirmative',
                children: [TEAM_A, { type: 'custom' }],
            }],
        };
        // as the evaluator holds it, so that it is refused for the withheld part and not for a difference
        const held : Grant = {
            ...withheld,
            policies: [{
                type: 'composite',
                decisionStrategy: 'affirmative',
                children: [TEAM_A, { type: AUTHORIZATION_POLICY_WITHHELD_TYPE }],
            }],
        };
        const evaluator = await build([withheld]);

        expect(await reachesRecord(evaluator, check)).toBe(true);
        expect(await reachesRecord(evaluator.narrowGrants([withheld, held]), check)).toBe(false);

        const decide = vi.fn(async () => ({ success: true }));
        const grant : Grant = { permission, realmScope: 'any' };
        const asking = await createAuthorizationSnapshotEvaluator({
            snapshot: {
                definitions: [{ permission, policies: [{ type: 'permissionBinding' }, { type: 'custom' }] }],
                grants: [grant],
            },
            identity: {
                type: 'user', 
                id: REALM_ID, 
                realmId: REALM_ID, 
            },
        }, { decisionPoints: [{ decide }] });

        expect(await reachesRecord(asking, check)).toBe(true);
        expect(decide).toHaveBeenCalledTimes(1);
        expect(await reachesRecord(asking.narrowGrants([grant]), check)).toBe(false);
        expect(decide).toHaveBeenCalledTimes(1);
    });

    it('takes the identity of an API token and no other type', async () => {
        const users : Grant = {
            permission,
            realmScope: 'any',
            policies: [{ type: 'identity', types: ['user'] }],
        };

        expect(await reachesRecord(await build([users]), check)).toBe(true);
        expect(await reachesRecord(await build([users], 'apiToken'), check)).toBe(false);
        await expect(build([users], 'role')).rejects.toThrow();
    });
});
