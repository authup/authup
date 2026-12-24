/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IdentityProviderAccount, LdapIdentityProvider, User } from '@authup/core-kit';
import { IdentityProviderProtocol } from '@authup/core-kit';
import { EntityCredentialsInvalidError, ValidationError } from '@authup/errors';
import { createNoopLogger } from '@authup/server-kit';
import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { IIdentityProviderRepository } from '../../../../../src/core/entities/index.ts';
import type { IIdentityProviderAccountManager } from '../../../../../src/core/identity/provider/account/index.ts';
import { IdentityProviderLdapCollectionAuthenticator } from '../../../../../src/core/identity/provider/authentication/protocols/ldap/collection.ts';
import { IdentityProviderLdapAuthenticator } from '../../../../../src/core/identity/provider/authentication/protocols/ldap/module.ts';
import type { ILdapClient, ILdapClientFactory } from '../../../../../src/core/ldap/index.ts';

function createProvider(id: string, enabled = true) : LdapIdentityProvider {
    return {
        id,
        enabled,
        protocol: IdentityProviderProtocol.LDAP,
        url: 'ldap://localhost',
        baseDn: 'dc=example,dc=com',
    } as LdapIdentityProvider;
}

function createContext(providers: LdapIdentityProvider[]) {
    const user = { id: 'user' } as User;
    const entry = { dn: 'cn=alice,dc=example,dc=com', cn: 'alice' };
    const client = {
        connected: true,
        connect: vi.fn(),
        bind: vi.fn(),
        unbind: vi.fn(),
        add: vi.fn(),
        del: vi.fn(),
        search: vi.fn().mockResolvedValueOnce([entry]).mockResolvedValue([]),
        resolveDn: (...input: string[]) => input.find((el) => !!el),
        isDn: () => true,
    } satisfies ILdapClient;
    const clientFactory = { create: vi.fn(() => client) } satisfies ILdapClientFactory;
    const accountManager = {
        save: vi.fn().mockResolvedValue({ user } as IdentityProviderAccount),
        link: vi.fn(),
    } satisfies IIdentityProviderAccountManager;
    const repository = { findByProtocol: vi.fn().mockResolvedValue(providers) } as unknown as IIdentityProviderRepository;

    return {
        user,
        client,
        clientFactory,
        accountManager,
        repository,
    };
}

