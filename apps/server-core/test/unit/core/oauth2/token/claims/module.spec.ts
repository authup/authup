/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { IdentityType } from '@authup/core-kit';
import type { Identity, Role } from '@authup/core-kit';
import { OAuth2SubKind } from '@authup/specs';
import {
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { OAuth2TokenClaimsResolver } from '../../../../../../src/core/oauth2/token/claims/module.ts';
import { FakeRealmRepository } from '../../../entities/realm/fake-repository.ts';
import { FakeIdentityResolver } from '../../../helpers/fake-identity-resolver.ts';
import { FakeIdentityRoleProvider } from '../../../helpers/fake-identity-role-provider.ts';

describe('OAuth2TokenClaimsResolver', () => {
    const clientId = randomUUID();
    const realmId = randomUUID();
    const userId = randomUUID();

    let identityResolver: FakeIdentityResolver;
    let realmRepository: FakeRealmRepository;
    let resolver: OAuth2TokenClaimsResolver;

    beforeEach(() => {
        identityResolver = new FakeIdentityResolver();
        identityResolver.setIdentity({
            type: IdentityType.CLIENT,
            data: { id: clientId, name: 'web-app' },
        } as Identity);

        realmRepository = new FakeRealmRepository();
        resolver = build(new FakeIdentityRoleProvider([]));
    });

    function build(identityRoleProvider: FakeIdentityRoleProvider) {
        return new OAuth2TokenClaimsResolver({
            identityResolver,
            realmRepository,
            identityRoleProvider,
        });
    }

    it('should name the realm and the client the ids name', async () => {
        const realm = await realmRepository.resolve(undefined, true);

        const claims = await resolver.resolve({
            realm_id: realm.id,
            realm_name: 'renamed-since',
            client_id: clientId,
            client_name: 'renamed-since',
        });

        expect(claims).toEqual({ realm_name: realm.name, client_name: 'web-app' });
    });

    it('should answer no name for an id that names no record', async () => {
        const claims = await resolver.resolve({ realm_id: randomUUID(), client_id: randomUUID() });

        expect(claims).toEqual({});
    });

    it('should look nothing up for a token without a realm or a client', async () => {
        const claims = await resolver.resolve({ sub: randomUUID() });

        expect(claims).toEqual({});
        expect(identityResolver.resolveCalls).toHaveLength(0);
    });

    it('should answer no role claims when sub or sub_kind is missing', async () => {
        const provider = new FakeIdentityRoleProvider([]);
        const resolver = build(provider);

        const claims = await resolver.resolveAccess({ realm_id: realmId });

        expect(claims.realm_access).toBeUndefined();
        expect(claims.global_access).toBeUndefined();
        expect(provider.getRolesForCalls).toHaveLength(0);
    });

    it('should split roles by realm_id into realm_access and global_access', async () => {
        const roles: Role[] = [
            {
                id: randomUUID(),
                name: 'editor',
                realmId,
            } as Role,
            {
                id: randomUUID(),
                name: 'viewer',
                realmId,
            } as Role,
            {
                id: randomUUID(),
                name: 'admin',
                realmId: null,
            } as Role,
        ];
        const provider = new FakeIdentityRoleProvider(roles);
        const resolver = build(provider);

        const claims = await resolver.resolveAccess({
            sub: userId,
            sub_kind: OAuth2SubKind.USER,
            realm_id: realmId,
        });

        expect(claims.realm_access).toEqual({ roles: ['editor', 'viewer'] });
        expect(claims.global_access).toEqual({ roles: ['admin'] });
    });

    it('should treat a role with no realm_id as global', async () => {
        const roles: Role[] = [
            { id: randomUUID(), name: 'system' } as Role,
        ];
        const provider = new FakeIdentityRoleProvider(roles);
        const resolver = build(provider);

        const claims = await resolver.resolveAccess({
            sub: userId,
            sub_kind: OAuth2SubKind.USER,
        });

        expect(claims.global_access).toEqual({ roles: ['system'] });
        expect(claims.realm_access).toEqual({ roles: [] });
    });

    it('should drop roles bound to a different realm', async () => {
        const otherRealmId = randomUUID();
        const roles: Role[] = [
            {
                id: randomUUID(),
                name: 'editor',
                realmId,
            } as Role,
            {
                id: randomUUID(),
                name: 'foreign',
                realmId: otherRealmId,
            } as Role,
            {
                id: randomUUID(),
                name: 'admin',
                realmId: null,
            } as Role,
        ];
        const provider = new FakeIdentityRoleProvider(roles);
        const resolver = build(provider);

        const claims = await resolver.resolveAccess({
            sub: userId,
            sub_kind: OAuth2SubKind.USER,
            realm_id: realmId,
        });

        expect(claims.realm_access).toEqual({ roles: ['editor'] });
        expect(claims.global_access).toEqual({ roles: ['admin'] });
    });

    it('should drop realm-bound roles when input has no realm_id', async () => {
        const roles: Role[] = [
            {
                id: randomUUID(),
                name: 'editor',
                realmId,
            } as Role,
            {
                id: randomUUID(),
                name: 'admin',
                realmId: null,
            } as Role,
        ];
        const provider = new FakeIdentityRoleProvider(roles);
        const resolver = build(provider);

        const claims = await resolver.resolveAccess({
            sub: userId,
            sub_kind: OAuth2SubKind.USER,
        });

        expect(claims.realm_access).toEqual({ roles: [] });
        expect(claims.global_access).toEqual({ roles: ['admin'] });
    });

    it('should produce empty role arrays when identity has no roles', async () => {
        const provider = new FakeIdentityRoleProvider([]);
        const resolver = build(provider);

        const claims = await resolver.resolveAccess({
            sub: userId,
            sub_kind: OAuth2SubKind.USER,
            realm_id: realmId,
        });

        expect(claims.realm_access).toEqual({ roles: [] });
        expect(claims.global_access).toEqual({ roles: [] });
    });

    it('should pass identity context to the role provider', async () => {
        const provider = new FakeIdentityRoleProvider([]);
        const resolver = build(provider);
        const roleClientId = randomUUID();

        await resolver.resolveAccess({
            sub: userId,
            sub_kind: OAuth2SubKind.USER,
            realm_id: realmId,
            realm_name: 'master',
            client_id: roleClientId,
        });

        expect(provider.getRolesForCalls).toContainEqual({
            type: OAuth2SubKind.USER,
            id: userId,
            clientId: roleClientId,
            realmId,
            realmName: 'master',
        });
    });
});
