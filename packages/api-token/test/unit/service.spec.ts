/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createHash } from 'node:crypto';
import type { AuthorizationGrant, AuthorizationSnapshot } from '@authup/access';
import { defineQuery, eq, or } from '@rapiq/core';
import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type {
    ApiToken,
    ApiTokenCreateInput,
    ApiTokenCreator,
    ApiTokenServiceOptions,
} from '../../src/index.ts';
import {
    ApiTokenError,
    ApiTokenService,
} from '../../src/index.ts';
import {
    REALM_ID,
    SYSTEM_DEFAULT,
    USER,
    createLogin,
} from '../utils/creator.ts';
import { createRepository } from '../utils/repository.ts';

const NOW = 1_000_000;
const CREATOR = {
    creatorType: USER.type,
    creatorId: USER.id,
    creatorRealmId: USER.realmId,
    creatorRealmName: USER.realmName,
    creatorName: 'Admin',
};

async function setup(options: Partial<ApiTokenServiceOptions> = {}) {
    const clock = { now: NOW };
    const repository = createRepository();
    const service = new ApiTokenService({
        repository,
        prefix: 'app',
        resolveCreatorSnapshot: 'unchecked',
        clock: { now: () => clock.now },
        ...options,
    });
    const creator = { ...await createLogin({ grants: [{ name: 'post_update', realm_scope: 'any' }] }), name: 'Admin' };
    const create = (input: Partial<ApiTokenCreateInput> = {}, by: ApiTokenCreator = creator) => service.create({
        name: 'ci',
        grants: [{ permission: { name: 'post_update' } }],
        ...input,
    }, by);

    return {
        clock,
        repository,
        service,
        creator,
        create,
    };
}

describe('the repository', () => {
    it('is read by id, listed the oldest first and never written back after a removal', async () => {
        const {
            clock,
            repository,
            service,
            create,
        } = await setup();

        clock.now = NOW + 1;

        const { token: second, value } = await create({ name: 'second' });

        clock.now = NOW;

        const { token: first } = await create({ name: 'first' });

        expect((await service.getMany()).data).toEqual([first, second]);
        expect(await service.getOne(first.id)).toEqual(first);

        const find = repository.findOneBy.bind(repository);

        vi.spyOn(repository, 'findOneBy').mockImplementationOnce(async (where) => {
            const record = await find(where);

            expect(await service.revoke(second.id)).toBe(true);

            return record;
        });
        await service.verify(value);

        expect(await service.revoke(second.id)).toBe(false);
        expect(await service.getOne(second.id)).toBeUndefined();
        expect((await service.getMany()).data).toEqual([first]);
    });
});

describe('getMany', () => {
    it('sorts before it pages, the oldest first unless asked otherwise', async () => {
        const {
            clock,
            service,
            create,
        } = await setup();

        for (const [index, name] of ['third', 'first', 'second'].entries()) {
            clock.now = NOW + [2, 0, 1][index]!;
            await create({ name });
        }

        const { data, meta } = await service.getMany({ pagination: { limit: 2 } });

        expect(data.map((token) => token.name)).toEqual(['first', 'second']);
        expect(meta.total).toBe(3);

        const latest = await service.getMany(defineQuery<ApiToken>({ sorts: '-createdAt', pagination: { limit: 2 } }));

        expect(latest.data.map((token) => token.name)).toEqual(['third', 'second']);
    });

    it('finds the tokens of a creator, whole', async () => {
        const {
            service,
            creator,
            create,
        } = await setup();
        const { token } = await create();

        await create({}, { ...creator, identity: { ...USER, id: REALM_ID } });

        const find = (query: any) => service.getMany(defineQuery<ApiToken>(query));

        expect((await find({ filters: { creatorId: USER.id }, fields: ['name'] })).data).toEqual([token]);

        for (const query of [
            { filters: { hash: 'a' } },
            { filters: or(eq('name', 'ci'), eq('hash', 'a')) },
            { sorts: 'hash' },
        ]) {
            await expect(find(query)).rejects.toMatchObject({ code: 'bad_request' });
            await expect(service.getMany(query as any)).rejects.toMatchObject({ code: 'bad_request' });
        }
    });

    it('answers neither the hash nor a null', async () => {
        const {
            service,
            repository,
            create,
        } = await setup();
        const { token } = await create();
        const record = { ...await repository.findOneById(token.id), expiresAt: null } as any;

        vi.spyOn(repository, 'findMany').mockResolvedValue({ data: [record], meta: { total: 1 } });
        vi.spyOn(repository, 'findOneById').mockResolvedValue(record);

        expect((await service.getMany()).data).toStrictEqual([token]);
        expect(await service.getOne(token.id)).toStrictEqual(token);
    });
});

