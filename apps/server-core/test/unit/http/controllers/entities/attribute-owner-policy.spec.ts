/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType } from '@authup/access';
import { Client as HTTPClient } from '@authup/core-http-kit';
import { PermissionName } from '@authup/core-kit';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { createTestApplication } from '../../../../app/index.ts';
import {
    createFakeClient,
    createFakeRole,
    createFakeUser,
    expectClientError,
} from '../../../../utils/index.ts';

/**
 * A policy on a user or role grant is written against the user or role, and
 * decides the custom attributes of it the same way.
 */
describe.each(['user', 'role'] as const)('policy of a %s grant on its custom attributes', (type) => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    const createOwner = async () => {
        const { data } = type === 'user' ?
            await suite.client.user.create(createFakeUser()) :
            await suite.client.role.create(createFakeRole());

        return data;
    };

    const attributes = (client: HTTPClient) => (type === 'user' ? client.userAttribute : client.roleAttribute) as any;

    const ownerKey = `${type}Id`;

    /** A client whose read and update grants on the type carry the policy. */
    const createActor = async (policy: Record<string, any>) => {
        const secret = 'attribute-owner-policy';
        const { data: client } = await suite.client.client.create({
            ...createFakeClient(),
            secret,
            secretHashed: false,
            secretEncrypted: false,
        });
        const { data: created } = await suite.client.policy.create({
            name: `attribute-owner-${client.id}`,
            ...policy,
        } as any);

        const names = type === 'user' ?
            [PermissionName.USER_READ, PermissionName.USER_UPDATE] :
            [PermissionName.ROLE_READ, PermissionName.ROLE_UPDATE];

        for (const name of names) {
            const { data: permission } = await suite.client.permission.getOne(name);

            await suite.client.clientPermission.create({
                clientId: client.id,
                permissionId: permission.id,
                policyId: created.id,
                realmScope: 'any',
            } as any);
        }

        const token = await suite.client.token.createWithClientCredentials({ client_id: client.id, client_secret: secret });
        const actor = new HTTPClient({ baseURL: suite.baseURL });

        actor.setAuthorizationHeader({ type: 'Bearer', token: token.access_token });

        return attributes(actor);
    };

    it('judges the name of the owner, not the name of the attribute', async () => {
        const excluded = await createOwner();
        const other = await createOwner();
        const actor = await createActor({
            type: BuiltInPolicyType.ATTRIBUTES,
            query: { name: excluded.name },
            invert: true,
        });

        const { data: row } = await attributes(suite.client).create({
            [ownerKey]: excluded.id,
            name: 'tier',
            value: 'a',
        });

        await expectClientError(() => actor.create({
            [ownerKey]: excluded.id,
            name: 'color',
            value: 'a',
        }), { status: 403 });
        await expectClientError(() => actor.update(row.id, { value: 'b' }), { status: 403 });
        await expectClientError(() => actor.getOne(row.id), { status: 403 });
        await expectClientError(() => actor.delete(row.id), { status: 403 });

        // an attribute carrying the excluded owner's name is no such owner
        const { data: created } = await actor.create({
            [ownerKey]: other.id,
            name: excluded.name,
            value: 'a',
        });

        await actor.update(created.id, { value: 'b' });
        expect((await actor.getOne(created.id)).data.value).toEqual('b');

        const list = await actor.getMany({ filters: { [ownerKey]: [excluded.id, other.id] }, fields: ['value'] });

        expect(list.data.map((entry: any) => entry.value)).toEqual(['b']);

        await actor.delete(created.id);
    });

    it('names the attribute alone, not the columns of its owner', async () => {
        const owner = await createOwner();
        const actor = await createActor({
            type: BuiltInPolicyType.ATTRIBUTE_NAMES,
            names: ['name', 'displayName', 'attributes.tier'],
            invert: true,
        });

        const { data: created } = await actor.create({
            [ownerKey]: owner.id,
            name: 'color',
            value: 'red',
        });

        await actor.update(created.id, { value: 'blue' });
        expect((await actor.getOne(created.id)).data.value).toEqual('blue');

        await expectClientError(() => actor.update(created.id, { name: 'tier' }), { status: 403 });
        await expectClientError(() => actor.create({
            [ownerKey]: owner.id,
            name: 'tier',
            value: { level: 1 },
        }), { status: 403 });

        await actor.delete(created.id);
    });

    it('judges a list by the attribute and by the keys of its query', async () => {
        const owner = await createOwner();

        for (const name of ['tier', 'color']) {
            await attributes(suite.client).create({
                [ownerKey]: owner.id,
                name,
                value: 'a',
            });
        }

        const actor = await createActor({
            type: BuiltInPolicyType.ATTRIBUTE_NAMES,
            names: ['attributes.color', ownerKey],
        });

        const { data } = await actor.getMany({ filters: { [ownerKey]: owner.id } });

        expect(data.map((entry: any) => entry.name)).toEqual(['color']);

        // a key the list supports, which the allowlist does not name
        const query = { filters: { [ownerKey]: owner.id, name: 'color' } };

        expect((await attributes(suite.client).getMany(query)).data).toHaveLength(1);
        await expectClientError(() => actor.getMany(query), { status: 400 });
    });

    it('allows exactly the attribute an allowlist names', async () => {
        const owner = await createOwner();
        const actor = await createActor({
            type: BuiltInPolicyType.ATTRIBUTE_NAMES,
            names: ['attributes.color'],
        });

        const { data: created } = await actor.create({
            [ownerKey]: owner.id,
            name: 'color',
            value: 'red',
        });

        await actor.update(created.id, { value: 'blue' });
        await expectClientError(() => actor.update(created.id, { name: 'tier' }), { status: 403 });
        await expectClientError(() => actor.create({
            [ownerKey]: owner.id,
            name: 'tier',
            value: 'a',
        }), { status: 403 });
        await actor.delete(created.id);
    });
});
