/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IdentityProvider, Realm } from '@authup/core-kit';
import { RealmScope } from '@authup/access';
import { PermissionName } from '@authup/core-kit';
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
import { createTestApplication } from '../../../../../app/index.ts';
import {
    createFakeClient,
    createFakeLdapIdentityProvider,
    createFakeOAuth2IdentityProvider,
    createFakeRealm,
    createFakeRole,
    expectClientError,
    httpRequest,
} from '../../../../../utils/index.ts';

const ADMIN = `Basic ${new TextEncoder().encode('admin:start123').toBase64()}`;

describe('src/http/controllers/identity-provider (query)', () => {
    const suite = createTestApplication();

    let dataSource: DataSource;

    let realm: Realm;

    let realmAdmin: string;

    let foreign: IdentityProvider;

    let own: IdentityProvider;

    beforeAll(async () => {
        await suite.setup();

        dataSource = suite.container.resolve(DatabaseInjectionKey.DataSource);

        ({ data: realm } = await suite.client.realm.create(createFakeRealm()));

        ({ data: foreign } = await suite.client.identityProvider.create(createFakeOAuth2IdentityProvider({
            clientId: 'query-foreign',
            tokenUrl: 'https://foreign.example.com/token',
        })));
        ({ data: own } = await suite.client.identityProvider.create(createFakeOAuth2IdentityProvider({
            realmId: realm.id,
            clientId: 'query-own',
            tokenUrl: 'https://own.example.com/token',
        })));

        const secret = 'identity-provider-query-secret';
        const { data: client } = await suite.client.client.create({
            ...createFakeClient(),
            realmId: realm.id,
            authMethod: 'secret',
            tokenBindingMethod: 'none',
            secret,
            secretHashed: false,
            secretEncrypted: false,
        });
        const { data: permission } = await suite.client.permission.getOne(PermissionName.IDENTITY_PROVIDER_READ);

        await suite.client.clientPermission.create({ clientId: client.id, permissionId: permission.id });

        const token = await suite.client.token.createWithClientCredentials({
            client_id: client.id,
            client_secret: secret,
        });

        realmAdmin = `Bearer ${token.access_token}`;
    });

    afterAll(async () => {
        await suite.teardown();
    });

    async function list(path: string, authorization?: string) {
        const response = await httpRequest(suite, 'GET', `/identity-providers${path}`, { headers: authorization ? { authorization } : {} });

        return {
            status: response.status,
            body: await response.text(),
        };
    }

    async function rows(path: string, authorization?: string) : Promise<Record<string, any>[]> {
        const { status, body } = await list(path, authorization);

        expect(status).toEqual(200);

        return JSON.parse(body).data;
    }

    it('should answer the anonymous list as before, whatever setting it asks for', async () => {
        const plain = await list('?sort=name');

        expect(plain.status).toEqual(200);
        expect(plain.body).not.toContain('query-foreign');
        expect(plain.body).not.toContain('query-own');

        const projected = await list('?sort=name&fields=%2BclientId');

        expect(projected.status).toEqual(200);
        expect(JSON.parse(projected.body).data).toEqual(JSON.parse(plain.body).data);

        const filtered = await list('?sort=name&filter%5BclientId%5D=query-foreign');

        expect(filtered.status).toEqual(400);
        expect(filtered.body).not.toContain('query-foreign');
        expect(filtered.body).not.toContain(foreign.id);
    });

    it('should serve a realm admin the settings of its own realm only', async () => {
        const data = await rows('?fields=%2BtokenUrl,%2BclientSecret', realmAdmin);

        const ownRow = data.find((row) => row.id === own.id);
        const foreignRow = data.find((row) => row.id === foreign.id);

        expect(ownRow!.tokenUrl).toEqual('https://own.example.com/token');
        expect(ownRow!.clientSecret).toEqual((own as Record<string, any>).clientSecret);

        expect(foreignRow).toBeDefined();
        expect(foreignRow).not.toHaveProperty('tokenUrl');
        expect(foreignRow).not.toHaveProperty('clientSecret');
    });

    it('should never match a foreign provider by a realm admin filter', async () => {
        const absent = await rows('?filter%5BtokenUrl%5D=null', realmAdmin);

        expect(absent.map((row) => row.id)).not.toContain(foreign.id);
        expect(absent.map((row) => row.id)).not.toContain(own.id);

        const foreignValue = await rows('?filter%5BtokenUrl%5D=https://foreign.example.com/token', realmAdmin);

        expect(foreignValue).toEqual([]);

        const ownValue = await rows('?filter%5BtokenUrl%5D=https://own.example.com/token', realmAdmin);

        expect(ownValue.map((row) => row.id)).toEqual([own.id]);

        const negated = await rows('?filter%5BclientId%5D=!query-own', realmAdmin);

        expect(negated.map((row) => row.id)).not.toContain(foreign.id);
    });

    it('should filter and project the settings for an admin', async () => {
        const data = await rows('?filter%5Bprotocol%5D=oauth2&filter%5BclientId%5D=query-foreign&fields=%2BclientId', ADMIN);

        expect(data).toHaveLength(1);
        expect(data[0].id).toEqual(foreign.id);
        expect(data[0].clientId).toEqual('query-foreign');
    });

    it('should never filter by a secret', async () => {
        const filters : Record<string, any> = {
            protocol: 'oauth2',
            clientSecret: (foreign as Record<string, any>).clientSecret,
        };

        await expectClientError(
            () => suite.client.identityProvider.getMany({ filters }),
            { status: 400 },
        );
    });

    it('should decrypt a projected secret for an admin and drop one it cannot open', async () => {
        const data = await rows(`?filter%5Bid%5D=${foreign.id}&fields=%2BclientSecret`, ADMIN);

        expect(data[0].clientSecret).toEqual((foreign as Record<string, any>).clientSecret);

        const { data: broken } = await suite.client.identityProvider.create(createFakeOAuth2IdentityProvider());

        await dataSource
            .getRepository(IdentityProviderAttributeEntity)
            .update({ providerId: broken.id, name: 'clientSecret' }, { value: 'v1.01a25175-0000-7000-8000-000000000000.payload' });

        const [row] = await rows(`?filter%5Bid%5D=${broken.id}&fields=%2BclientSecret,%2BclientId`, ADMIN);

        expect(row.clientId).toEqual((broken as Record<string, any>).clientId);
        expect(row).not.toHaveProperty('clientSecret');
    });

    it('should decrypt a secret in a replace projection for an admin', async () => {
        const [row] = await rows(`?filter%5Bid%5D=${foreign.id}&fields=id,clientSecret`, ADMIN);

        // the realm the secret is decrypted under is force-selected, like
        // the realm of every per-row gated entity
        expect(row).toEqual({
            id: foreign.id,
            realmId: foreign.realmId,
            clientSecret: (foreign as Record<string, any>).clientSecret,
        });

        const input = createFakeLdapIdentityProvider();
        const { data: ldap } = await suite.client.identityProvider.create(input);
        const [ldapRow] = await rows(`?filter%5Bid%5D=${ldap.id}&fields=id,password`, ADMIN);

        expect(ldapRow).toEqual({
            id: ldap.id,
            realmId: ldap.realmId,
            password: input.password,
        });
    });

    describe('through a relation', () => {
        let partialReach: string;

        async function mappings(path: string, authorization: string) : Promise<Record<string, any>[]> {
            const response = await httpRequest(suite, 'GET', `/identity-provider-role-mappings${path}`, { headers: { authorization } });

            expect(response.status).toEqual(200);

            const body = await response.text();

            expect(body).not.toMatch(/"v1\.[0-9a-f-]{36}\./);

            return JSON.parse(body).data;
        }

        beforeAll(async () => {
            const { data: foreignRole } = await suite.client.role.create(createFakeRole());
            const { data: ownRole } = await suite.client.role.create(createFakeRole({ realmId: realm.id }));

            await suite.client.identityProviderRoleMapping.create({ providerId: foreign.id, roleId: foreignRole.id });
            await suite.client.identityProviderRoleMapping.create({ providerId: own.id, roleId: ownRole.id });

            // lists every mapping, but reaches the providers of its own realm alone
            const secret = 'identity-provider-relation-secret';
            const { data: client } = await suite.client.client.create({
                ...createFakeClient(),
                realmId: realm.id,
                authMethod: 'secret',
                tokenBindingMethod: 'none',
                secret,
                secretHashed: false,
                secretEncrypted: false,
            });

            for (const [name, realmScope] of [
                [PermissionName.IDENTITY_PROVIDER_READ, RealmScope.OWN],
                [PermissionName.IDENTITY_PROVIDER_ROLE_READ, RealmScope.ANY],
            ] as const) {
                const { data: permission } = await suite.client.permission.getOne(name);

                await suite.client.clientPermission.create({
                    clientId: client.id,
                    permissionId: permission.id,
                    realmScope,
                });
            }

            const token = await suite.client.token.createWithClientCredentials({
                client_id: client.id,
                client_secret: secret,
            });

            partialReach = `Bearer ${token.access_token}`;
        });

        it('should never serve a secret through a relation, not even to an admin', async () => {
            const data = await mappings(
                `?filter%5BproviderId%5D=${foreign.id}&include=provider&fields%5Bprovider%5D=%2BclientSecret,%2BclientId`,
                ADMIN,
            );

            expect(data).toHaveLength(1);
            expect(data[0].provider.id).toEqual(foreign.id);
            expect(data[0].provider.clientId).toEqual('query-foreign');
            expect(data[0].provider).not.toHaveProperty('clientSecret');
        });

        it('should serve the settings of a provider the reader reaches only', async () => {
            const data = await mappings('?include=provider&fields%5Bprovider%5D=%2BtokenUrl', partialReach);

            const ownRow = data.find((row) => row.providerId === own.id);
            const foreignRow = data.find((row) => row.providerId === foreign.id);

            expect(ownRow!.provider.tokenUrl).toEqual('https://own.example.com/token');
            expect(foreignRow).toBeDefined();
            expect(foreignRow!.provider ?? {}).not.toHaveProperty('tokenUrl');
        });

        it('should narrow a filter on a setting through a relation to the providers the reader reaches', async () => {
            const foreignValue = await mappings(
                '?include=provider&filter%5Bprovider.tokenUrl%5D=https://foreign.example.com/token',
                partialReach,
            );

            expect(foreignValue).toEqual([]);

            const ownValue = await mappings(
                '?include=provider&filter%5Bprovider.tokenUrl%5D=https://own.example.com/token',
                partialReach,
            );

            expect(ownValue.map((row) => row.providerId)).toEqual([own.id]);

            // without a narrowing reach the filter needs an anchor
            const admin = await mappings(
                `?include=provider&filter%5BproviderId%5D=${foreign.id}&filter%5Bprovider.tokenUrl%5D=https://foreign.example.com/token`,
                ADMIN,
            );

            expect(admin.map((row) => row.providerId)).toEqual([foreign.id]);
        });

        it('should filter by a list-valued assurance setting, stored as text', async () => {
            const { data: provider } = await suite.client.identityProvider.create(createFakeOAuth2IdentityProvider({ requiredAmr: 'mfa otp' }));

            const data = await rows(`?filter%5Bid%5D=${provider.id}&filter%5BrequiredAmr%5D=mfa%20otp&fields=%2BrequiredAmr`, ADMIN);

            expect(data.map((row) => row.requiredAmr)).toEqual(['mfa otp']);
        });
    });
});
