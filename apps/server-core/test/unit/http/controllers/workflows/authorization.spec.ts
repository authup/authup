/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { compileFilters } from '@rapiq/adapter-memory';
import type { IFilter, IFilters } from '@rapiq/core';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import type { AuthorizationCatalog } from '@authup/access';
import {
    AUTHORIZATION_POLICY_WITHHELD_TYPE,
    BuiltInPolicyType,
    PolicyData,
    RealmScope,
    createAuthorizationEvaluator,
} from '@authup/access';
import { PermissionName, REALM_MASTER_NAME } from '@authup/core-kit';
import { ErrorCode } from '@authup/errors';
import type { OAuth2TokenPermission } from '@authup/specs';
import { OAuth2TokenKind } from '@authup/specs';
import {
    PermissionEntity,
    PermissionPolicyEntity,
    PolicyEntity,
    RoleEntity,
    UserEntity,
    UserPermissionEntity,
} from '../../../../../src/adapters/database/domains/index.ts';
import { OAuth2InjectionToken } from '../../../../../src/app/modules/oauth2/constants.ts';
import { createTestApplication } from '../../../../app/index.ts';
import {
    createFakeRealm,
    createFakeRole,
    createFakeUser,
    httpRequest,
} from '../../../../utils/index.ts';
import { createFakeTimePolicy } from '../../../../utils/domains/policy.ts';

