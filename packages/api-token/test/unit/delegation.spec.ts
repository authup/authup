/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    ActorIdentity,
    AnyPolicy,
    Grant,
    PolicyInput,
} from '@authup/access';
import { createAuthorizationSnapshotEvaluator, reachesRecord } from '@authup/access';
import { describe, expect, it } from 'vitest';
import type { ApiTokenActor, ApiTokenCreateInput, ApiTokenCreator } from '../../src/index.ts';
import { ApiTokenService, MemoryApiTokenRepository, createApiTokenActor } from '../../src/index.ts';
import {
    REALM_ID,
    REALM_ID_OTHER,
    SUBJECT_ID,
    SYSTEM_DEFAULT,
    USER,
    createLogin,
} from '../utils/creator.ts';

const TEAM_A = { type: 'attributes', query: { team: 'a' } };
const TEAM_B = { type: 'attributes', query: { team: 'b' } };
const LEVEL = { type: 'attributes', query: { level: 1 } };
const UNTIL = { type: 'date', end: 2_000_000_000_000 };

function grant(options: Omit<Partial<Grant>, 'permission'> & {
    name?: string,
    clientId?: string,
    realmId?: string
} = {}) : Grant {
    const {
        name = 'post_update',
        clientId,
        realmId,
        ...rest
    } = options;

    return {
        permission: {
            name,
            clientId,
            realmId,
        },
        ...rest,
    };
}

function create(creator: ApiTokenCreator, input: Partial<ApiTokenCreateInput>, undelegable?: string[]) : Promise<ApiTokenActor> {
    const service = new ApiTokenService({
        repository: new MemoryApiTokenRepository(),
        prefix: 'app',
        undelegable,
    });

    return service.create({
        name: 'ci',
        grants: [grant()],
        ...input,
    }, creator)
        .then(({ token }) => createApiTokenActor(token));
}

async function accepts(creator: ApiTokenCreator, asked: Grant, realm: Partial<ApiTokenCreateInput> = {}) : Promise<boolean> {
    try {
        await create(creator, { ...realm, grants: [asked] });

        return true;
    } catch (e) {
        expect(e).toMatchObject({ code: 'permission_denied' });

        return false;
    }
}

