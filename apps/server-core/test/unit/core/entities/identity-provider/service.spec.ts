/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { IdentityProvider, OAuth2IdentityProvider } from '@authup/core-kit';
import { BuiltInPolicyType } from '@authup/access';
import { IdentityProviderProtocol, PermissionName } from '@authup/core-kit';
import { ErrorCode } from '@authup/errors';
import type { ValidupError } from 'validup';
import { isValidupError } from 'validup';
import {
    createAllowAllActor,
    createDenyAllActor,
    createNonMasterRealmActor,
} from '@authup/server-test-kit';
import {
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { IdentityProviderService } from '../../../../../src/core/entities/identity-provider/service.ts';
import { readEvaluatedRecordRealms } from '../../helpers/index.ts';
import { createFakeLdapIdentityProvider, createFakeOAuth2IdentityProvider } from '../../../../utils/index.ts';
import { FakeRealmRepository } from '../realm/fake-repository.ts';
import { FakeIdentityProviderRepository } from './fake-repository.ts';

const READ_PERMISSION_NAMES = [
    PermissionName.IDENTITY_PROVIDER_READ,
    PermissionName.IDENTITY_PROVIDER_UPDATE,
    PermissionName.IDENTITY_PROVIDER_DELETE,
];

describe('core/entities/identity-provider/service', () => {
    let repository: FakeIdentityProviderRepository;
    let service: IdentityProviderService;

    beforeEach(() => {
        repository = new FakeIdentityProviderRepository();
        service = new IdentityProviderService({
            repository,
            realmRepository: new FakeRealmRepository(),
        });
    });

    function seed(data: Partial<IdentityProvider> = {}) : IdentityProvider {
        const input : Record<string, any> = createFakeOAuth2IdentityProvider();

        delete input.clientSecret;

        return repository.seed({
            ...input,
            realmId: randomUUID(),
            ...data,
        } as Partial<IdentityProvider>);
    }

    describe('getMany', () => {
        it('should list without a permission (the login page lists anonymously)', async () => {
            seed();

            const result = await service.getMany({}, createDenyAllActor());

            expect(result.data).toHaveLength(1);
        });
    });

    describe('getOne', () => {
        it('should evaluate a read permission on the record realm', async () => {
            const entity = seed();
            const actor = createAllowAllActor();

            await expect(service.getOne(entity.id, actor)).resolves.toEqual(entity);

            expect(actor.permissionEvaluator.evaluateOneOfCalls).toHaveLength(1);
            expect(actor.permissionEvaluator.evaluateOneOfCalls[0].name).toEqual(READ_PERMISSION_NAMES);
        });

        it('should refuse without a read permission', async () => {
            const entity = seed();

            await expect(service.getOne(entity.id, createDenyAllActor()))
                .rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should answer an unknown provider with not found', async () => {
            await expect(service.getOne(randomUUID(), createAllowAllActor()))
                .rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });
    });

    describe('create', () => {
        it('should default the realm to the actor\'s and carry the settings to the save', async () => {
            const actor = createNonMasterRealmActor();
            const input = createFakeOAuth2IdentityProvider();

            const entity = await service.create({ ...input }, actor) as OAuth2IdentityProvider;

            expect(entity.realmId).toEqual(actor.identity!.data.realmId);
            expect(actor.permissionEvaluator.preEvaluateCalls)
                .toContainEqual({ name: PermissionName.IDENTITY_PROVIDER_CREATE });
            expect(readEvaluatedRecordRealms(actor.permissionEvaluator, PermissionName.IDENTITY_PROVIDER_CREATE))
                .toEqual([actor.identity!.data.realmId]);

            expect(repository.saveCalls).toHaveLength(1);
            expect(repository.saveCalls[0].options?.protocolSwitch).toBeFalsy();
            expect(repository.saveCalls[0].entity).toMatchObject({
                clientId: input.clientId,
                clientSecret: input.clientSecret,
                tokenUrl: input.tokenUrl,
            });
        });

        it('should refuse without the create permission and save nothing', async () => {
            await expect(service.create(createFakeOAuth2IdentityProvider(), createDenyAllActor()))
                .rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });

            expect(repository.saveCalls).toHaveLength(0);
        });

        it('should refuse a payload carrying the settings of another protocol', async () => {
            const error = await service.create({
                ...createFakeLdapIdentityProvider(),
                protocol: IdentityProviderProtocol.OAUTH2,
            }, createNonMasterRealmActor()).catch((e: unknown) => e);

            // the OAuth2 branch misses its own settings
            expect(isValidupError(error)).toBe(true);
            expect(JSON.stringify((error as ValidupError).issues)).toMatch(/"path":\["tokenUrl"\]/);

            expect(repository.saveCalls).toHaveLength(0);
        });
    });

    describe('update', () => {
        it('should evaluate the stored and the updated row and keep omitted settings', async () => {
            const entity = seed();
            const actor = createAllowAllActor();

            await service.update(entity.id, {
                protocol: IdentityProviderProtocol.OAUTH2,
                displayName: 'renamed',
                clientId: 'client',
                tokenUrl: 'https://example.com/token',
                authorizeUrl: 'https://example.com/authorize',
            }, actor);

            expect(actor.permissionEvaluator.preEvaluateCalls)
                .toContainEqual({ name: PermissionName.IDENTITY_PROVIDER_UPDATE });
            expect(readEvaluatedRecordRealms(actor.permissionEvaluator, PermissionName.IDENTITY_PROVIDER_UPDATE))
                .toEqual([entity.realmId, entity.realmId]);

            expect(repository.saveCalls).toHaveLength(1);
            expect(repository.saveCalls[0].options).toEqual({ protocolSwitch: false });
            expect(repository.saveCalls[0].entity).not.toHaveProperty('clientSecret');
        });

        it('should evaluate the stored settings and the updated ones', async () => {
            const entity = seed({ clientId: 'stored-client' } as Partial<IdentityProvider>);
            const actor = createAllowAllActor();

            await service.update(entity.id, {
                protocol: IdentityProviderProtocol.OAUTH2,
                clientId: 'next-client',
                tokenUrl: 'https://example.com/next-token',
                authorizeUrl: 'https://example.com/authorize',
            }, actor);

            const rows = actor.permissionEvaluator.evaluateCalls
                .filter((call) => call.name === PermissionName.IDENTITY_PROVIDER_UPDATE)
                .map((call) => call.data!.get(BuiltInPolicyType.ATTRIBUTES) as Record<string, any>);

            expect(rows.map((row) => row.clientId)).toEqual(['stored-client', 'next-client']);
            expect(rows.map((row) => row.tokenUrl)).toEqual([(entity as Record<string, any>).tokenUrl, 'https://example.com/next-token']);
        });

        it('should evaluate a protocol switch without the settings it deletes', async () => {
            const entity = seed({ clientId: 'stored-client' } as Partial<IdentityProvider>);
            const actor = createAllowAllActor();
            const ldap : Record<string, any> = createFakeLdapIdentityProvider();

            delete ldap.name;

            await service.update(entity.id, ldap, actor);

            const rows = actor.permissionEvaluator.evaluateCalls
                .filter((call) => call.name === PermissionName.IDENTITY_PROVIDER_UPDATE)
                .map((call) => call.data!.get(BuiltInPolicyType.ATTRIBUTES) as Record<string, any>);

            expect(rows[0]!.clientId).toEqual('stored-client');
            expect(rows[1]).not.toHaveProperty('clientId');
            expect(rows[1]!.protocol).toEqual(IdentityProviderProtocol.LDAP);
        });

        it('should flag a protocol switch to the repository', async () => {
            const entity = seed();
            const ldap : Record<string, any> = createFakeLdapIdentityProvider();

            delete ldap.name;

            await service.update(entity.id, ldap, createAllowAllActor());

            expect(repository.saveCalls[0].options).toEqual({ protocolSwitch: true });
            expect(repository.saveCalls[0].entity.protocol).toEqual(IdentityProviderProtocol.LDAP);
        });

        it('should accept a partial update against the stored settings and write only the payload', async () => {
            const entity = seed({ clientId: 'stored-client', scope: 'openid' } as Partial<IdentityProvider>);

            const updated = await service.update(entity.id, {
                protocol: IdentityProviderProtocol.OAUTH2,
                displayName: 'renamed',
            }, createAllowAllActor());

            expect(updated.displayName).toEqual('renamed');

            const written = repository.saveCalls[0]!.entity as Record<string, any>;

            expect(written).not.toHaveProperty('clientId');
            expect(written).not.toHaveProperty('tokenUrl');
            expect(written).not.toHaveProperty('scope');

            const stored = await repository.findOneById(entity.id) as OAuth2IdentityProvider;

            expect(stored.clientId).toEqual('stored-client');
            expect(stored.tokenUrl).toEqual((entity as OAuth2IdentityProvider).tokenUrl);
            expect(stored.scope).toEqual('openid');
        });

        it('should change one setting and keep the others', async () => {
            const entity = seed({ clientId: 'stored-client' } as Partial<IdentityProvider>);

            await service.update(entity.id, {
                protocol: IdentityProviderProtocol.OAUTH2,
                tokenUrl: 'https://example.com/next-token',
            }, createAllowAllActor());

            const written = repository.saveCalls[0]!.entity as Record<string, any>;

            expect(written.tokenUrl).toEqual('https://example.com/next-token');
            expect(written).not.toHaveProperty('clientId');

            const stored = await repository.findOneById(entity.id) as OAuth2IdentityProvider;

            expect(stored.clientId).toEqual('stored-client');
            expect(stored.tokenUrl).toEqual('https://example.com/next-token');
            expect(stored.authorizeUrl).toEqual((entity as OAuth2IdentityProvider).authorizeUrl);
        });

        it('should write a null clearing an optional setting', async () => {
            const entity = seed({ scope: 'openid' } as Partial<IdentityProvider>);

            await service.update(entity.id, {
                protocol: IdentityProviderProtocol.OAUTH2,
                scope: null,
            }, createAllowAllActor());

            expect(repository.saveCalls[0]!.entity).toHaveProperty('scope', null);
        });

        it('should refuse a null clearing a required setting', async () => {
            const entity = seed();

            const error = await service.update(entity.id, {
                protocol: IdentityProviderProtocol.OAUTH2,
                clientId: null,
            }, createAllowAllActor()).catch((e: unknown) => e);

            expect(isValidupError(error)).toBe(true);
            expect(JSON.stringify((error as ValidupError).issues)).toMatch(/"path":\["clientId"\]/);
            expect(repository.saveCalls).toHaveLength(0);
        });

        it('should require the settings of the new protocol on a switch', async () => {
            const entity = seed();

            const error = await service.update(entity.id, {
                protocol: IdentityProviderProtocol.LDAP,
                url: 'ldap://localhost:4000',
            }, createAllowAllActor()).catch((e: unknown) => e);

            expect(isValidupError(error)).toBe(true);
            expect(repository.saveCalls).toHaveLength(0);
        });

        it('should refuse without the update permission', async () => {
            const entity = seed();

            await expect(service.update(entity.id, { protocol: entity.protocol }, createDenyAllActor()))
                .rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });

            expect(repository.saveCalls).toHaveLength(0);
        });

        it('should answer an unknown provider with not found', async () => {
            await expect(service.update(randomUUID(), { protocol: 'oauth2' }, createAllowAllActor()))
                .rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });
    });

    describe('save', () => {
        it('should create a provider a name key matches none of in the actor realm', async () => {
            const actor = createNonMasterRealmActor();
            const { name, ...input } = createFakeOAuth2IdentityProvider();

            const { entity, created } = await service.save(name, { ...input, name }, actor);

            expect(created).toBe(true);
            expect(entity.realmId).toEqual(actor.identity!.data.realmId);
        });

        it('should update the provider of the actor realm a name key matches', async () => {
            const actor = createNonMasterRealmActor();
            const entity = seed({ realmId: actor.identity!.data.realmId });

            const { created } = await service.save(entity.name, {
                protocol: IdentityProviderProtocol.OAUTH2,
                clientId: 'client',
                tokenUrl: 'https://example.com/token',
                authorizeUrl: 'https://example.com/authorize',
            }, actor);

            expect(created).toBe(false);
        });
    });

    describe('delete', () => {
        it('should evaluate the delete permission on the record realm', async () => {
            const entity = seed();
            const actor = createAllowAllActor();

            await service.delete(entity.id, actor);

            expect(actor.permissionEvaluator.preEvaluateCalls)
                .toContainEqual({ name: PermissionName.IDENTITY_PROVIDER_DELETE });
            expect(readEvaluatedRecordRealms(actor.permissionEvaluator, PermissionName.IDENTITY_PROVIDER_DELETE))
                .toEqual([entity.realmId]);
            expect(repository.getAll()).toHaveLength(0);
        });

        it('should refuse without the delete permission', async () => {
            const entity = seed();

            await expect(service.delete(entity.id, createDenyAllActor()))
                .rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });

            expect(repository.getAll()).toHaveLength(1);
        });
    });
});