describe('src/http/controllers/workflows/authorization/*.ts', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('answers the identity-free catalog with every tree exactly once', async () => {
        const catalog = await suite.client.authorization.get();

        expect(catalog).not.toHaveProperty('identity');
        expect(catalog.permissions.length).toBeGreaterThanOrEqual(Object.values(PermissionName).length);

        for (const permission of catalog.permissions) {
            expect(permission).not.toHaveProperty('grants');
        }

        // every provisioned definition projects, so none is carried unevaluable
        expect(catalog.permissions.filter((permission) => permission.policies === null)).toEqual([]);

        const userRead = catalog.permissions.find((permission) => permission.name === PermissionName.USER_READ);

        expect(userRead).toMatchObject({ realmId: null, clientId: null });
        expect(userRead).toHaveProperty('decisionStrategy');
        expect(userRead).not.toHaveProperty('realm_id');
        expect(userRead?.policies).toHaveLength(1);

        const defaultPolicyId = userRead!.policies![0]!;
        const defaultPolicy = catalog.policies[defaultPolicyId];

        expect(defaultPolicy).toEqual({
            type: 'composite',
            decisionStrategy: 'unanimous',
            invert: false,
            children: expect.arrayContaining([
                expect.objectContaining({ type: 'identity' }),
                expect.objectContaining({ type: 'permissionBinding' }),
            ]),
        });
        expect(defaultPolicy?.children).toHaveLength(2);

        const defaults = Object.values(catalog.policies)
            .filter((tree) => tree.type === 'composite' &&
                (tree.children ?? []).some((child) => child.type === 'permissionBinding'));

        expect(defaults).toHaveLength(1);

        for (const tree of Object.values(catalog.policies)) {
            expect(tree).not.toHaveProperty('id');
            expect(tree).not.toHaveProperty('name');
            expect(tree).not.toHaveProperty('builtIn');
            expect(tree).not.toHaveProperty('createdAt');
        }

        const referenced = catalog.permissions.flatMap((permission) => permission.policies ?? []);

        expect(new Set(referenced).size).toBeLessThanOrEqual(Object.keys(catalog.policies).length);

        for (const id of referenced) {
            expect(catalog.policies[id]).toBeDefined();
        }

        expect(catalog.permissions.filter((permission) => (permission.policies ?? []).includes(defaultPolicyId)).length)
            .toBeGreaterThanOrEqual(Object.values(PermissionName).length);
    });

    it('is privately cacheable and does not vary on the cookie', async () => {
        const grant = await suite.client.token.createWithPassword({ username: 'admin', password: 'start123' });
        const response = await httpRequest(suite, 'GET', '/authorization', { headers: { Authorization: `Bearer ${grant.access_token}` } });

        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toEqual('private, no-cache');
        expect(response.headers.get('vary') ?? '').not.toContain('cookie');
    });

    it('refuses an anonymous caller, a refresh token and a bearer without the global scope', async () => {
        const anonymous = await httpRequest(suite, 'GET', '/authorization');

        expect(anonymous.status).toBe(401);

        const grant = await suite.client.token.createWithPassword({ username: 'admin', password: 'start123' });
        const refresh = await httpRequest(suite, 'GET', '/authorization', { headers: { Authorization: `Bearer ${grant.refresh_token}` } });

        expect(refresh.status).toBe(401);

        const payload = await suite.client.token.introspect({ token: grant.access_token }, { authorizationHeaderInherit: true });
        const signer = suite.container.resolve(OAuth2InjectionToken.TokenSigner);
        const restricted = await signer.sign({
            jti: randomUUID(),
            sub: payload.sub,
            sub_kind: payload.sub_kind,
            realm_id: payload.realm_id,
            client_id: payload.client_id,
            session_id: payload.session_id,
            iat: payload.iat,
            exp: payload.exp,
            scope: 'openid',
            kind: OAuth2TokenKind.ACCESS,
        });
        const response = await httpRequest(suite, 'GET', '/authorization', { headers: { Authorization: `Bearer ${restricted}` } });

        expect(response.status).toBe(403);
        expect((await response.json()).code).toEqual(ErrorCode.PERMISSION_EVALUATION_FAILED);
    });

    it('gates the catalog like the permission reads: no grant answers 403, PERMISSION_READ alone answers the catalog', async () => {
        const password = 'start123-authorization';
        const { data: user } = await suite.client.user.create(createFakeUser({ password }));

        const ungranted = await suite.client.token.createWithPassword({ username: user.name, password });
        const headers = { Authorization: `Bearer ${ungranted.access_token}` };
        const denied = await httpRequest(suite, 'GET', '/authorization', { headers });

        expect(denied.status).toBe(403);

        const { code } = await denied.json();

        expect(code).toEqual(ErrorCode.PERMISSION_EVALUATION_FAILED);

        // the same bearer is refused by the entity read the catalog aggregates,
        // with the same status and code: the two gates are one call
        const entities = await httpRequest(suite, 'GET', '/permissions', { headers });

        expect(entities.status).toBe(denied.status);
        expect((await entities.json()).code).toEqual(code);

        const { data: permission } = await suite.client.permission.getOne(PermissionName.PERMISSION_READ);
        const { data: junction } = await suite.client.userPermission.create({
            userId: user.id,
            permissionId: permission.id,
        });

        // the default junction reach is `own`, which excludes the global rows
        // every built-in definition is, so the caller reaches none of them and
        // is answered the refusal its console falls back to the name-only view on
        const scoped = await suite.client.token.createWithPassword({ username: user.name, password });
        const reachless = await httpRequest(suite, 'GET', '/authorization', { headers: { Authorization: `Bearer ${scoped.access_token}` } });

        expect(reachless.status).toBe(403);
        expect((await reachless.json()).code).toEqual(ErrorCode.PERMISSION_DENIED);

        await suite.client.userPermission.delete(junction.id);
        await suite.client.userPermission.create({
            userId: user.id,
            permissionId: permission.id,
            realmScope: RealmScope.OWN_OR_NULL,
        });

        const granted = await suite.client.token.createWithPassword({ username: user.name, password });
        const response = await httpRequest(suite, 'GET', '/authorization', { headers: { Authorization: `Bearer ${granted.access_token}` } });

        expect(response.status).toBe(200);

        const catalog : AuthorizationCatalog = await response.json();

        expect(catalog).not.toHaveProperty('identity');
        expect(catalog.permissions.length).toBeGreaterThanOrEqual(Object.values(PermissionName).length);
    });

    // The catalog aggregates `GET /permissions` and `GET /policies`, which narrow
    // their rows by the caller's realm reach (#3593), so this route narrows the
    // same way. It withholds the CONFIGURATION rather than the entry: an absent
    // definition has to keep meaning that the consumer's copy is out of date.
    it('withholds another realm\'s definitions from a caller whose read grant does not reach it', async () => {
        const { data: realm } = await suite.client.realm.create(createFakeRealm());
        const { data: foreign } = await suite.client.permission.create({
            name: `plan109_foreign_${realm.name}`,
            realmId: realm.id,
        });
        const { data: policy } = await suite.client.policy.create(createFakeTimePolicy({ realmId: realm.id }));

        await suite.client.permissionPolicy.create({ permissionId: foreign.id, policyId: policy.id });

        const password = 'start123-authorization-reach';
        const { data: user } = await suite.client.user.create(createFakeUser({ password }));
        const { data: permission } = await suite.client.permission.getOne(PermissionName.PERMISSION_READ);

        // `ownOrNull` is the reach a realm_admin reads with: own realm plus the
        // global building blocks, never another realm's rows
        await suite.client.userPermission.create({
            userId: user.id,
            permissionId: permission.id,
            realmScope: RealmScope.OWN_OR_NULL,
        });

        const granted = await suite.client.token.createWithPassword({ username: user.name, password });
        const response = await httpRequest(suite, 'GET', '/authorization', { headers: { Authorization: `Bearer ${granted.access_token}` } });

        expect(response.status).toBe(200);

        const catalog : AuthorizationCatalog = await response.json();
        const entry = catalog.permissions.find((item) => item.name === foreign.name);

        expect(entry).toBeDefined();
        expect(entry!.realmId).toEqual(realm.id);
        expect(entry!.policies).toBeNull();
        expect(catalog.policies).not.toHaveProperty(policy.id);

        // its own global definitions stay whole, bodies included
        const own = catalog.permissions.find((item) => item.name === PermissionName.USER_READ);

        expect(own!.policies).not.toBeNull();
        expect(own!.policies!.length).toBeGreaterThan(0);

        for (const id of own!.policies!) {
            expect(catalog.policies[id]).toHaveProperty('type');
        }

        // the control: a caller reaching every realm reads the same definition whole
        const admin = await suite.client.authorization.get();
        const adminEntry = admin.permissions.find((item) => item.name === foreign.name);

        expect(adminEntry!.policies).toContain(policy.id);
        expect(admin.policies[policy.id]).toHaveProperty('type', BuiltInPolicyType.TIME);
    });

    it('exports each realm reach into identical row checks and query conditions', async () => {
        const user = await suite.dataSource.getRepository(UserEntity).findOneByOrFail({ name: 'admin', realm: { name: REALM_MASTER_NAME } });
        const policy = await suite.dataSource.getRepository(PolicyEntity).findOneByOrFail({ type: BuiltInPolicyType.PERMISSION_BINDING });
        const permissionRepository = suite.dataSource.getRepository(PermissionEntity);
        const permissionPolicyRepository = suite.dataSource.getRepository(PermissionPolicyEntity);
        const userPermissionRepository = suite.dataSource.getRepository(UserPermissionEntity);
        const cases = [
            ['none', [false, false, false]],
            ['own', [true, false, false]],
            ['ownOrNull', [true, false, true]],
            ['any', [true, true, true]],
        ] as const;
        const names : string[] = [];

        for (const [realmScope] of cases) {
            const permission = await permissionRepository.save(permissionRepository.create({ name: randomUUID() }));

            names.push(permission.name);
            await permissionPolicyRepository.save(permissionPolicyRepository.create({ permissionId: permission.id, policyId: policy.id }));
            await userPermissionRepository.save(userPermissionRepository.create({
                userId: user.id,
                userRealmId: user.realmId,
                permissionId: permission.id,
                permissionRealmId: null,
                realmScope,
            }));
        }

        const grant = await suite.client.token.createWithPassword({ username: 'admin', password: 'start123' });
        const introspection = await suite.client.token.introspect({ token: grant.access_token }, { authorizationHeaderInherit: true });

        expect(introspection.active).toBe(true);
        expect(introspection.sub).toEqual(user.id);

        const catalog : AuthorizationCatalog = JSON.parse(JSON.stringify(await suite.client.authorization.get()));
        const evaluator = await createAuthorizationEvaluator({
            catalog,
            grants: introspection.permissions,
            identity: {
                id: user.id,
                type: introspection.sub_kind,
                realmId: introspection.realm_id,
                realmName: introspection.realm_name,
            },
        });
        const rows = [user.realmId, randomUUID(), null].map((realmId) => ({ realmId }));

        for (const [index, [, expected]] of cases.entries()) {
            const name = names[index]!;
            const decisions = await Promise.all(rows.map(async ({ realmId }) => {
                try {
                    await evaluator.evaluate({ name, data: new PolicyData({ [BuiltInPolicyType.REALM_MATCH]: realmId }) });

                    return true;
                } catch {
                    return false;
                }
            }));

            expect(decisions).toEqual(expected);

            const compiled = await evaluator.compile({ name });

            expect(compiled.verdict).not.toBe('post');

            const predicate = compiled.verdict === 'conditional' ?
                compileFilters(compiled.condition as IFilter | IFilters, { caseSensitive: true }) :
                () => compiled.verdict === 'allow';

            expect(rows.map((row) => !!predicate(row))).toEqual(expected);
        }
    });

    // #3636: the consumer's realm-aware gate, built from what a realm_admin-style
    // actor is served, must reach the verdict the server reaches for the same
    // read. The server's own decision is the record read itself.
    it('decides a realm-scoped read the way the server does, for an ownOrNull actor', async () => {
        const { data: own } = await suite.client.realm.create(createFakeRealm());
        const { data: foreign } = await suite.client.realm.create(createFakeRealm());

        const password = 'start123-authorization-parity';
        const { data: user } = await suite.client.user.create(createFakeUser({ password, realmId: own.id }));

        for (const name of [PermissionName.PERMISSION_READ, PermissionName.ROLE_READ]) {
            const { data: permission } = await suite.client.permission.getOne(name);

            await suite.client.userPermission.create({
                userId: user.id,
                permissionId: permission.id,
                realmScope: RealmScope.OWN_OR_NULL,
            });
        }

        const { data: ownRole } = await suite.client.role.create(createFakeRole({ realmId: own.id }));
        const { data: foreignRole } = await suite.client.role.create(createFakeRole({ realmId: foreign.id }));
        const roleRepository = suite.dataSource.getRepository(RoleEntity);
        const globalRole = await roleRepository.save(roleRepository.create({ name: randomUUID(), realmId: null }));
        const roles = [ownRole, foreignRole, globalRole];

        expect(roles.map((role) => role.realmId)).toEqual([own.id, foreign.id, null]);

        const grant = await suite.client.token.createWithPassword({
            username: user.name,
            password,
            realm_id: own.id,
        });
        const headers = { Authorization: `Bearer ${grant.access_token}` };
        const introspection = await suite.client.token.introspect({ token: grant.access_token }, { authorizationHeaderInherit: true });
        const response = await httpRequest(suite, 'GET', '/authorization', { headers });

        expect(response.status).toBe(200);

        const evaluator = await createAuthorizationEvaluator({
            catalog: await response.json(),
            grants: introspection.permissions,
            identity: {
                id: user.id,
                type: introspection.sub_kind,
                realmId: introspection.realm_id,
                realmName: introspection.realm_name,
            },
        });

        const names = [PermissionName.ROLE_READ, PermissionName.ROLE_UPDATE, PermissionName.ROLE_DELETE];
        const consumer = await Promise.all(roles.map(async (role) => {
            try {
                await evaluator.evaluateOneOf({
                    name: names,
                    data: new PolicyData({ [BuiltInPolicyType.REALM_MATCH]: role.realmId }),
                });

                return true;
            } catch {
                return false;
            }
        }));
        const server = await Promise.all(roles.map(async (role) => {
            const read = await httpRequest(suite, 'GET', `/roles/${role.id}`, { headers });

            return read.status === 200;
        }));

        expect(server).toEqual([true, false, true]);
        expect(consumer).toEqual(server);
    });

    it('carries the junction policy a grant names, so a restricted grant round-trips into the evaluator', async () => {
        const user = await suite.dataSource.getRepository(UserEntity).findOneByOrFail({ name: 'admin', realm: { name: REALM_MASTER_NAME } });
        const binding = await suite.dataSource.getRepository(PolicyEntity).findOneByOrFail({ type: BuiltInPolicyType.PERMISSION_BINDING });
        const permissionRepository = suite.dataSource.getRepository(PermissionEntity);
        const permissionPolicyRepository = suite.dataSource.getRepository(PermissionPolicyEntity);
        const userPermissionRepository = suite.dataSource.getRepository(UserPermissionEntity);

        const { data: restriction } = await suite.client.policy.create({
            name: randomUUID(),
            type: BuiltInPolicyType.ATTRIBUTES,
            query: { visible: { $eq: true } },
        });
        const permission = await permissionRepository.save(permissionRepository.create({ name: randomUUID() }));

        await permissionPolicyRepository.save(permissionPolicyRepository.create({ permissionId: permission.id, policyId: binding.id }));
        await userPermissionRepository.save(userPermissionRepository.create({
            userId: user.id,
            userRealmId: user.realmId,
            permissionId: permission.id,
            permissionRealmId: null,
            realmScope: 'any',
            policyId: restriction.id,
        }));

        const grant = await suite.client.token.createWithPassword({ username: 'admin', password: 'start123' });
        const introspection = await suite.client.token.introspect({ token: grant.access_token }, { authorizationHeaderInherit: true });
        const entries = (introspection.permissions ?? []).filter((entry: OAuth2TokenPermission) => entry.name === permission.name);

        expect(entries).toEqual([{
            name: permission.name,
            realm_id: null,
            client_id: null,
            realm_scope: 'any',
            policies: [restriction.id],
        }]);

        const catalog : AuthorizationCatalog = JSON.parse(JSON.stringify(await suite.client.authorization.get()));

        expect(catalog.policies[restriction.id]).toMatchObject({
            type: BuiltInPolicyType.ATTRIBUTES,
            query: { visible: { $eq: true } },
        });
        expect(catalog.permissions.some((entry) => entry.policies?.includes(restriction.id))).toBe(false);

        const evaluator = await createAuthorizationEvaluator({
            catalog,
            grants: introspection.permissions,
            identity: {
                id: user.id,
                type: introspection.sub_kind,
                realmId: introspection.realm_id,
                realmName: introspection.realm_name,
            },
        });
        const row = (visible: boolean) => new PolicyData({
            [BuiltInPolicyType.REALM_MATCH]: user.realmId,
            [BuiltInPolicyType.ATTRIBUTES]: { realmId: user.realmId, visible },
        });

        await expect(evaluator.evaluate({ name: permission.name, data: row(true) })).resolves.toBeUndefined();
        await expect(evaluator.evaluate({ name: permission.name, data: row(false) })).rejects.toThrow();

        const compiled = await evaluator.compile({ name: permission.name });

        expect(compiled.verdict).toBe('conditional');

        const predicate = compiled.verdict === 'conditional' ?
            compileFilters(compiled.condition as IFilter | IFilters, { caseSensitive: true }) :
            () => false;

        expect(!!predicate({ realmId: user.realmId, visible: true })).toBe(true);
        expect(!!predicate({ realmId: user.realmId, visible: false })).toBe(false);
    });

    it('reports a grant whose junction policy the catalog cannot project, as a tree no consumer can evaluate', async () => {
        const user = await suite.dataSource.getRepository(UserEntity).findOneByOrFail({ name: 'admin', realm: { name: REALM_MASTER_NAME } });
        const binding = await suite.dataSource.getRepository(PolicyEntity).findOneByOrFail({ type: BuiltInPolicyType.PERMISSION_BINDING });
        const permissionRepository = suite.dataSource.getRepository(PermissionEntity);
        const permissionPolicyRepository = suite.dataSource.getRepository(PermissionPolicyEntity);
        const userPermissionRepository = suite.dataSource.getRepository(UserPermissionEntity);

        const { data: unsupported } = await suite.client.policy.create({ name: randomUUID(), type: 'plan109custom' });
        const permission = await permissionRepository.save(permissionRepository.create({ name: randomUUID() }));

        await permissionPolicyRepository.save(permissionPolicyRepository.create({ permissionId: permission.id, policyId: binding.id }));
        await userPermissionRepository.save(userPermissionRepository.create({
            userId: user.id,
            userRealmId: user.realmId,
            permissionId: permission.id,
            permissionRealmId: null,
            realmScope: 'any',
            policyId: unsupported.id,
        }));

        const grant = await suite.client.token.createWithPassword({ username: 'admin', password: 'start123' });
        const introspection = await suite.client.token.introspect({ token: grant.access_token }, { authorizationHeaderInherit: true });

        expect((introspection.permissions ?? []).filter((entry: OAuth2TokenPermission) => entry.name === permission.name)).toEqual([{
            name: permission.name,
            realm_id: null,
            client_id: null,
            realm_scope: 'any',
            policies: [unsupported.id],
        }]);

        const catalog : AuthorizationCatalog = JSON.parse(JSON.stringify(await suite.client.authorization.get()));

        expect(catalog.policies[unsupported.id]).toEqual({ type: AUTHORIZATION_POLICY_WITHHELD_TYPE });
        expect(catalog.permissions.some((entry) => entry.name === permission.name)).toBe(true);

        const evaluator = await createAuthorizationEvaluator({
            catalog,
            grants: introspection.permissions,
            identity: {
                id: user.id,
                type: introspection.sub_kind,
                realmId: introspection.realm_id,
                realmName: introspection.realm_name,
            },
        });

        await expect(evaluator.evaluate({
            name: permission.name,
            data: new PolicyData({ [BuiltInPolicyType.REALM_MATCH]: user.realmId }),
        })).rejects.toThrow();
        expect(await evaluator.compile({ name: permission.name })).toEqual({ verdict: 'deny' });
    });

    it('decides an inverted binding check over such a grant on the consumer as the server does', async () => {
        const user = await suite.dataSource.getRepository(UserEntity).findOneByOrFail({ name: 'admin', realm: { name: REALM_MASTER_NAME } });
        const permissionRepository = suite.dataSource.getRepository(PermissionEntity);
        const permissionPolicyRepository = suite.dataSource.getRepository(PermissionPolicyEntity);
        const userPermissionRepository = suite.dataSource.getRepository(UserPermissionEntity);

        const { data: unsupported } = await suite.client.policy.create({ name: randomUUID(), type: 'plan109custom' });
        const { data: inverted } = await suite.client.policy.create({
            name: randomUUID(),
            type: BuiltInPolicyType.PERMISSION_BINDING,
            invert: true,
        });

        // a unanimous composite whose unsupported child cannot be evaluated,
        // next to a child that settles false for the admin USER: the composite
        // settles false, so the grant fails and the inverted check passes
        const { data: decisive } = await suite.client.policy.create({
            name: randomUUID(),
            type: BuiltInPolicyType.COMPOSITE,
            decisionStrategy: 'unanimous',
            children: [{ name: randomUUID(), type: 'plan109custom' }],
        });

        await suite.client.policy.create({
            name: randomUUID(),
            type: BuiltInPolicyType.IDENTITY,
            types: ['client'],
            parentId: decisive.id,
        });

        const create = async (policyId?: string) => {
            const permission = await permissionRepository.save(permissionRepository.create({ name: randomUUID() }));

            await permissionPolicyRepository.save(permissionPolicyRepository.create({ permissionId: permission.id, policyId: inverted.id }));

            if (policyId) {
                await userPermissionRepository.save(userPermissionRepository.create({
                    userId: user.id,
                    userRealmId: user.realmId,
                    permissionId: permission.id,
                    permissionRealmId: null,
                    realmScope: 'any',
                    policyId,
                }));
            }

            return permission;
        };

        const held = await create(unsupported.id);
        const unheld = await create();
        const settled = await create(decisive.id);

        const grant = await suite.client.token.createWithPassword({ username: 'admin', password: 'start123' });
        const introspection = await suite.client.token.introspect({ token: grant.access_token }, { authorizationHeaderInherit: true });
        const catalog : AuthorizationCatalog = JSON.parse(JSON.stringify(await suite.client.authorization.get()));

        const evaluator = await createAuthorizationEvaluator({
            catalog,
            grants: introspection.permissions,
            identity: {
                id: user.id,
                type: introspection.sub_kind,
                realmId: introspection.realm_id,
                realmName: introspection.realm_name,
            },
        });
        const consumer = async (name: string) => evaluator.evaluate({ name })
            .then(() => true)
            .catch(() => false);
        const server = async (id: string) => (await suite.client.permission.check(id)).status === 'success';

        expect(await server(held.id)).toBe(false);
        expect(await consumer(held.name)).toBe(false);

        expect(await server(unheld.id)).toBe(true);
        expect(await consumer(unheld.name)).toBe(true);

        // the children travel in the order the tree loads them, which is not fixed
        const { children, ...node } = catalog.policies[decisive.id]!;

        expect(node).toEqual({
            type: BuiltInPolicyType.COMPOSITE,
            decisionStrategy: 'unanimous',
            invert: false,
        });
        expect(children).toHaveLength(2);
        expect(children).toEqual(expect.arrayContaining([
            { type: AUTHORIZATION_POLICY_WITHHELD_TYPE },
            {
                type: BuiltInPolicyType.IDENTITY,
                types: ['client'],
                invert: false,
            },
        ]));
        expect(await server(settled.id)).toBe(true);
        expect(await consumer(settled.name)).toBe(true);
    });
});