describe('create', () => {
    it('answers the token and its value once', async () => {
        const {
            service,
            repository,
            create,
        } = await setup();
        const { token, value } = await create({ name: ' ci ', expiresAt: NOW + 1 });

        expect(value).toMatch(/^app_[A-Za-z0-9_-]{43}$/);
        expect(token).toEqual({
            id: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-7/),
            name: 'ci',
            grants: [{
                permission: {
                    name: 'post_update',
                    realmId: null,
                    clientId: null,
                },
                realmScope: 'own',
                policies: [],
            }],
            actsAsCreator: false,
            expiresAt: NOW + 1,
            createdAt: NOW,
            ...CREATOR,
        });

        const hash = createHash('sha256').update(value).digest('hex');

        expect(await repository.findOneBy({ hash })).toEqual({ ...token, hash });
        expect(JSON.stringify(await repository.findManyBy({}))).not.toContain(value.slice(4));
        expect((await service.getMany()).data).toEqual([token]);
        expect(await service.getOne(token.id)).toEqual(token);
    });

    it('stores what survives JSON', async () => {
        const { create } = await setup();
        const { token } = await create({ grants: [{ permission: { name: 'post_update' }, policies: [{ type: 'date', end: new Date(5_000) }] }] });

        expect(JSON.parse(JSON.stringify(token))).toEqual(token);
        expect(token.grants[0]!.policies).toMatchObject([{ end: 5_000 }]);
    });

    it.each([
        ['no name', { name: '  ' }],
        ['a long name', { name: 'a'.repeat(129) }],
        ['no grants', { grants: [] }],
        ['no grant', { grants: [{ name: 'post_update' }] as any }],
        ['an unknown policy', { grants: [{ permission: { name: 'post_update' }, policies: [{ type: 'custom' }] }] }],
        ['an expiry now', { expiresAt: NOW }],
        ['an unreadable expiry', { expiresAt: NaN }],
        ['an expiry of another type', { expiresAt: '2999-01-01' as any }],
    ])('refuses %s', async (_name, input) => {
        const { service, create } = await setup();

        await expect(create(input)).rejects.toThrow();
        expect((await service.getMany()).data).toEqual([]);
    });

    it('takes a name twice: two people may both have a laptop', async () => {
        const { service, create } = await setup();

        await create();
        await create();
        expect((await service.getMany()).data).toHaveLength(2);
    });

    it('reads its input once', async () => {
        const { service, creator } = await setup();
        const input : Partial<ApiTokenCreateInput> = {};
        const reads : string[] = [];

        for (const [key, value] of Object.entries({ actsAsCreator: true, expiresAt: NOW + 1 })) {
            Object.defineProperty(input, key, {
                enumerable: true,
                get: () => {
                    reads.push(key);

                    return value;
                },
            });
        }

        Object.assign(input, { name: 'ci', grants: [{ permission: { name: 'post_update' } }] });
        await service.create(input as ApiTokenCreateInput, creator);
        expect(reads.toSorted()).toEqual(['actsAsCreator', 'expiresAt']);
    });
});