describe('what a creator may pass on', () => {
    it('passes on what an unrestricted grant covers, up to its reach', async () => {
        const creator = await createLogin({ grants: [{ name: 'post_update', realm_scope: 'own' }] });

        expect(await accepts(creator, grant())).toBe(true);
        expect(await accepts(creator, grant({ realmScope: 'none' }))).toBe(true);
        expect(await accepts(creator, grant({ policies: [TEAM_A] }))).toBe(true);
        expect(await accepts(creator, grant({ realmScope: 'ownOrNull' }))).toBe(false);
        expect(await accepts(creator, grant({ realmScope: 'any' }))).toBe(false);
        expect(await accepts(creator, grant({ name: 'post_delete' }))).toBe(false);
    });

    it('passes on a restricted grant only with its restriction', async () => {
        const creator = await createLogin({
            policies: { a: TEAM_A },
            grants: [{ name: 'post_update', policies: ['a'] }],
        });

        expect(await accepts(creator, grant({ policies: [TEAM_A] }))).toBe(true);
        expect(await accepts(creator, grant({ policies: [LEVEL, TEAM_A] }))).toBe(true);
        expect(await accepts(creator, grant())).toBe(false);
        expect(await accepts(creator, grant({ policies: [TEAM_B] }))).toBe(false);
        expect(await accepts(creator, grant({ policies: [{ ...TEAM_A, invert: true }] }))).toBe(false);
    });

    it('takes the restrictions of one grant, never a mix of several', async () => {
        const creator = await createLogin({
            policies: { a: TEAM_A },
            grants: [
                { name: 'post_update', realm_scope: 'own' },
                {
                    name: 'post_update',
                    realm_scope: 'any',
                    policies: ['a'],
                },
            ],
        });

        expect(await accepts(creator, grant({ realmScope: 'any', policies: [TEAM_A] }))).toBe(true);
        expect(await accepts(creator, grant({ realmScope: 'any' }))).toBe(false);
    });

    it('reads no id of a policy, which is the caller\'s claim', async () => {
        const held = { ...TEAM_A, id: SUBJECT_ID };
        const creator : ApiTokenCreator = {
            identity: USER,
            snapshot: {
                definitions: [grant({ policies: [SYSTEM_DEFAULT] })],
                grants: [grant({ policies: [held] })],
            },
        };

        expect(await accepts(creator, grant({ policies: [held] }))).toBe(true);
        expect(await accepts(creator, grant({ policies: [{ ...held, query: {} }] }))).toBe(false);
    });

    it('does not let the decision strategy of one grant decide another', async () => {
        const creator = await createLogin({
            policies: {
                a: TEAM_A,
                b: TEAM_B,
                level: LEVEL,
            },
            grants: [
                { name: 'post_update', policies: ['b'] },
                { name: 'post_update', policies: ['a', 'level'] },
            ],
        });
        const affirmative = { name: 'post_update', decisionStrategy: 'affirmative' as const };
        const token = await create(creator, {
            grants: [
                { permission: affirmative, policies: [TEAM_B] },
                grant({ policies: [TEAM_A, LEVEL] }),
            ],
        });
        const reaches = (attributes: Record<string, any>) => reachesRecord(token.permissionEvaluator, {
            name: 'post_update',
            realm: REALM_ID,
            data: { attributes },
        });

        expect(await reaches({ team: 'a', level: 1 })).toBe(true);
        expect(await reaches({ team: 'a', level: 2 })).toBe(false);
        expect(await accepts(creator, { permission: affirmative, policies: [TEAM_A, LEVEL] })).toBe(false);
    });

    it('refuses the names the app keeps back, whoever asks', async () => {
        const creator = await createLogin({ grants: [{ name: 'post_update' }, { name: 'token_create' }] });

        await expect(create(creator, { grants: [grant({ name: 'token_create' })] }, ['token_create'])).rejects.toMatchObject({ code: 'permission_denied' });
        await expect(create(creator, {}, ['token_create'])).resolves.toBeDefined();
    });
});

