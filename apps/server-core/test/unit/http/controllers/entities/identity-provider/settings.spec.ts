/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { LdapIdentityProvider, OAuth2IdentityProvider } from '@authup/core-kit';
import { AttributeKind, AttributeValueType } from 'repoly';
import { IdentityProviderProtocol } from '@authup/core-kit';
import type { DataSource } from 'typeorm';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { IdentityProviderAttributeEntity } from '../../../../../../src/adapters/database/index.ts';
import { DatabaseInjectionKey } from '../../../../../../src/app/modules/database/index.ts';
import { IdentityInjectionKey } from '../../../../../../src/app/modules/identity/index.ts';
import { isRealmCipherBlob } from '../../../../../../src/core/index.ts';
import { createTestApplication } from '../../../../../app/index.ts';
import { createFakeLdapIdentityProvider, createFakeOAuth2IdentityProvider, expectClientError } from '../../../../../utils/index.ts';

const suite = createTestApplication();

describe('src/http/controllers/identity-provider (settings)', () => {
    let dataSource: DataSource;

    beforeAll(async () => {
        await suite.setup();

        dataSource = suite.container.resolve(DatabaseInjectionKey.DataSource);
    });

    afterAll(async () => {
        await suite.teardown();
    });

    async function rows(providerId: string): Promise<Record<string, string | null>> {
        const entities = await dataSource
            .getRepository(IdentityProviderAttributeEntity)
            .findBy({ providerId, kind: AttributeKind.INTERNAL });

        return Object.fromEntries(entities.map((row) => [row.name, row.value]));
    }

    it('should read an oauth2 provider as before the attribute store', async () => {
        const { data: created } = await suite.client.identityProvider.create({
            name: 'settings-oauth2',
            displayName: 'Settings OAuth2',
            enabled: true,
            protocol: IdentityProviderProtocol.OAUTH2,
            clientId: 'settings-client',
            clientSecret: 'settings-secret',
            tokenUrl: 'https://example.com/token',
            authorizeUrl: 'https://example.com/authorize',
            scope: 'openid profile',
            requiredAmr: 'mfa',
            enrollmentEnabled: false,
        });

        const { data: read } = await suite.client.identityProvider.getOne(created.id);

        expect(read).toEqual({
            id: created.id,
            name: 'settings-oauth2',
            displayName: 'Settings OAuth2',
            protocol: 'oauth2',
            preset: null,
            enabled: true,
            createdAt: created.createdAt,
            updatedAt: created.updatedAt,
            realmId: created.realmId,
            clientId: 'settings-client',
            clientSecret: 'settings-secret',
            tokenUrl: 'https://example.com/token',
            authorizeUrl: 'https://example.com/authorize',
            scope: 'openid profile',
            requiredAmr: 'mfa',
            enrollmentEnabled: false,
        });
    });

    it('should read an ldap provider as before the attribute store', async () => {
        const { data: created } = await suite.client.identityProvider.create({
            name: 'settings-ldap',
            displayName: 'Settings LDAP',
            enabled: true,
            protocol: IdentityProviderProtocol.LDAP,
            url: 'ldap://localhost:4000',
            user: 'cn=admin,dc=example,dc=com',
            password: 'settings-password',
            baseDn: 'dc=example,dc=com',
            userNameAttribute: 'cn',
            timeout: 30,
            startTls: true,
            tls: { rejectUnauthorized: false, ca: ['x'] },
        });

        const { data: read } = await suite.client.identityProvider.getOne(created.id);

        expect(read).toEqual({
            id: created.id,
            name: 'settings-ldap',
            displayName: 'Settings LDAP',
            protocol: 'ldap',
            preset: null,
            enabled: true,
            createdAt: created.createdAt,
            updatedAt: created.updatedAt,
            realmId: created.realmId,
            url: 'ldap://localhost:4000',
            timeout: 30,
            startTls: true,
            tls: { rejectUnauthorized: false, ca: ['x'] },
            baseDn: 'dc=example,dc=com',
            user: 'cn=admin,dc=example,dc=com',
            password: 'settings-password',
            userNameAttribute: 'cn',
        });
    });

    it('should keep the settings an update omits and delete the ones it sends as null', async () => {
        const input = createFakeOAuth2IdentityProvider({ requiredAcr: 'gold' });
        const { data: created } = await suite.client.identityProvider.create(input);

        const { data: updated } = await suite.client.identityProvider.update(created.id, {
            protocol: IdentityProviderProtocol.OAUTH2,
            clientId: input.clientId,
            tokenUrl: input.tokenUrl,
            authorizeUrl: input.authorizeUrl,
            requiredAcr: null,
        });

        // the write answers the stored settings, the secret decrypted
        expect((updated as OAuth2IdentityProvider).scope).toEqual(input.scope);
        expect((updated as OAuth2IdentityProvider).clientSecret).toEqual(input.clientSecret);
        expect(updated).not.toHaveProperty('requiredAcr');

        const stored = await rows(created.id);

        expect(stored.scope).toBeDefined();
        expect(isRealmCipherBlob(stored.clientSecret!)).toBe(true);
        expect(stored).not.toHaveProperty('requiredAcr');

        const { data: read } = await suite.client.identityProvider.getOne(created.id);

        expect((read as OAuth2IdentityProvider).scope).toEqual(input.scope);
        expect((read as OAuth2IdentityProvider).clientSecret).toEqual(input.clientSecret);
        expect(read).not.toHaveProperty('requiredAcr');
    });

    it('should accept a partial update validated against the stored settings', async () => {
        const input = createFakeOAuth2IdentityProvider();
        const { data: created } = await suite.client.identityProvider.create(input);

        const { data: renamed } = await suite.client.identityProvider.update(created.id, {
            protocol: IdentityProviderProtocol.OAUTH2,
            displayName: 'renamed',
        });

        expect(renamed.displayName).toEqual('renamed');
        expect((renamed as OAuth2IdentityProvider).clientId).toEqual(input.clientId);
        expect((renamed as OAuth2IdentityProvider).clientSecret).toEqual(input.clientSecret);

        await suite.client.identityProvider.update(created.id, {
            protocol: IdentityProviderProtocol.OAUTH2,
            tokenUrl: 'https://example.com/next-token',
        });

        const { data: read } = await suite.client.identityProvider.getOne(created.id);

        expect(read.displayName).toEqual('renamed');
        expect((read as OAuth2IdentityProvider).tokenUrl).toEqual('https://example.com/next-token');
        expect((read as OAuth2IdentityProvider).clientId).toEqual(input.clientId);
        expect((read as OAuth2IdentityProvider).authorizeUrl).toEqual(input.authorizeUrl);
        expect((read as OAuth2IdentityProvider).clientSecret).toEqual(input.clientSecret);
        expect((read as OAuth2IdentityProvider).scope).toEqual(input.scope);
    });

    it('should refuse a partial update clearing a required setting', async () => {
        const { data: created } = await suite.client.identityProvider.create(createFakeOAuth2IdentityProvider());

        await expectClientError(
            () => suite.client.identityProvider.update(created.id, {
                protocol: IdentityProviderProtocol.OAUTH2,
                clientId: null,
            }),
            { status: 400 },
        );
    });

    it.each([
        ['an unknown protocol version', { minVersion: 'x' }],
        ['a key the schema does not name', { host: '10.0.0.1' }],
        ['a string', 'x'],
    ])('should refuse an ldap tls value carrying %s', async (_label, tls) => {
        await expectClientError(
            () => suite.client.identityProvider.create({
                ...createFakeLdapIdentityProvider(),
                tls: tls as never,
            }),
            { status: 400 },
        );
    });

    it('should store and read a valid ldap tls value', async () => {
        const tls = { rejectUnauthorized: false, minVersion: 'TLSv1.2' as const };
        const { data: created } = await suite.client.identityProvider.create({
            ...createFakeLdapIdentityProvider(),
            tls,
        });

        const { data: read } = await suite.client.identityProvider.getOne(created.id);

        expect((read as LdapIdentityProvider).tls).toEqual(tls);
    });

    it('should require the settings of the new protocol on a switch', async () => {
        const { data: created } = await suite.client.identityProvider.create(createFakeOAuth2IdentityProvider());

        await expectClientError(
            () => suite.client.identityProvider.update(created.id, {
                protocol: IdentityProviderProtocol.LDAP,
                url: 'ldap://localhost:4000',
            }),
            { status: 400 },
        );

        const { data: read } = await suite.client.identityProvider.getOne(created.id);

        expect(read.protocol).toEqual(IdentityProviderProtocol.OAUTH2);
    });

    it('should delete every setting of the old protocol on a switch', async () => {
        const oauth2 = createFakeOAuth2IdentityProvider({ requiredAmr: 'mfa', enrollmentEnabled: false });
        const { data: created } = await suite.client.identityProvider.create(oauth2);

        const ldap = createFakeLdapIdentityProvider({ name: created.name });

        await suite.client.identityProvider.update(created.id, ldap);

        const stored = await rows(created.id);

        expect(Object.keys(stored).sort()).toEqual(['baseDn', 'enrollmentEnabled', 'password', 'url', 'user', 'userNameAttribute']);

        const { data: read } = await suite.client.identityProvider.getOne(created.id);

        expect(read).not.toHaveProperty('clientSecret');
        expect(read).not.toHaveProperty('clientId');
        expect((read as LdapIdentityProvider).password).toEqual(ldap.password);

        await suite.client.identityProvider.update(created.id, {
            protocol: IdentityProviderProtocol.OAUTH2,
            clientId: oauth2.clientId,
            clientSecret: oauth2.clientSecret,
            tokenUrl: oauth2.tokenUrl,
            authorizeUrl: oauth2.authorizeUrl,
        });

        expect(Object.keys(await rows(created.id)).sort()).toEqual([
            'authorizeUrl',
            'clientId',
            'clientSecret',
            'enrollmentEnabled',
            'tokenUrl',
        ]);
    });

    it('should drop a blob the cipher cannot open on every read', async () => {
        const input = createFakeOAuth2IdentityProvider();
        const { data: created } = await suite.client.identityProvider.create(input);

        await dataSource
            .getRepository(IdentityProviderAttributeEntity)
            .update({ providerId: created.id, name: 'clientSecret' }, { value: 'v1.01a25175-0000-7000-8000-000000000000.payload' });

        const { data: read } = await suite.client.identityProvider.getOne(created.id);

        expect(read).not.toHaveProperty('clientSecret');
        expect((read as OAuth2IdentityProvider).clientId).toEqual(input.clientId);

        const repository = suite.container.resolve(IdentityInjectionKey.ProviderRepository);
        const providers = await repository.findByProtocol(IdentityProviderProtocol.OAUTH2, { realmKey: created.realmId });
        const provider = providers.find((entity) => entity.id === created.id);

        expect(provider).toBeDefined();
        expect(provider).not.toHaveProperty('clientSecret');
        expect((provider as OAuth2IdentityProvider).clientId).toEqual(input.clientId);
    });

    it('should decode the rows a release before the attribute store wrote', async () => {
        const oauth2 = createFakeOAuth2IdentityProvider({ enrollmentEnabled: false });
        const { data: createdOAuth2 } = await suite.client.identityProvider.create(oauth2);
        const ldap = createFakeLdapIdentityProvider({
            timeout: 30,
            startTls: true,
            tls: { rejectUnauthorized: false },
        });
        const { data: createdLdap } = await suite.client.identityProvider.create(ldap);

        const repository = dataSource.getRepository(IdentityProviderAttributeEntity);

        // what the extra-attribute repository left behind: untyped rows,
        // strings JSON-quoted (#3671), the bind password blob stored bare
        // as before the quoting
        async function legacy(providerId: string, name: string, quote: boolean) {
            const row = await repository.findOneByOrFail({ providerId, name });
            const value = quote && row.valueType === AttributeValueType.STRING ?
                JSON.stringify(row.value) :
                row.value;

            await repository.update({ id: row.id }, { valueType: AttributeValueType.LEGACY, value });
        }

        for (const name of ['clientId', 'clientSecret', 'tokenUrl', 'authorizeUrl', 'scope', 'enrollmentEnabled']) {
            await legacy(createdOAuth2.id, name, true);
        }

        for (const name of ['url', 'user', 'baseDn', 'userNameAttribute', 'timeout', 'startTls', 'tls']) {
            await legacy(createdLdap.id, name, true);
        }

        await legacy(createdLdap.id, 'password', false);

        expect(await repository.countBy({ providerId: createdOAuth2.id, valueType: AttributeValueType.LEGACY }))
            .toEqual(6);

        const expectedOAuth2 = {
            clientId: oauth2.clientId,
            clientSecret: oauth2.clientSecret,
            tokenUrl: oauth2.tokenUrl,
            authorizeUrl: oauth2.authorizeUrl,
            scope: oauth2.scope,
            enrollmentEnabled: false,
        };
        const expectedLdap = {
            url: ldap.url,
            user: ldap.user,
            password: ldap.password,
            baseDn: ldap.baseDn,
            userNameAttribute: ldap.userNameAttribute,
            timeout: 30,
            startTls: true,
            tls: { rejectUnauthorized: false },
        };

        const { data: readOAuth2 } = await suite.client.identityProvider.getOne(createdOAuth2.id);
        const { data: readLdap } = await suite.client.identityProvider.getOne(createdLdap.id);

        expect(readOAuth2).toMatchObject(expectedOAuth2);
        expect(readLdap).toMatchObject(expectedLdap);

        const providers = suite.container.resolve(IdentityInjectionKey.ProviderRepository);
        const [byProtocol] = (await providers.findByProtocol(IdentityProviderProtocol.LDAP, { realmKey: createdLdap.realmId }))
            .filter((entity) => entity.id === createdLdap.id);

        expect(byProtocol).toMatchObject(expectedLdap);

        const { data: projected } = await suite.client.identityProvider.getMany({
            filters: { id: createdOAuth2.id },
            fields: ['+clientId', '+clientSecret', '+scope', '+enrollmentEnabled'],
        } as Parameters<typeof suite.client.identityProvider.getMany>[0]);

        expect(projected[0]).toMatchObject({
            clientId: oauth2.clientId,
            clientSecret: oauth2.clientSecret,
            scope: oauth2.scope,
            enrollmentEnabled: false,
        });

        const { data: projectedLdap } = await suite.client.identityProvider.getMany({
            filters: { id: createdLdap.id },
            fields: ['+password', '+timeout', '+tls'],
        } as Parameters<typeof suite.client.identityProvider.getMany>[0]);

        expect(projectedLdap[0]).toMatchObject({
            password: ldap.password,
            timeout: 30,
            tls: { rejectUnauthorized: false },
        });
    });
});