describe('verify', () => {
    it('leaves a value of another authenticator alone, without a read', async () => {
        const { service, repository } = await setup();
        const read = vi.spyOn(repository, 'findOneBy');

        for (const value of ['', 'app', 'other_value', 'APP_value', 'xapp_value', 'eyJhbGciOi.x.y']) {
            expect(await service.verify(value)).toBeUndefined();
        }

        expect(read).not.toHaveBeenCalled();
    });

    it('leaves what is no text alone', async () => {
        const { service } = await setup();

        for (const value of [undefined, null, 1, {}]) {
            expect(await service.verify(value as string)).toBeUndefined();
        }
    });

    it('counts null as absent', async () => {
        const {
            service,
            repository,
            create,
        } = await setup();
        const { token, value } = await create();
        const find = repository.findOneBy.bind(repository);

        vi.spyOn(repository, 'findOneBy').mockImplementation(async (where) => ({
            expiresAt: null,
            lastUsedAt: null,
            ...await find(where),
        }) as any);

        const actor = await service.verify(value);

        expect(actor!.token).toEqual({
            id: token.id,
            name: 'ci',
            isStatic: false,
        });
        expect(actor!.identity).toMatchObject({ type: 'apiToken', id: token.id });
    });

    it('answers the actor, naming the token', async () => {
        const { service, create } = await setup();
        const { token, value } = await create({ expiresAt: NOW + 1 });
        const actor = (await service.verify(value))!;

        expect(actor.token).toEqual({
            id: token.id,
            name: 'ci',
            isStatic: false,
            expiresAt: NOW + 1,
        });
        expect(actor.identity).toEqual({
            type: 'apiToken',
            id: token.id,
            realmId: REALM_ID,
            realmName: 'one',
        });
        expect(await actor.grants()).toEqual(token.grants);
        await expect(actor.permissionEvaluator.evaluate({ name: 'post_update' })).resolves.toBeUndefined();
    });

    it('refuses an unknown and a revoked value, naming neither it nor its hash', async () => {
        const { service, create } = await setup();
        const { token, value } = await create();

        expect(await service.revoke(token.id)).toBe(true);
        expect(await service.revoke(token.id)).toBe(false);

        for (const input of ['app_unknown', value]) {
            const error = await service.verify(input).catch((e: unknown) => e) as ApiTokenError;
            const text = JSON.stringify([error, error.message, error.stack]);

            expect(error).toBeInstanceOf(ApiTokenError);
            expect(error.code).toBe('invalid_token');
            expect(text).not.toContain(input);
            expect(text).not.toContain(createHash('sha256').update(input).digest('hex'));
        }
    });

    it('expires exactly at expiresAt', async () => {
        const {
            service,
            clock,
            create,
        } = await setup();
        const { value } = await create({ expiresAt: NOW + 10 });

        clock.now = NOW + 9;
        await expect(service.verify(value)).resolves.toBeDefined();
        clock.now = NOW + 10;
        await expect(service.verify(value)).rejects.toMatchObject({ code: 'expired_token' });
    });

    it('notes the last use at most once a minute', async () => {
        const {
            service,
            repository,
            clock,
            create,
        } = await setup();
        const { token, value } = await create();
        const write = vi.spyOn(repository, 'updateById');

        await service.verify(value);
        await service.verify(value);
        expect(write).toHaveBeenCalledTimes(1);
        expect(await service.getOne(token.id)).toMatchObject({ lastUsedAt: NOW });

        clock.now = NOW + 59_999;
        await service.verify(value);
        expect(write).toHaveBeenCalledTimes(1);

        clock.now = NOW + 60_000;
        await service.verify(value);
        expect(write).toHaveBeenCalledTimes(2);
        expect(await service.getOne(token.id)).toMatchObject({ lastUsedAt: NOW + 60_000 });
    });

    it('neither waits for nor fails with the write of the last use', async () => {
        const onError = vi.fn(() => {
            throw new Error('no log either');
        });
        const {
            service,
            repository,
            create,
        } = await setup({ onError });
        const { value } = await create();
        const write = vi.spyOn(repository, 'updateById');

        write.mockImplementationOnce(() => {
            throw new Error('down');
        });
        await expect(service.verify(value)).resolves.toBeDefined();
        await new Promise(setImmediate);

        write.mockImplementationOnce(() => Promise.reject(new Error('down')));
        await expect(service.verify(value)).resolves.toBeDefined();
        await new Promise(setImmediate);

        write.mockImplementationOnce(() => new Promise(() => {}));
        await expect(service.verify(value)).resolves.toBeDefined();
        expect(write).toHaveBeenCalledTimes(3);
        expect(onError.mock.calls).toEqual([[new Error('down')], [new Error('down')]]);
    });
});

