/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    ActorIdentity,
    Grant,
} from '@authup/access';
import { createAuthorizationSnapshotEvaluator, reachesRecord } from '@authup/access';
import { describe, expect, it } from 'vitest';
import type { ApiTokenActor, ApiTokenCreateInput, ApiTokenCreator } from '../../src/index.ts';
import { ApiTokenService, MemoryApiTokenRepository, createStaticApiTokens } from '../../src/index.ts';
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
        isOwnerActive: false,
        undelegable,
    });

    return service.create({
        name: 'ci',
        grants: [grant()],
        ...input,
    }, creator)
        .then(async ({ value }) => (await service.verify(value))!);
}

async function accepts(creator: ApiTokenCreator, asked: Grant, target: Partial<ApiTokenCreateInput> = {}) : Promise<boolean> {
    try {
        await create(creator, { ...target, grants: [asked] });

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
            token: null,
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
            token: null,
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

    it('is ambiguous where the evaluator reads two spellings as one permission', async () => {
        const either = {
            type: 'composite',
            decisionStrategy: 'affirmative',
            children: [TEAM_A, LEVEL],
        };

        for (const [first, second] of [
            [{ name: 'post_update', realmId: null }, { name: 'post_update', realmId: '' }],
            [{ name: 'a\uD800' }, { name: 'a\uD801' }],
        ] as const) {
            const creator : ApiTokenCreator = {
                identity: USER,
                token: null,
                snapshot: {
                    definitions: [
                        { permission: first, policies: [SYSTEM_DEFAULT] },
                        { permission: { ...second, decisionStrategy: 'affirmative' }, policies: [SYSTEM_DEFAULT] },
                    ],
                    grants: [{
                        permission: second,
                        realmScope: 'any',
                        policies: [TEAM_A, LEVEL],
                    }],
                },
            };

            expect(await accepts(creator, {
                permission: second,
                realmScope: 'any',
                policies: [either],
            })).toBe(false);
        }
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
            expect(await accepts({
                identity: USER,
                token: null,
                snapshot: { definitions, grants: held },
            }, grant())).toBe(false);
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

describe('realms and clients', () => {
    it('takes the realm of the creator, whatever the input claims', async () => {
        const creator = await createLogin({ grants: [{ name: 'post_update' }] });

        const claim : Record<string, any> = { realmId: REALM_ID_OTHER, realmName: 'two' };

        expect((await create(creator, claim)).identity).toMatchObject({ realmId: REALM_ID, realmName: 'one' });
    });

    it('passes on a policy that compares the realm', async () => {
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
        expect(owned.token).toEqual({
            id: expect.any(String),
            name: 'ci',
            isStatic: false,
        });
        expect(other.identity).toMatchObject({ type: 'apiToken', id: other.token.id });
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
});

describe('who creates', () => {
    const login = () => createLogin({ grants: [{ name: 'post_update', realm_scope: 'any' }] });
    const refusal = async (creator: ApiTokenCreator, isOwned = false) => {
        const service = new ApiTokenService({ repository: new MemoryApiTokenRepository(), prefix: 'app' });

        await expect(create(creator, { isOwned })).rejects.toMatchObject({ code: 'bad_request' });
        await expect(service.getDelegableGrants(creator, { isOwned })).rejects.toMatchObject({ code: 'bad_request' });

        return true;
    };

    it('is no stored token, for itself or as its owner', async () => {
        const creator = await login();

        for (const isOwned of [false, true]) {
            const token = await create(creator, { isOwned });

            expect(await refusal(token)).toBe(true);
            expect(await refusal(token, true)).toBe(true);
            // the marker forgotten
            expect(await refusal({ identity: token.identity, snapshot: token.snapshot } as ApiTokenCreator)).toBe(true);
        }

        const { identity, snapshot } = await create(creator, {});

        expect(await refusal({
            identity,
            snapshot,
            token: null,
        })).toBe(true);
    });

    it('is a token of the configuration, though not as an owner', async () => {
        const value = 'a-value-of-the-configuration';
        const find = await createStaticApiTokens([{
            name: 'admin',
            value,
            grants: [grant({ realmScope: 'any', policies: [TEAM_A] })],
        }]);
        const creator = (await find(value))!;

        expect(await accepts(creator, grant({ realmScope: 'any', policies: [TEAM_A] }))).toBe(true);
        expect(await accepts(creator, grant({ policies: [LEVEL, TEAM_A] }))).toBe(true);
        expect(await accepts(creator, grant())).toBe(false);
        expect(await refusal(creator, true)).toBe(true);
    });

    it('is a user or client the evaluator reads', async () => {
        const creator = await login();

        expect(await refusal({ ...creator, identity: { ...USER, type: 'role' } })).toBe(true);
        // the evaluator denies these everything
        await expect(create({ ...creator, identity: { ...USER, id: 'anna' } }, {})).rejects.toHaveProperty('issues');
        await expect(create({ ...creator, identity: { ...USER, clientId: 'web' } }, {})).rejects.toHaveProperty('issues');
    });
});