describe('the definition of a permission', () => {
    const grants = [{ name: 'post_update' }];

    it('adds nothing with the default policy alone, whatever its shape', async () => {
        for (const definition of [
            [SYSTEM_DEFAULT],
            [{ type: 'permissionBinding' }],
            [{ type: 'identity' }, { type: 'permissionBinding' }],
            [],
        ]) {
            expect(await accepts(await createLogin({ definition, grants }), grant())).toBe(true);
        }
    });

    it('is never lost: a restriction on it must be on the token', async () => {
        for (const definition of [
            [SYSTEM_DEFAULT, UNTIL],
            [{ type: 'composite', children: [SYSTEM_DEFAULT, UNTIL] }],
            [{ ...SYSTEM_DEFAULT, children: [...SYSTEM_DEFAULT.children, UNTIL] }],
        ]) {
            const creator = await createLogin({ definition, grants });

            expect(await accepts(creator, grant())).toBe(false);
            expect(await accepts(creator, grant({ policies: [UNTIL] }))).toBe(true);
        }
    });

    it('is not passed on where the check of the grant is no plain condition', async () => {
        for (const options of [
            { definition: [SYSTEM_DEFAULT, UNTIL], strategy: 'affirmative' as const },
            { definition: [SYSTEM_DEFAULT, UNTIL], strategy: 'consensus' as const },
            { definition: [{ ...SYSTEM_DEFAULT, invert: true }] },
            { definition: [{ type: 'permissionBinding', invert: true }] },
            { definition: [{ ...SYSTEM_DEFAULT, decisionStrategy: 'affirmative' }] },
        ]) {
            const creator = await createLogin({ ...options, grants });

            expect(await accepts(creator, grant())).toBe(false);
            expect(await accepts(creator, grant({ policies: [UNTIL] }))).toBe(false);
        }
    });

    it('is not passed on where a token would have to check its own grant', async () => {
        const nested = {
            ...SYSTEM_DEFAULT,
            decisionStrategy: 'affirmative',
            children: [{ type: 'permissionBinding' }, UNTIL],
        };

        for (const creator of [
            await createLogin({ definition: [nested], grants }),
            await createLogin({ policies: { x: nested }, grants: [{ name: 'post_update', policies: ['x'] }] }),
        ]) {
            expect(await accepts(creator, grant({ policies: [nested] }))).toBe(false);
        }
    });

    it('decides how the policies of a grant combine, not the grant', async () => {
        const { snapshot } = await createLogin({ grants });
        const creator : ApiTokenCreator = {
            identity: USER,
            snapshot: {
                definitions: snapshot.definitions,
                grants: [{ permission: { name: 'post_update', decisionStrategy: 'affirmative' }, policies: [TEAM_A, LEVEL] }],
            },
        };

        expect(await accepts(creator, { permission: { name: 'post_update', decisionStrategy: 'affirmative' }, policies: [TEAM_A, LEVEL] })).toBe(false);
        expect(await accepts(creator, grant({ policies: [TEAM_A, LEVEL] }))).toBe(true);
    });

    it('is none when it is an identity check without types, inverted too', async () => {
        const creator = await createLogin({ definition: [SYSTEM_DEFAULT, { type: 'identity', invert: true }], grants });
        const login = await createAuthorizationSnapshotEvaluator(creator);

        // the evaluator ignores `invert` there: were it to deny, the token would exceed its creator
        expect(await reachesRecord(login, { name: 'post_update', realm: REALM_ID })).toBe(true);
        expect(await accepts(creator, grant())).toBe(true);
    });

    it('is not passed on when unknown, ambiguous or not readable here', async () => {
        const { snapshot } = await createLogin({ grants });
        const [definition] = snapshot.definitions;
        const held = snapshot.grants;

        for (const definitions of [
            [],
            [definition!, definition!],
            [{ ...definition!, policies: [...definition!.policies!, { type: 'custom' }] }],
            [{ ...definition!, permission: { ...definition!.permission, realmId: REALM_ID } }],
        ]) {
            expect(await accepts({ identity: USER, snapshot: { definitions, grants: held } }, grant())).toBe(false);
        }
    });
});

describe('a restriction that reads who asks', () => {
    it.each([
        ['users only', { type: 'identity', types: ['user'] }],
        ['no clients', {
            type: 'identity',
            types: ['client'],
            invert: true,
        }],
        ['nested', {
            type: 'composite',
            decisionStrategy: 'affirmative',
            children: [TEAM_A, { type: 'identity', types: ['user'] }],
        }],
        ['the client', { type: 'clientMatch', invert: true }],
    ])('is not passed on: %s', async (_name, policy) => {
        const onGrant = await createLogin({ policies: { x: policy }, grants: [{ name: 'post_update', policies: ['x'] }] });
        const onDefinition = await createLogin({ definition: [SYSTEM_DEFAULT, policy], grants: [{ name: 'post_update' }] });

        for (const creator of [onGrant, onDefinition]) {
            expect(await accepts(creator, grant({ policies: [policy] }))).toBe(false);
            expect(await accepts(creator, grant())).toBe(false);
        }
    });
});

