/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import type { AnyPolicy, Grant } from '../../../src/index.ts';
import { isGrantCovered, normalizeGrant, resolveDelegableGrants } from '../../../src/index.ts';

const TEAM_A = { type: 'attributes', query: { team: 'a' } };
const LEVEL = { type: 'attributes', query: { level: 1 } };
const USERS = { type: 'identity', types: ['user'] };
const SYSTEM_DEFAULT = {
    type: 'composite',
    decisionStrategy: 'unanimous',
    children: [{ type: 'identity' }, { type: 'permissionBinding' }],
};

function grant(policies: AnyPolicy[] = [], options: Partial<Grant> = {}) : Grant {
    return {
        permission: { name: 'post_update' },
        policies,
        ...options,
    };
}

async function covers(held: Grant, asked: Grant, definition: AnyPolicy[] = [SYSTEM_DEFAULT]) : Promise<boolean> {
    const [parent] = await resolveDelegableGrants([grant(definition)], [held]);

    return !!parent && isGrantCovered(parent, await normalizeGrant(asked));
}

describe('normalizeGrant', () => {
    it('answers the restrictions that must all pass, without ids and without a strategy', async () => {
        const nested = {
            type: 'composite',
            id: 'x',
            name: 'both',
            children: [TEAM_A, { type: 'composite', children: [LEVEL] }],
        };

        expect(await normalizeGrant(grant([nested, USERS], { permission: { name: 'post_update', decisionStrategy: 'unanimous' } }))).toEqual({
            permission: {
                name: 'post_update',
                realmId: null,
                clientId: null,
            },
            realmScope: 'own',
            policies: [TEAM_A, LEVEL, USERS],
        });
    });

    it('keeps policies together of which one is enough', async () => {
        const { policies } = await normalizeGrant(grant([TEAM_A, LEVEL], { permission: { name: 'post_update', decisionStrategy: 'affirmative' } }));

        expect(policies).toMatchObject([{ type: 'composite', decisionStrategy: 'affirmative' }]);
    });

    it('refuses what is no grant or does not project', async () => {
        await expect(normalizeGrant({ name: 'post_update' } as any)).rejects.toHaveProperty('issues');
        await expect(normalizeGrant(grant([{ type: 'custom' }]))).rejects.toHaveProperty('issues');
    });
});

describe('resolveDelegableGrants', () => {
    it('adds the restrictions of the definition, but not what every holder passes', async () => {
        const definitions = [grant([SYSTEM_DEFAULT, TEAM_A])];

        expect(await resolveDelegableGrants(definitions, [grant([LEVEL], { realmScope: 'any' })])).toMatchObject([{
            permission: { name: 'post_update' },
            realmScope: 'any',
            policies: [TEAM_A, LEVEL],
        }]);
    });

    it('leaves out a grant without one definition or with a policy it does not know', async () => {
        const held = [grant()];

        expect(await resolveDelegableGrants([], held)).toEqual([]);
        expect(await resolveDelegableGrants([grant([SYSTEM_DEFAULT]), grant([TEAM_A])], held)).toEqual([]);
        expect(await resolveDelegableGrants([grant([{ type: 'custom' }])], held)).toEqual([]);
        expect(await resolveDelegableGrants([grant([{ type: 'permissionBinding', invert: true }])], held)).toEqual([]);
    });
});

describe('isGrantCovered', () => {
    it('covers the same permission up to the reach held', async () => {
        const held = grant([], { realmScope: 'own' });

        expect(await covers(held, grant())).toBe(true);
        expect(await covers(held, grant([], { realmScope: 'none' }))).toBe(true);
        expect(await covers(held, grant([], { realmScope: 'any' }))).toBe(false);
        expect(await covers(held, grant([], { permission: { name: 'post_delete' } }))).toBe(false);
    });

    it('covers a restricted grant only with its restrictions, more may be added', async () => {
        const held = grant([TEAM_A, USERS]);

        expect(await covers(held, grant([USERS, LEVEL, TEAM_A]))).toBe(true);
        expect(await covers(held, grant([TEAM_A]))).toBe(false);
        expect(await covers(held, grant([{ ...TEAM_A, invert: true }, USERS]))).toBe(false);
    });

    it('never loses a restriction of the definition', async () => {
        expect(await covers(grant(), grant(), [SYSTEM_DEFAULT, TEAM_A])).toBe(false);
        expect(await covers(grant(), grant([TEAM_A]), [SYSTEM_DEFAULT, TEAM_A])).toBe(true);
    });
});
