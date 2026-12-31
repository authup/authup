/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createHash } from 'node:crypto';
import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { ApiTokenCreateInput, ApiTokenCreator, ApiTokenServiceOptions  } from '../../src/index.ts';
import {
    ApiTokenError,
    ApiTokenService,
    MemoryApiTokenRepository,
    createApiTokenActor,
} from '../../src/index.ts';
import { REALM_ID, USER, createLogin } from '../utils/creator.ts';

const NOW = 1_000_000;

async function setup(options: Partial<ApiTokenServiceOptions> = {}) {
    const clock = { now: NOW };
    const repository = new MemoryApiTokenRepository();
    const service = new ApiTokenService({
        repository,
        prefix: 'app',
        now: () => clock.now,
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
            realmId: REALM_ID,
            realmName: 'one',
            expiresAt: NOW + 1,
            createdAt: NOW,
            createdBy: {
                type: 'user',
                id: USER.id,
                name: 'Admin',
            },
        });

        const hash = createHash('sha256').update(value).digest('hex');

        expect(await repository.findOneByHash(hash)).toEqual({ ...token, hash });
        expect(JSON.stringify(await repository.findMany())).not.toContain(value.slice(4));
        expect(await service.getMany()).toEqual([token]);
        expect(await service.getOne(token.id)).toEqual(token);
    });

    it('stores what survives JSON', async () => {
        const { create } = await setup();
        const { token } = await create({
            grants: [{
                permission: { name: 'post_update' },
                policies: [{ type: 'date', end: new Date(5_000) }, { type: 'attributes', query: { name: { $regex: /^a/i } } }],
            }],
        });

        expect(JSON.parse(JSON.stringify(token))).toEqual(token);
        expect(token.grants[0]!.policies).toMatchObject([{ end: 5_000 }, { query: { name: { $regex: '/^a/i' } } }]);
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
        ['a realm that is no id', { realmId: 'one' }],
    ])('refuses %s', async (_name, input) => {
        const { service, create } = await setup();

        await expect(create(input)).rejects.toThrow();
        expect(await service.getMany()).toEqual([]);
    });

    it('refuses a taken name', async () => {
        const { create } = await setup();

        await create();
        await expect(create()).rejects.toMatchObject({ code: 'entity_conflict' });
    });

    it('lets no token outlive the token creating it', async () => {
        const { create } = await setup();
        const { token } = await create({ expiresAt: NOW + 10 });
        const parent = await createApiTokenActor(token);

        await expect(create({ name: 'a' }, parent)).rejects.toThrow('expire');
        await expect(create({ name: 'a', expiresAt: NOW + 11 }, parent)).rejects.toThrow('expire');
        await expect(create({ name: 'a', expiresAt: NOW + 10 }, parent)).resolves.toBeDefined();
    });
});

describe('verify', () => {
    it('leaves a value of another authenticator alone, without a read', async () => {
        const { service, repository } = await setup();
        const read = vi.spyOn(repository, 'findOneByHash');

        for (const value of ['', 'app', 'other_value', 'APP_value', 'xapp_value', 'eyJhbGciOi.x.y']) {
            expect(await service.verify(value)).toBeUndefined();
        }

        expect(read).not.toHaveBeenCalled();
    });

    it('answers the token without its hash', async () => {
        const { service, create } = await setup();
        const { token, value } = await create();

        expect(await service.verify(value)).toEqual(token);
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
        const write = vi.spyOn(repository, 'setLastUsedAt');

        await Promise.all([service.verify(value), service.verify(value), service.verify(value)]);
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
        const {
            service,
            repository,
            create,
        } = await setup();
        const { value } = await create();
        const write = vi.spyOn(repository, 'setLastUsedAt');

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
    });
});

describe('the owner of a token', () => {
    it('is asked for on every verification, with the signal of the caller', async () => {
        const isOwnerActive = vi.fn(() => true);
        const { service, create } = await setup({ isOwnerActive });
        const { token, value } = await create({ isOwned: true });
        const { signal } = new AbortController();

        expect(token.owner).toEqual(USER);
        expect(token).not.toHaveProperty('realmId');
        await service.verify(value, signal);
        await expect(service.verify(value, signal)).resolves.toMatchObject({ owner: USER });
        expect(isOwnerActive.mock.calls).toEqual([[USER, signal], [USER, signal]]);
    });

    it.each([false, undefined, 'yes'])('refuses the token when the answer is %s', async (answer) => {
        const {
            service,
            repository,
            create,
        } = await setup({ isOwnerActive: async () => answer as boolean });
        const write = vi.spyOn(repository, 'setLastUsedAt');
        const { value } = await create({ isOwned: true });

        await expect(service.verify(value)).rejects.toMatchObject({ code: 'inactive_token' });
        expect(write).not.toHaveBeenCalled();
    });

    it('refuses with an error of its own when there is no answer', async () => {
        const cause = new Error('down');

        for (const isOwnerActive of [() => Promise.reject(cause), () => {
            throw cause;
        }]) {
            const { service, create } = await setup({ isOwnerActive });
            const { value } = await create({ isOwned: true });

            await expect(service.verify(value)).rejects.toMatchObject({ code: 'upstream_error', cause });
            await expect(service.verify(value, AbortSignal.abort(new Error('gone')))).rejects.toThrow('gone');
        }
    });

    it('is not asked for where there is none', async () => {
        const isOwnerActive = vi.fn(() => false);
        const { service, create } = await setup({ isOwnerActive });

        await expect(service.verify((await create()).value)).resolves.toBeDefined();
        await expect(service.verify('app_unknown')).rejects.toMatchObject({ code: 'invalid_token' });
        expect(isOwnerActive).not.toHaveBeenCalled();
    });
});

it.each(['', 'a_', '_a', 'a b', 'a.b'])('refuses the prefix "%s"', async (prefix) => {
    await expect(setup({ prefix })).rejects.toThrow('prefix');
});