describe('the creator a token acts as', () => {
    it('is asked for on every verification, with the signal of the caller', async () => {
        const { creator } = await setup();
        const resolveCreatorSnapshot = vi.fn(() => creator.snapshot);
        const { service, create } = await setup({ resolveCreatorSnapshot });
        const { token, value } = await create({ actsAsCreator: true });
        const { signal } = new AbortController();

        expect(token).toMatchObject({ actsAsCreator: true, ...CREATOR });
        await service.verify(value, signal);
        await expect(service.verify(value, signal)).resolves.toMatchObject({ identity: USER });
        expect(resolveCreatorSnapshot.mock.calls).toEqual([[USER, signal], [USER, signal]]);
    });

    it('takes the grants the creator lost from the token, and gives them back', async () => {
        const held = (grants: AuthorizationGrant[], definition?: Record<string, any>[]) => createLogin({ grants, definition });
        const update = { name: 'post_update', realm_scope: 'any' } as const;
        const read = { name: 'post_read', realm_scope: 'any' } as const;
        const creator = await held([update, read]);
        let { snapshot } = creator;
        const { service } = await setup({ resolveCreatorSnapshot: async () => snapshot });
        const { value } = await service.create({
            name: 'ci',
            actsAsCreator: true,
            grants: [
                { permission: { name: 'post_update' }, realmScope: 'any' },
                { permission: { name: 'post_read' } },
            ],
        }, creator);
        const names = async () => (await (await service.verify(value))!.grants()).map((grant) => grant.permission.name);

        expect(await names()).toEqual(['post_update', 'post_read']);

        for (const [grants, definition, expected] of [
            [[read], undefined, ['post_read']],
            [[{ ...update, realm_scope: 'own' }, read], undefined, ['post_read']],
            [[update, read], [SYSTEM_DEFAULT, { type: 'attributes', query: { team: 'a' } }], []],
            [[], undefined, []],
        ] as [AuthorizationGrant[], Record<string, any>[] | undefined, string[]][]) {
            ({ snapshot } = await held(grants, definition));
            expect(await names()).toEqual(expected);
        }

        const actor = (await service.verify(value))!;

        await expect(actor.permissionEvaluator.evaluate({ name: 'post_update' })).rejects.toThrow();
        ({ snapshot } = creator);
        expect(await names()).toEqual(['post_update', 'post_read']);
    });

    it.each([null, undefined])('refuses the token when the answer is %s', async (answer) => {
        const {
            service,
            repository,
            create,
        } = await setup({ resolveCreatorSnapshot: async () => answer });
        const write = vi.spyOn(repository, 'updateById');
        const { value } = await create({ actsAsCreator: true });

        await expect(service.verify(value)).rejects.toMatchObject({ code: 'inactive_token' });
        expect(write).not.toHaveBeenCalled();
    });

    it('refuses with an error of its own when there is no answer', async () => {
        const cause = new Error('down');

        for (const resolveCreatorSnapshot of [() => Promise.reject(cause), () => {
            throw cause;
        }]) {
            const { service, create } = await setup({ resolveCreatorSnapshot });
            const { value } = await create({ actsAsCreator: true });

            await expect(service.verify(value)).rejects.toMatchObject({ code: 'upstream_error', cause });
        }

        // no snapshot either
        const { service, create } = await setup({ resolveCreatorSnapshot: () => true as any });
        const { value } = await create({ actsAsCreator: true });

        await expect(service.verify(value)).rejects.toMatchObject({ code: 'upstream_error' });
    });

    it('ends with the request, whoever the token acts as', async () => {
        for (const actsAsCreator of [false, true]) {
            const {
                service,
                repository,
                create,
            } = await setup({ resolveCreatorSnapshot: 'unchecked' });
            const { token: { id }, value } = await create({ actsAsCreator });
            const write = vi.spyOn(repository, 'updateById');
            const read = vi.spyOn(repository, 'findOneBy');

            for (const answer of [() => repository.findOneById(id), async () => null]) {
                const controller = new AbortController();

                read.mockImplementationOnce(async () => {
                    controller.abort(new Error('gone'));

                    return answer();
                });
                await expect(service.verify(value, controller.signal)).rejects.toThrow('gone');
            }

            expect(write).not.toHaveBeenCalled();
        }
    });

    it('leaves no rejection behind when the storage throws at once', async () => {
        const {
            service,
            repository,
            create,
        } = await setup();
        const { value } = await create();
        const controller = new AbortController();
        const unhandled = vi.fn();

        vi.spyOn(repository, 'findOneBy').mockImplementationOnce(() => {
            controller.abort(new Error('gone'));

            throw new Error('closed');
        });
        process.on('unhandledRejection', unhandled);

        try {
            await expect(service.verify(value, controller.signal)).rejects.toThrow('gone');
            await new Promise((resolve) => {
                setImmediate(resolve);
            });
        } finally {
            process.off('unhandledRejection', unhandled);
        }

        expect(unhandled).not.toHaveBeenCalled();
    });

    it('ends with the request while the storage hangs', async () => {
        const {
            service,
            repository,
            create,
        } = await setup();
        const { value } = await create();
        const read = vi.spyOn(repository, 'findOneBy').mockReturnValueOnce(new Promise(() => {}));
        const controller = new AbortController();
        const pending = service.verify(value, controller.signal);

        await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(1));
        controller.abort(new Error('gone'));
        await expect(pending).rejects.toThrow('gone');
    });

    it('takes the last use after the creator was resolved, which may take long', async () => {
        const { creator: { snapshot } } = await setup();
        const slow = Promise.withResolvers<AuthorizationSnapshot>();
        const resolveCreatorSnapshot = vi.fn<() => Promise<AuthorizationSnapshot>>().mockReturnValueOnce(slow.promise).mockResolvedValue(snapshot);
        const {
            clock,
            service,
            create,
        } = await setup({ resolveCreatorSnapshot });
        const { token, value } = await create({ actsAsCreator: true });
        const first = service.verify(value);

        await vi.waitFor(() => expect(resolveCreatorSnapshot).toHaveBeenCalledTimes(1));
        clock.now = NOW + 300_000;
        await service.verify(value);
        slow.resolve(snapshot);
        await first;

        expect(await service.getOne(token.id)).toMatchObject({ lastUsedAt: NOW + 300_000 });
    });

    it('is not waited for once the request is gone', async () => {
        const resolveCreatorSnapshot = vi.fn(() => new Promise<AuthorizationSnapshot>(() => {}));
        const {
            service,
            repository,
            create,
        } = await setup({ resolveCreatorSnapshot });
        const { token: { id }, value } = await create({ actsAsCreator: true });
        const read = vi.spyOn(repository, 'findOneBy');
        const controller = new AbortController();
        const pending = service.verify(value, controller.signal);

        await vi.waitFor(() => expect(resolveCreatorSnapshot).toHaveBeenCalledTimes(1));
        controller.abort(new Error('gone'));
        await expect(pending).rejects.toThrow('gone');

        // before: neither read nor asked
        await expect(service.verify(value, controller.signal)).rejects.toThrow('gone');
        expect(read).toHaveBeenCalledTimes(1);

        // during the read
        const late = new AbortController();

        read.mockImplementationOnce(async () => {
            late.abort(new Error('late'));

            return repository.findOneById(id);
        });
        await expect(service.verify(value, late.signal)).rejects.toThrow('late');
        expect(resolveCreatorSnapshot).toHaveBeenCalledTimes(1);
    });

    it('is never lost: what a storage drops refuses the token', async () => {
        const client = {
            ...USER,
            type: 'client',
            clientId: USER.id,
        };

        for (const identity of [USER, client]) {
            const { creator: { snapshot } } = await setup();
            const resolveCreatorSnapshot = vi.fn(() => snapshot);
            const {
                service,
                repository,
                creator,
                create,
            } = await setup({ resolveCreatorSnapshot });
            const { value } = await create({ actsAsCreator: true }, { ...creator, identity });
            const [record] = await repository.findManyBy({});
            const read = vi.spyOn(repository, 'findOneBy');

            for (const change of [
                { creatorId: null },
                { creatorId: undefined },
                { creatorId: 'anna' },
                { creatorType: null },
                { creatorType: undefined },
                { creatorType: 'apiToken' },
                { creatorRealmId: 'one' },
                { actsAsCreator: null },
                { actsAsCreator: undefined },
                { actsAsCreator: 1 },
                { actsAsCreator: 0 },
                { actsAsCreator: 'true' },
                { actsAsCreator: false, creatorId: null },
            ]) {
                read.mockResolvedValueOnce({ ...record!, ...change } as any);
                await expect(service.verify(value), JSON.stringify(change)).rejects.toMatchObject({ code: 'invalid_token' });
            }

            expect(resolveCreatorSnapshot).not.toHaveBeenCalled();
            await expect(service.verify(value)).resolves.toMatchObject({ identity });
        }
    });

    it('needs a decision of the app', async () => {
        const decided = await setup({ resolveCreatorSnapshot: 'unchecked' });
        const { value } = await decided.create({ actsAsCreator: true });

        await expect(decided.service.verify(value)).resolves.toMatchObject({ identity: USER });

        for (const resolveCreatorSnapshot of [undefined, null, false, true] as any[]) {
            const { service, create } = await setup({ resolveCreatorSnapshot, repository: decided.repository });

            await expect(create({ actsAsCreator: true })).rejects.toThrow('resolveCreatorSnapshot');
            await expect(service.verify(value)).rejects.toMatchObject({ code: 'inactive_token' });
            await expect(create()).resolves.toBeDefined();
        }
    });

    it('is not asked for where there is none', async () => {
        const resolveCreatorSnapshot = vi.fn(() => null);
        const { service, create } = await setup({ resolveCreatorSnapshot });

        await expect(service.verify((await create()).value)).resolves.toBeDefined();
        await expect(service.verify('app_unknown')).rejects.toMatchObject({ code: 'invalid_token' });
        expect(resolveCreatorSnapshot).not.toHaveBeenCalled();
    });
});