describe('realms, clients and tokens as creators', () => {
    it('takes the realm of the creator when none is asked for', async () => {
        const creator = await createLogin({ grants: [{ name: 'post_update' }] });

        expect((await create(creator, {})).identity).toMatchObject({ realmId: REALM_ID, realmName: 'one' });
    });

    it('gives a token of another realm only what reaches every realm', async () => {
        const own = await createLogin({ grants: [{ name: 'post_update', realm_scope: 'ownOrNull' }] });
        const any = await createLogin({ grants: [{ name: 'post_update', realm_scope: 'any' }] });

        for (const realm of [
            { realmId: REALM_ID_OTHER },
            { realmId: REALM_ID_OTHER, realmName: 'one' },
            // the name alone is matched against the realm of a record too
            { realmId: REALM_ID, realmName: 'two' },
            { realmId: REALM_ID },
            { realmName: 'one' },
        ]) {
            expect(await accepts(own, grant(), realm)).toBe(false);
            expect(await accepts(any, grant(), realm)).toBe(true);
        }

        expect(await accepts(own, grant(), { realmId: REALM_ID, realmName: 'one' })).toBe(true);
    });

    it('keeps a policy that compares the realm in the realm', async () => {
        const policy = {
            type: 'realmMatch',
            attributeName: 'realm',
            invert: true,
        };
        const creator = await createLogin({
            policies: { x: policy },
            grants: [{
                name: 'post_update',
                realm_scope: 'any',
                policies: ['x'],
            }],
        });

        expect(await accepts(creator, grant({ policies: [policy] }))).toBe(true);
        expect(await accepts(creator, grant({ policies: [policy] }), { realmId: REALM_ID })).toBe(false);
    });

    it('names a permission with its owner', async () => {
        const creator = await createLogin({
            grants: [{
                name: 'post_update',
                client_id: SUBJECT_ID,
                realm_id: REALM_ID,
            }],
        });

        expect(await accepts(creator, grant({ clientId: SUBJECT_ID, realmId: REALM_ID }))).toBe(true);
        expect(await accepts(creator, grant())).toBe(false);
        expect(await accepts(creator, grant({ clientId: SUBJECT_ID, realmId: REALM_ID_OTHER }))).toBe(false);
    });

    it('holds for a token creating a token', async () => {
        const creator = await createLogin({ grants: [{ name: 'post_update', realm_scope: 'any' }] });
        const parent = await create(creator, { grants: [grant({ realmScope: 'any', policies: [TEAM_A] })] });

        expect(await accepts(parent, grant({ realmScope: 'any', policies: [TEAM_A] }))).toBe(true);
        expect(await accepts(parent, grant({ policies: [LEVEL, TEAM_A] }))).toBe(true);
        expect(await accepts(parent, grant())).toBe(false);
    });

    it('offers grants it then accepts', async () => {
        const creator = await createLogin({
            definition: [SYSTEM_DEFAULT, UNTIL],
            policies: { a: TEAM_A, user: { type: 'identity', types: ['user'] } },
            grants: [{ name: 'post_update', policies: ['a'] }, { name: 'post_delete', policies: ['user'] }],
        });
        const service = new ApiTokenService({ repository: new MemoryApiTokenRepository(), prefix: 'app' });
        const grants = await service.getDelegableGrants(creator);

        expect(grants).toEqual([{
            permission: {
                name: 'post_update',
                realmId: null,
                clientId: null,
            },
            realmScope: 'own',
            policies: [expect.objectContaining(UNTIL), expect.objectContaining(TEAM_A)],
        }]);
        await expect(service.create({ name: 'ci', grants }, creator)).resolves.toBeDefined();
    });
});

