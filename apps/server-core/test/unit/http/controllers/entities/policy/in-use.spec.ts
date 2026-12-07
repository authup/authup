/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType } from '@authup/access';
import type { Event } from '@authup/core-kit';
import { EntityType, EventName } from '@authup/core-kit';
import { ErrorCode } from '@authup/errors';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { createTestApplication } from '../../../../../app/index.ts';
import {
    createFakeClient,
    createFakePermission,
    createFakeRealm,
    createFakeRole,
    createFakeUser,
    expectClientError,
} from '../../../../../utils/index.ts';
import { createFakeTimePolicy } from '../../../../../utils/domains/policy.ts';

describe('policy (in use)', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    async function expectInUse(policyId: string) {
        await expectClientError(
            () => suite.client.policy.delete(policyId),
            { status: 409, code: ErrorCode.ENTITY_CONFLICT },
        );

        const { data } = await suite.client.policy.getOne(policyId);

        expect(data.id).toEqual(policyId);
    }

    it('refuses while a grant narrows with it, allows once detached', async () => {
        const { data: policy } = await suite.client.policy.create(createFakeTimePolicy());
        const { data: role } = await suite.client.role.create(createFakeRole());
        const { data: permission } = await suite.client.permission.create(createFakePermission());
        const { data: grant } = await suite.client.rolePermission.create({
            roleId: role.id,
            permissionId: permission.id,
            policyId: policy.id,
        });

        expect(grant.policyId).toEqual(policy.id);

        await expectInUse(policy.id);

        await suite.client.rolePermission.delete(grant.id);
        await suite.client.policy.delete(policy.id);
    });

    it('refuses while a client gates its access with it', async () => {
        const { data: policy } = await suite.client.policy.create(createFakeTimePolicy());
        const { data: client } = await suite.client.client.create(createFakeClient());

        await suite.client.client.update(client.id, { accessPolicyId: policy.id });

        await expectInUse(policy.id);

        await suite.client.client.update(client.id, { accessPolicyId: null });
        await suite.client.policy.delete(policy.id);
    });

    it('refuses while a permission is bound to it', async () => {
        const { data: policy } = await suite.client.policy.create(createFakeTimePolicy());
        const { data: permission } = await suite.client.permission.create(createFakePermission());
        const { data: binding } = await suite.client.permissionPolicy.create({
            permissionId: permission.id,
            policyId: policy.id,
        });

        await expectInUse(policy.id);

        await suite.client.permissionPolicy.delete(binding.id);
        await suite.client.policy.delete(policy.id);
    });

    it('refuses while a policy of the subtree is in use', async () => {
        const { data: parent } = await suite.client.policy.createBuiltIn({
            name: 'in-use-parent',
            type: BuiltInPolicyType.COMPOSITE,
            invert: false,
            children: [createFakeTimePolicy({ name: 'in-use-child' })],
        });
        const { data: [child] } = await suite.client.policy.getMany({ filters: { parentId: parent.id } });
        const { data: user } = await suite.client.user.create(createFakeUser());
        const { data: permission } = await suite.client.permission.create(createFakePermission());
        const { data: grant } = await suite.client.userPermission.create({
            userId: user.id,
            permissionId: permission.id,
            policyId: child.id,
        });

        await expectInUse(parent.id);

        await suite.client.userPermission.delete(grant.id);
        await suite.client.policy.delete(parent.id);
    });

    it('still deletes a realm whose grants use its policies', async () => {
        const { data: realm } = await suite.client.realm.create(createFakeRealm());
        const { data: policy } = await suite.client.policy.create(createFakeTimePolicy({ realmId: realm.id }));
        const { data: role } = await suite.client.role.create(createFakeRole({ realmId: realm.id }));
        const { data: permission } = await suite.client.permission.create(createFakePermission({ realmId: realm.id }));
        const { data: client } = await suite.client.client.create(createFakeClient({ realmId: realm.id }));

        await suite.client.rolePermission.create({
            roleId: role.id,
            permissionId: permission.id,
            policyId: policy.id,
        });
        await suite.client.client.update(client.id, { accessPolicyId: policy.id });

        await suite.client.realm.delete(realm.id);

        await expectClientError(() => suite.client.realm.getOne(realm.id), { status: 404 });
    });
});

describe('client delete (owned definitions)', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    async function deletedOf(refType: string, refId: string, type: string): Promise<string[]> {
        const { data } = await suite.client.event.getMany({
            filters: {
                'references.refType': refType,
                'references.refId': refId,
            },
            pagination: { limit: 100 },
        });

        return (data as Event[])
            .filter((event) => event.refType === type && event.name === EventName.DELETED)
            .map((event) => event.refId!);
    }

    it('removes the roles and permissions the client owns, audited', async () => {
        const { data: client } = await suite.client.client.create(createFakeClient());
        const { data: role } = await suite.client.role.create(createFakeRole({ clientId: client.id }));
        const { data: permission } = await suite.client.permission.create(createFakePermission({ clientId: client.id }));
        const { data: user } = await suite.client.user.create(createFakeUser());
        const { data: userRole } = await suite.client.userRole.create({ userId: user.id, roleId: role.id });

        await suite.client.client.delete(client.id);

        await expectClientError(() => suite.client.role.getOne(role.id), { status: 404 });
        await expectClientError(() => suite.client.permission.getOne(permission.id), { status: 404 });

        expect(await deletedOf(EntityType.ROLE, role.id, EntityType.ROLE)).toEqual([role.id]);
        expect(await deletedOf(EntityType.PERMISSION, permission.id, EntityType.PERMISSION)).toEqual([permission.id]);
        expect(await deletedOf(EntityType.USER, user.id, EntityType.USER_ROLE)).toEqual([userRole.id]);
    });
});