it.each(['', 'a_', '_a', 'a_b', 'a-', 'a b', 'a.b'])('refuses the prefix "%s"', async (prefix) => {
    await expect(setup({ prefix })).rejects.toThrow('prefix');
});

describe('the limits of a token', () => {
    const permission = { name: 'post_update' };
    const attributes = (query: Record<string, any>) => ({ type: 'attributes', query });
    const nest = (depth: number) => {
        let policy : Record<string, any> = attributes({ a: 1 });

        for (let i = 0; i < depth; i++) {
            policy = { type: 'composite', children: [policy] };
        }

        return policy;
    };

    it.each([
        ['many grants', Array.from({ length: 201 }, () => ({ permission }))],
        ['long text', [{ permission, policies: [attributes({ a: 'a'.repeat(50_000) })] }]],
        ['many members', [{ permission, policies: [attributes({ a: { $in: Array.from({ length: 50_000 }, () => 1) } })] }]],
        ['nested policies', [{ permission, policies: [nest(15)] }]],
        ['deeply nested policies', [{ permission, policies: [nest(100_000)] }]],
    ])('refuses %s', async (_name, grants) => {
        const { create } = await setup();

        await expect(create({ grants: grants as any })).rejects.toMatchObject({ code: 'bad_request' });
    });

    it('refuses what contains itself', async () => {
        const { create } = await setup();
        const policy : Record<string, any> = { type: 'composite', children: [] };

        policy.children.push(policy, policy);
        await expect(create({ grants: [{ permission, policies: [policy as any] }] })).rejects.toMatchObject({ code: 'bad_request' });
    });

    it('takes what an app needs', async () => {
        const { create } = await setup();
        const many = Array.from({ length: 200 }, (_, index) => ({ permission, policies: [attributes({ team: index })] }));

        await expect(create({ grants: many })).resolves.toBeDefined();
        await expect(create({ grants: [{ permission, policies: [nest(13) as any] }] })).resolves.toBeDefined();
    });

    it('takes a pattern only as the creator is bound by it', async () => {
        const held = attributes({ title: { $regex: '/^a/i' } });
        const { service } = await setup();
        const creator = await createLogin({
            policies: { held },
            grants: [{ name: 'post_update', policies: ['held'] }, { name: 'post_read' }],
        });
        const create = (name: string, ...policies: any[]) => service.create({ name: 'ci', grants: [{ permission: { name }, policies }] }, creator);
        const slow = attributes({ title: { $regex: '/^(a+)+$/' } });

        await expect(create('post_update', held)).resolves.toBeDefined();
        await expect(create('post_update', attributes({ title: { $regex: /^a/i } }))).resolves.toBeDefined();

        const foreign = [
            slow,
            attributes({ $or: [{ title: { $regex: 'a' } }] }),
            {
                type: 'composite',
                decisionStrategy: 'affirmative',
                children: [slow, held],
            },
        ];

        for (const policy of foreign) {
            await expect(create('post_read', policy)).rejects.toThrow('$regex');
            await expect(create('post_update', held, policy)).rejects.toThrow('$regex');
        }
    });
});
