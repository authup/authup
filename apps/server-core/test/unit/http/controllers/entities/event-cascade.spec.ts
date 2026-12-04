/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Event } from '@authup/core-kit';
import { EntityType, EventName } from '@authup/core-kit';
import { BuiltInPolicyType } from '@authup/access';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { RoleEntity, UserRoleEntity } from '../../../../../src/adapters/database/domains/index.ts';
import { DatabaseInjectionKey } from '../../../../../src/app/modules/database/index.ts';
import { removeEntityDependents } from '../../../../../src/app/modules/database/repositories/entity/index.ts';
import { createTestApplication } from '../../../../app/index.ts';
import {
    createFakeClient,
    createFakeOAuth2IdentityProvider,
    createFakePermission,
    createFakeRealm,
    createFakeRole,
    createFakeUser,
} from '../../../../utils/index.ts';
import { createFakeTimePolicy } from '../../../../utils/domains/policy.ts';

describe('event (cascaded deletes)', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    async function listBy(refType: string, refId: string): Promise<Event[]> {
        const { data } = await suite.client.event.getMany({
            filters: {
                'references.refType': refType,
                'references.refId': refId,
            },
            pagination: { limit: 100 },
        });

        return data;
    }

    function deletedOf(events: Event[], refType: string) : string[] {
        return events
            .filter((event) => event.refType === refType && event.name === EventName.DELETED)
            .map((event) => event.refId!);
    }

    it('records the assignments a role delete removes', async () => {
        const { data: role } = await suite.client.role.create(createFakeRole());
        const { data: user } = await suite.client.user.create(createFakeUser());
        const { data: client } = await suite.client.client.create(createFakeClient());
        const { data: permission } = await suite.client.permission.create(createFakePermission());

        const { data: userRole } = await suite.client.userRole.create({ userId: user.id, roleId: role.id });
        const { data: clientRole } = await suite.client.clientRole.create({ clientId: client.id, roleId: role.id });
        const { data: rolePermission } = await suite.client.rolePermission.create({
            roleId: role.id,
            permissionId: permission.id,
        });
        const { data: attribute } = await suite.client.roleAttribute.create({
            roleId: role.id,
            name: 'cascade',
            value: 'cascade',
        });

        await suite.client.role.delete(role.id);

        expect(deletedOf(await listBy(EntityType.USER, user.id), EntityType.USER_ROLE)).toEqual([userRole.id]);
        expect(deletedOf(await listBy(EntityType.CLIENT, client.id), EntityType.CLIENT_ROLE)).toEqual([clientRole.id]);
        expect(deletedOf(await listBy(EntityType.PERMISSION, permission.id), EntityType.ROLE_PERMISSION))
            .toEqual([rolePermission.id]);

        const roleEvents = await listBy(EntityType.ROLE, role.id);

        expect(deletedOf(roleEvents, EntityType.ROLE_ATTRIBUTE)).toEqual([attribute.id]);
        expect(deletedOf(roleEvents, EntityType.ROLE)).toEqual([role.id]);
    });

    it('records the rows a user delete removes', async () => {
        const { data: user } = await suite.client.user.create(createFakeUser());
        const { data: permission } = await suite.client.permission.create(createFakePermission());
        const { data: userPermission } = await suite.client.userPermission.create({
            userId: user.id,
            permissionId: permission.id,
        });
        const { data: attribute } = await suite.client.userAttribute.create({
            userId: user.id,
            name: 'cascade',
            value: 'cascade',
        });

        await suite.client.user.delete(user.id);

        const events = await listBy(EntityType.USER, user.id);

        expect(deletedOf(events, EntityType.USER_PERMISSION)).toEqual([userPermission.id]);
        expect(deletedOf(events, EntityType.USER_ATTRIBUTE)).toEqual([attribute.id]);
        expect(deletedOf(events, EntityType.USER)).toEqual([user.id]);
    });

    it('records the mappings an identity provider delete removes', async () => {
        const { data: role } = await suite.client.role.create(createFakeRole());
        const { data: provider } = await suite.client.identityProvider.create(createFakeOAuth2IdentityProvider());
        const { data: mapping } = await suite.client.identityProviderRoleMapping.create({
            providerId: provider.id,
            roleId: role.id,
        });

        await suite.client.identityProvider.delete(provider.id);

        expect(deletedOf(await listBy(EntityType.ROLE, role.id), EntityType.IDENTITY_PROVIDER_ROLE_MAPPING))
            .toEqual([mapping.id]);
    });

    it('records every policy of a deleted subtree and what hangs off it', async () => {
        const { data: parent } = await suite.client.policy.createBuiltIn({
            name: 'cascade-parent',
            type: BuiltInPolicyType.COMPOSITE,
            invert: false,
            children: [createFakeTimePolicy({ name: 'cascade-child' })],
        });
        const { data: [child] } = await suite.client.policy.getMany({ filters: { parentId: parent.id } });
        const { data: permission } = await suite.client.permission.create(createFakePermission());
        const { data: permissionPolicy } = await suite.client.permissionPolicy.create({
            permissionId: permission.id,
            policyId: child.id,
        });

        await suite.client.policy.delete(parent.id);

        const childEvents = await listBy(EntityType.POLICY, child.id);

        expect(deletedOf(childEvents, EntityType.POLICY)).toEqual([child.id]);
        expect(deletedOf(childEvents, EntityType.POLICY_ATTRIBUTE).length).toBeGreaterThan(0);
        expect(deletedOf(await listBy(EntityType.PERMISSION, permission.id), EntityType.PERMISSION_POLICY))
            .toEqual([permissionPolicy.id]);
    });

    it('leaves the content of a deleted realm to the database', async () => {
        const { data: realm } = await suite.client.realm.create(createFakeRealm());
        const { data: role } = await suite.client.role.create(createFakeRole({ realmId: realm.id }));
        const { data: user } = await suite.client.user.create(createFakeUser({ realmId: realm.id }));

        await suite.client.userRole.create({ userId: user.id, roleId: role.id });

        await suite.client.realm.delete(realm.id);

        const events = await listBy(EntityType.USER, user.id);

        expect(deletedOf(events, EntityType.USER_ROLE)).toEqual([]);
        expect(deletedOf(events, EntityType.USER)).toEqual([]);
        expect(deletedOf(await listBy(EntityType.REALM, realm.id), EntityType.REALM)).toEqual([realm.id]);
    });

    it('removes the dependents chunk by chunk', async () => {
        const { data: role } = await suite.client.role.create(createFakeRole());
        const ids : string[] = [];

        for (let i = 0; i < 5; i++) {
            const { data: user } = await suite.client.user.create(createFakeUser());
            const { data: userRole } = await suite.client.userRole.create({ userId: user.id, roleId: role.id });

            ids.push(userRole.id);
        }

        const dataSource = suite.container.resolve(DatabaseInjectionKey.DataSource);

        await removeEntityDependents(dataSource.manager, RoleEntity, role.id, { chunkSize: 2 });

        expect(await dataSource.getRepository(UserRoleEntity).countBy({ roleId: role.id })).toEqual(0);
        expect(await dataSource.getRepository(RoleEntity).countBy({ id: role.id })).toEqual(1);
        expect(deletedOf(await listBy(EntityType.ROLE, role.id), EntityType.USER_ROLE).sort()).toEqual(ids.sort());
    });
});