describe('a token acting as its creator', () => {
    const CLIENT : ActorIdentity = {
        ...USER,
        type: 'client',
        clientId: SUBJECT_ID,
    };

    it('is the creator, whatever owner the input claims', async () => {
        const creator = { ...await createLogin({ grants: [{ name: 'post_update' }] }), name: 'Anna' };
        const claim : Record<string, any> = { owner: { type: 'user', id: REALM_ID } };
        const owned = await create(creator, { isOwned: true, ...claim });
        const other = await create(creator, claim);

        expect(owned.identity).toEqual(USER);
        expect(owned.token).toEqual({ id: expect.any(String), name: 'ci' });
        expect(other.identity).toMatchObject({ type: 'apiToken', id: other.token.id });
    });

    it('is given no realm', async () => {
        const creator = await createLogin({ grants: [{ name: 'post_update', realm_scope: 'any' }] });

        await expect(create(creator, { isOwned: true, realmId: REALM_ID_OTHER })).rejects.toThrow('realm');
    });

    it.each([
        ['users only', { type: 'identity', types: ['user'] }],
        ['no clients', {
            type: 'identity',
            types: ['client'],
            invert: true,
        }],
        ['clients only', { type: 'identity', types: ['client'] }],
        ['the client', { type: 'clientMatch' }],
        ['another client', { type: 'clientMatch', invert: true }],
        ['the realm', { type: 'realmMatch', attributeName: 'realm' }],
        ['another realm', {
            type: 'realmMatch',
            attributeName: 'realm',
            invert: true,
        }],
        ['its own records', { type: 'attributes', query: { creatorId: SUBJECT_ID } }],
        ['nothing further', { type: 'identity' }],
    ])('decides as the login does: %s', async (_name, policy) => {
        for (const identity of [USER, CLIENT]) {
            for (const options of [
                { policies: { x: policy }, grants: [{ name: 'post_update', policies: ['x'] }] },
                { definition: [SYSTEM_DEFAULT, policy], grants: [{ name: 'post_update' }] },
            ]) {
                const creator = await createLogin({ ...options, identity });
                const login = await createAuthorizationSnapshotEvaluator(creator);
                const token = await create(creator, { isOwned: true, grants: [grant({ policies: [policy] })] });

                for (const realm of [REALM_ID, 'one', REALM_ID_OTHER, null, false] as const) {
                    for (const attributes of [
                        { creatorId: SUBJECT_ID, realm: 'one' },
                        { creatorId: REALM_ID, realm: 'two' },
                    ]) {
                        for (const client of [SUBJECT_ID, REALM_ID, undefined]) {
                            const check = {
                                name: 'post_update',
                                realm,
                                client,
                                data: { attributes },
                            };

                            expect(await reachesRecord(token.permissionEvaluator, check))
                                .toBe(await reachesRecord(login, check));
                        }
                    }
                }
            }
        }
    });

    it('is created by a login only', async () => {
        const creator = await createLogin({ grants: [{ name: 'post_update' }] });
        const plain = await create(creator, {});
        const unmarked = { ...plain, token: undefined };

        expect(await accepts(creator, grant(), { isOwned: true })).toBe(true);
        expect(await accepts(plain, grant(), { isOwned: true })).toBe(false);
        expect(await accepts(unmarked, grant(), { isOwned: true })).toBe(false);
        expect(await accepts({ ...creator, identity: { ...USER, type: 'role' } }, grant(), { isOwned: true })).toBe(false);
    });

    it('creates no token, neither one acting as the owner nor one of its own', async () => {
        const owned = await create(await createLogin({ grants: [{ name: 'post_update' }] }), { isOwned: true });

        expect(await accepts(owned, grant())).toBe(false);
        expect(await accepts(owned, grant(), { isOwned: true })).toBe(false);
    });
});