describe('core/identity/provider/ldap-authentication', () => {
    it('rejects a disabled single provider without binding or mutating an account', async () => {
        const provider = createProvider('disabled', false);
        const ctx = createContext([provider]);
        const authenticator = new IdentityProviderLdapAuthenticator({ ...ctx, provider });

        await expect(authenticator.authenticate('alice', 'password')).rejects.toBeInstanceOf(EntityCredentialsInvalidError);
        expect(ctx.client.bind).not.toHaveBeenCalled();
        expect(ctx.client.search).not.toHaveBeenCalled();
        expect(ctx.client.unbind).not.toHaveBeenCalled();
        expect(ctx.accountManager.save).not.toHaveBeenCalled();
        expect(ctx.accountManager.link).not.toHaveBeenCalled();
    });

    it('authenticates and saves an account for an enabled single provider', async () => {
        const provider = createProvider('enabled');
        const ctx = createContext([provider]);
        const authenticator = new IdentityProviderLdapAuthenticator({ ...ctx, provider });

        await expect(authenticator.authenticate('alice', 'password')).resolves.toBe(ctx.user);
        expect(ctx.client.bind).toHaveBeenCalledWith('cn=alice,dc=example,dc=com', 'password');
        expect(ctx.accountManager.save).toHaveBeenCalledWith(expect.objectContaining({ provider }));
    });

    it('rejects a collection of disabled providers without creating clients or mutating accounts', async () => {
        const ctx = createContext([createProvider('disabled', false)]);
        const authenticator = new IdentityProviderLdapCollectionAuthenticator(ctx);

        await expect(authenticator.authenticate('alice', 'password')).rejects.toBeInstanceOf(EntityCredentialsInvalidError);
        expect(ctx.clientFactory.create).not.toHaveBeenCalled();
        expect(ctx.client.bind).not.toHaveBeenCalled();
        expect(ctx.accountManager.save).not.toHaveBeenCalled();
        expect(ctx.accountManager.link).not.toHaveBeenCalled();
    });

    it('skips disabled providers and authenticates with the next enabled provider', async () => {
        const enabled = createProvider('enabled');
        const ctx = createContext([createProvider('disabled', false), enabled]);
        const authenticator = new IdentityProviderLdapCollectionAuthenticator(ctx);

        await expect(authenticator.authenticate('alice', 'password', 'realm')).resolves.toBe(ctx.user);
        expect(ctx.repository.findByProtocol).toHaveBeenCalledWith(IdentityProviderProtocol.LDAP, { realmKey: 'realm' });
        expect(ctx.clientFactory.create).toHaveBeenCalledTimes(1);
        expect(ctx.accountManager.save).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ provider: enabled }));
    });

    it('continues to the next enabled provider when authentication fails', async () => {
        const enabled = createProvider('enabled');
        const ctx = createContext([createProvider('failed'), createProvider('disabled', false), enabled]);

        ctx.client.bind.mockRejectedValueOnce(new Error('LDAP bind failed'));

        const authenticator = new IdentityProviderLdapCollectionAuthenticator(ctx);

        await expect(authenticator.authenticate('alice', 'password')).resolves.toBe(ctx.user);
        expect(ctx.clientFactory.create).toHaveBeenCalledTimes(2);
        expect(ctx.accountManager.save).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ provider: enabled }));
    });

    it('answers a provider whose stored tls value is refused like a wrong password', async () => {
        const ctx = createContext([createProvider('refused')]);
        const logger = createNoopLogger();
        const warn = vi.spyOn(logger, 'warn');

        ctx.clientFactory.create.mockImplementationOnce(() => {
            throw new ValidationError('The tls options of the ldap connection are invalid.');
        });

        const refused = new IdentityProviderLdapCollectionAuthenticator({ ...ctx, logger });
        const refusal = await refused.safeAuthenticate('alice', 'password');

        const wrong = createContext([createProvider('wrong')]);

        wrong.client.bind.mockRejectedValue(new Error('LDAP bind failed'));

        const wrongPassword = await new IdentityProviderLdapCollectionAuthenticator(wrong).safeAuthenticate('alice', 'password');

        expect(refusal.success).toBe(false);
        expect(wrongPassword.success).toBe(false);
        expect(!refusal.success && refusal.error).toBeInstanceOf(EntityCredentialsInvalidError);
        expect(!refusal.success && refusal.error).toEqual(!wrongPassword.success && wrongPassword.error);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(ctx.accountManager.save).not.toHaveBeenCalled();
    });

    it('continues to the next enabled provider when a stored tls value is refused', async () => {
        const enabled = createProvider('enabled');
        const ctx = createContext([createProvider('refused'), enabled]);

        ctx.clientFactory.create.mockImplementationOnce(() => {
            throw new ValidationError('The tls options of the ldap connection are invalid.');
        });

        const authenticator = new IdentityProviderLdapCollectionAuthenticator(ctx);

        await expect(authenticator.authenticate('alice', 'password')).resolves.toBe(ctx.user);
        expect(ctx.accountManager.save).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ provider: enabled }));
    });

    it('unbinds once when the name lookup rejects', async () => {
        const provider = createProvider('enabled');
        const ctx = createContext([provider]);
        const failure = new Error('LDAP search failed');

        ctx.client.search.mockReset().mockRejectedValue(failure);

        const authenticator = new IdentityProviderLdapAuthenticator({ ...ctx, provider });

        await expect(authenticator.authenticate('alice', 'password')).rejects.toBe(failure);
        expect(ctx.client.unbind).toHaveBeenCalledTimes(1);
        expect(ctx.accountManager.save).not.toHaveBeenCalled();
    });

    it.each([
        ['a refused bind', (ctx: ReturnType<typeof createContext>) => ctx.client.bind.mockRejectedValue(new Error('LDAP bind failed'))],
        ['an unknown name', (ctx: ReturnType<typeof createContext>) => ctx.client.search.mockReset().mockResolvedValue([])],
        ['a successful login', () => undefined],
        ['an unbind that fails', (ctx: ReturnType<typeof createContext>) => ctx.client.unbind.mockRejectedValue(new Error('LDAP unbind failed'))],
    ])('unbinds exactly once after %s', async (_label, arrange) => {
        const provider = createProvider('enabled');
        const ctx = createContext([provider]);

        arrange(ctx);

        const authenticator = new IdentityProviderLdapAuthenticator({ ...ctx, provider });

        await authenticator.safeAuthenticate('alice', 'password');

        expect(ctx.client.unbind).toHaveBeenCalledTimes(1);
    });

    it('hands the provider timeout to the client', () => {
        const provider = { ...createProvider('enabled'), timeout: 1_500 };
        const ctx = createContext([provider]);
        const authenticator = new IdentityProviderLdapAuthenticator({ ...ctx, provider });

        expect(authenticator).toBeInstanceOf(IdentityProviderLdapAuthenticator);
        expect(ctx.clientFactory.create).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ timeout: 1_500 }));
    });
});