/** mulberry32: the same cases on every run. */
function createRandom(seed: number) : () => number {
    let state = seed;

    return () => {
        state = (state + 0x6D2B79F5) | 0;

        let t = Math.imul(state ^ (state >>> 15), 1 | state);

        t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

describe('no token passes a check its creator fails', () => {
    const SCOPES = ['none', 'own', 'ownOrNull', 'any'] as const;
    const STRATEGIES = ['unanimous', 'affirmative', 'consensus'] as const;
    const LEAVES : AnyPolicy[] = [
        TEAM_A,
        TEAM_B,
        LEVEL,
        { ...TEAM_A, invert: true },
        { type: 'date', end: 1 },
        { type: 'attributeNames', names: ['team', 'realm'] },
        { type: 'identity' },
        { type: 'identity', types: ['user'] },
        {
            type: 'identity',
            types: ['client'],
            invert: true,
        },
        { type: 'clientMatch' },
        { type: 'clientMatch', invert: true },
        { type: 'realmMatch', attributeName: 'realm' },
        {
            type: 'realmMatch',
            attributeName: 'realm',
            invert: true,
        },
        { type: 'permissionBinding' },
        { type: 'permissionBinding', invert: true },
    ];
    const IDENTITIES : ActorIdentity[] = [
        USER,
        {
            ...USER,
            type: 'client',
            clientId: SUBJECT_ID,
        },
        { type: 'user', id: SUBJECT_ID },
    ];
    const RECORDS : {
        realm: string | null | false,
        data: PolicyInput,
        client?: string
    }[] = [];

    for (const realm of [REALM_ID, REALM_ID_OTHER, 'one', 'two', null, false] as const) {
        for (const team of ['a', 'b']) {
            for (const level of [1, 2]) {
                for (const name of ['one', 'two', REALM_ID]) {
                    RECORDS.push({
                        realm,
                        client: level === 1 ? SUBJECT_ID : undefined,
                        data: {
                            attributes: {
                                team,
                                level,
                                realm: name,
                            },
                        },
                    });
                }
            }
        }
    }

    it('over random definitions, grants, identities and requests', async () => {
        const random = createRandom(141);
        const pick = <T>(list: readonly T[]) : T => list[Math.floor(random() * list.length)]!;
        const tree = (depth: number) : AnyPolicy => (depth === 0 || random() < 0.7 ?
            pick(LEAVES) :
            {
                type: 'composite',
                decisionStrategy: pick(STRATEGIES),
                invert: random() < 0.2,
                children: [tree(depth - 1), tree(depth - 1)],
            });
        const some = (max: number) => Array.from({ length: Math.floor(random() * (max + 1)) }, () => tree(2));

        const accepted = { own: 0, owned: 0 };
        let passed = 0;

        for (let i = 0; i < 1500; i++) {
            const identity = pick(IDENTITIES);
            const isOwned = random() < 0.4;
            const permission = { name: 'post_update', decisionStrategy: random() < 0.7 ? undefined : pick(STRATEGIES) };
            const creator : ApiTokenCreator = {
                identity,
                snapshot: {
                    definitions: [{ permission, policies: [...(random() < 0.9 ? [SYSTEM_DEFAULT] : []), ...some(1)] }],
                    grants: Array.from({ length: 1 + Math.floor(random() * 2) }, () => ({
                        permission,
                        realmScope: pick(SCOPES),
                        policies: some(2),
                    })),
                },
            };
            const target = isOwned ? { isOwned } : pick([{}, {}, { realmId: REALM_ID_OTHER }, { realmId: REALM_ID, realmName: 'two' }]);
            const service = new ApiTokenService({ repository: new MemoryApiTokenRepository(), prefix: 'app' });
            const restrictions = [
                ...creator.snapshot.definitions[0]!.policies!.slice(1),
                ...creator.snapshot.grants!.flatMap((entry) => entry.policies!),
            ];
            const requests = [
                // what the creator is told it may pass on
                await service.getDelegableGrants(creator, target),
                // what it holds, taken as it stands
                creator.snapshot.grants!,
                // some of it, reaching anywhere
                [{
                    permission: { ...permission, decisionStrategy: pick(STRATEGIES) },
                    realmScope: pick(SCOPES),
                    policies: restrictions.filter(() => random() < 0.6),
                }],
            ];
            const evaluator = await createAuthorizationSnapshotEvaluator(creator);

            for (const [index, grants] of requests.entries()) {
                let token : ApiTokenActor;

                try {
                    const result = await service.create({
                        name: `${index}`,
                        grants,
                        ...target,
                    }, creator);

                    token = await createApiTokenActor(result.token);
                } catch {
                    continue;
                }

                accepted[isOwned ? 'owned' : 'own']++;

                for (const record of RECORDS) {
                    const check = { name: 'post_update', ...record };

                    if (await reachesRecord(token.permissionEvaluator, check)) {
                        passed++;
                        expect(
                            await reachesRecord(evaluator, check),
                            JSON.stringify({
                                creator,
                                target,
                                grants,
                                record,
                            }),
                        ).toBe(true);
                    }
                }
            }
        }

        // the rule must accept enough for the test to say anything
        expect(accepted.own).toBeGreaterThan(300);
        expect(accepted.owned).toBeGreaterThan(300);
        expect(passed).toBeGreaterThan(3000);
    }, 120_000);
});
