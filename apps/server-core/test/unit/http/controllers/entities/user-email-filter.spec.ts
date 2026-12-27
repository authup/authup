/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { BuiltInPolicyType, RealmScope } from '@authup/access';
import { PermissionName } from '@authup/core-kit';
import type { User } from '@authup/core-kit';
import { Client as HTTPClient } from '@authup/core-http-kit';
import {
    and,
    contains,
    defineQuery,
    eq,
    gte,
    or,
} from '@rapiq/core';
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
    createFakeRealm,
    createFakeRole,
    createFakeUser,
} from '../../../../utils/index.ts';

describe('user email filter', () => {
    const suite = createTestApplication();

    const marker = randomUUID();

    let realmId: string;
    let user: User;
    let foreignUser: User;

    /**
     * A client of the master realm holding the permissions at own reach.
     */
    const createReader = async (
        names: `${PermissionName}`[],
        policyId?: string,
        extra?: { name: `${PermissionName}`, policyId: string },
    ): Promise<HTTPClient> => {
        const secret = randomUUID();
        const { data: client } = await suite.client.client.create({
            ...createFakeClient(),
            realmId,
            authMethod: 'secret',
            tokenBindingMethod: 'none',
            secret,
            secretHashed: false,
            secretEncrypted: false,
        });

        const grants = [
            ...names.map((name) => ({ name, policyId })),
            ...(extra ? [extra] : []),
        ];

        for (const grant of grants) {
            const { data: permission } = await suite.client.permission.getOne(grant.name);

            await suite.client.clientPermission.create({
                clientId: client.id,
                permissionId: permission.id,
                realmScope: RealmScope.OWN,
                ...(grant.policyId ? { policyId: grant.policyId } : {}),
            });
        }

        const token = await suite.client.token.createWithClientCredentials({
            client_id: client.id,
            client_secret: secret,
        });
        const reader = new HTTPClient({ baseURL: suite.baseURL });

        reader.setAuthorizationHeader({ type: 'Bearer', token: token.access_token });

        return reader;
    };

    beforeAll(async () => {
        await suite.setup();

        ({ data: { id: realmId } } = await suite.client.realm.getOne('master'));

        const { data: foreignRealm } = await suite.client.realm.create(createFakeRealm());

        ({ data: user } = await suite.client.user.create({
            ...createFakeUser(),
            email: `own-${marker}@example.com`,
            realmId,
        }));
        ({ data: foreignUser } = await suite.client.user.create({
            ...createFakeUser(),
            email: `foreign-${marker}@example.com`,
            realmId: foreignRealm.id,
        }));
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('should find a user by the whole address', async () => {
        const { data, meta } = await suite.client.user.getMany({ filters: { email: `own-${marker}@example.com` } });

        expect(data.map((row) => row.id)).toEqual([user.id]);
        expect(meta.total).toEqual(1);
    });

    it('should find users by a part of the address', async () => {
        const { data } = await suite.client.user.getMany(defineQuery<User>({ filters: contains('email', marker) }));

        expect(data.map((row) => row.id).sort()).toEqual([user.id, foreignUser.id].sort());
    });

    it('should not count a user outside of the realm the caller reaches', async () => {
        const reader = await createReader([PermissionName.USER_READ]);
        const { data, meta } = await reader.user.getMany(defineQuery<User>({ filters: contains('email', marker) }));

        expect(data.map((row) => row.id)).toEqual([user.id]);
        expect(meta.total).toEqual(1);
    });

    it('should drop a key through a relation the caller reaches in part', async () => {
        const { data: role } = await suite.client.role.create({ ...createFakeRole(), realmId });

        await suite.client.userRole.create({ userId: user.id, roleId: role.id });

        const filters = { roleId: role.id, user: { email: 'nobody@example.com' } };

        expect((await suite.client.userRole.getMany({ filters })).data).toEqual([]);

        const reader = await createReader([PermissionName.USER_READ, PermissionName.USER_ROLE_READ]);

        expect((await reader.userRole.getMany({ filters })).data).toHaveLength(1);
    });

    describe('under a policy that withholds the email', () => {
        let reader: HTTPClient;

        beforeAll(async () => {
            const { data: policy } = await suite.client.policy.create({
                name: `user-email-filter-${marker}`,
                type: BuiltInPolicyType.ATTRIBUTE_NAMES,
                invert: true,
                names: ['email'],
            } as any);

            reader = await createReader([PermissionName.USER_READ], policy.id);
        });

        it('should still list users by name', async () => {
            const { data } = await reader.user.getMany({ filters: { name: user.name } });

            expect(data.map((row) => row.id)).toEqual([user.id]);
        });

        it('should answer no user for a known and an unknown address alike', async () => {
            for (const email of [`own-${marker}@example.com`, 'nobody@example.com']) {
                const { data, meta } = await reader.user.getMany({ filters: { email } });

                expect(data).toEqual([]);
                expect(meta.total).toEqual(0);
            }
        });

        it('should answer no user for the filter inside a disjunction', async () => {
            const { data, meta } = await reader.user.getMany(defineQuery<User>({ filters: or(eq('name', user.name), contains('email', marker)) }));

            expect(data).toEqual([]);
            expect(meta.total).toEqual(0);
        });

        it('should count no user for the filter on the statistic', async () => {
            const query = {
                filters: and(
                    gte('createdAt', new Date(Date.now() - 86_400_000).toISOString()),
                    eq('email', `own-${marker}@example.com`),
                ),
                groups: [{ name: 'bucket', params: ['createdAt', 'day'] }],
                aggregates: ['count'],
            };

            expect((await suite.client.user.getStats(query)).data).not.toEqual([]);
            expect((await reader.user.getStats(query)).data).toEqual([]);
        });
    });

    describe('a key an attribute names policy withholds', () => {
        let policyId: string;
        let reader: HTTPClient;

        beforeAll(async () => {
            await suite.client.user.update(user.id, {
                displayName: 'Withheld Label',
                attributes: { salary: '70000' },
            });

            ({ data: { id: policyId } } = await suite.client.policy.create({
                name: `user-withheld-keys-${marker}`,
                type: BuiltInPolicyType.ATTRIBUTE_NAMES,
                invert: true,
                names: ['displayName', 'attributes.salary'],
            } as any));

            reader = await createReader([PermissionName.USER_READ], policyId);
        });

        it('should answer no user for a filter by it, whatever the read projects and the value is', async () => {
            for (const filters of [
                { displayName: 'Withheld Label' },
                { displayName: 'Another Label' },
                { attributes: { salary: '70000' } },
            ]) {
                const { data, meta } = await reader.user.getMany({ filters, fields: ['id'] } as any);

                expect(data).toEqual([]);
                expect(meta.total).toEqual(0);
            }

            const { data } = await suite.client.user.getMany({ filters: { displayName: 'Withheld Label' }, fields: ['id'] });

            expect(data.map((row) => row.id)).toEqual([user.id]);
        });

        it('should answer no user for a sort by it', async () => {
            const { data, meta } = await reader.user.getMany({ sorts: ['displayName'], fields: ['id'] });

            expect(data).toEqual([]);
            expect(meta.total).toEqual(0);
        });

        it('should leave it out of a read that asks for it, and keep the users', async () => {
            // the last one also for the users that hold no such attribute
            for (const query of [{ fields: ['id', 'displayName'] }, {}, { fields: ['id', 'attributes.salary'] }]) {
                const { data, meta } = await reader.user.getMany({ ...query, filters: { id: user.id } } as any);

                expect(data.map((row) => row.id)).toEqual([user.id]);
                expect(data[0]).not.toHaveProperty('displayName');
                expect(data[0]).not.toHaveProperty('attributes.salary');
                expect(meta.total).toEqual(1);
            }

            const { data } = await suite.client.user.getMany({ fields: ['id', 'displayName', 'attributes.salary'], filters: { id: user.id } });

            expect(data[0]).toMatchObject({ displayName: 'Withheld Label', attributes: { salary: '70000' } });
        });

        it('should leave it out of the record', async () => {
            const { data } = await reader.user.getOne(user.id, { fields: ['id', 'name', 'displayName'] });

            expect(data.name).toEqual(user.name);
            expect(data).not.toHaveProperty('displayName');
        });

        it('should show it on the users another grant allows it for', async () => {
            const { data: rowPolicy } = await suite.client.policy.create({
                name: `user-withheld-keys-shown-${marker}`,
                type: BuiltInPolicyType.ATTRIBUTES,
                invert: false,
                query: { name: user.name },
            } as any);
            const { data: other } = await suite.client.user.create({
                ...createFakeUser(),
                displayName: 'Other Label',
                attributes: { salary: '1' },
                realmId,
            });
            const partial = await createReader([PermissionName.USER_READ], policyId, {
                name: PermissionName.USER_UPDATE,
                policyId: rowPolicy.id,
            });

            const { data, meta } = await partial.user.getMany({
                fields: ['id', 'displayName', 'attributes.salary'],
                filters: { id: [user.id, other.id] },
            } as any);

            expect(meta.total).toEqual(2);
            expect(data.find((row) => row.id === user.id)).toMatchObject({ displayName: 'Withheld Label', attributes: { salary: '70000' } });
            expect(data.find((row) => row.id === other.id)).not.toHaveProperty('displayName');
            expect(data.find((row) => row.id === other.id)).not.toHaveProperty('attributes.salary');

            // a filter by it selects among the users it is shown on
            const matched = await partial.user.getMany({ fields: ['id'], filters: { displayName: ['Withheld Label', 'Other Label'] } });

            expect(matched.data.map((row) => row.id)).toEqual([user.id]);
            expect(matched.meta.total).toEqual(1);
        });

        it('should count and page the users it reaches alone', async () => {
            const query = defineQuery<User>({
                filters: contains('email', marker),
                fields: ['id'],
                pagination: { limit: 1 },
            });

            // the master realm user and the one of the foreign realm match
            expect((await suite.client.user.getMany(query)).meta.total).toEqual(2);

            const { data, meta } = await reader.user.getMany(query);

            expect(data.map((row) => row.id)).toEqual([user.id]);
            expect(meta.total).toEqual(1);
        });

        it('should serve a filter by a key the policy allows', async () => {
            const { data } = await reader.user.getMany({ filters: { name: user.name }, fields: ['id'] });

            expect(data.map((row) => row.id)).toEqual([user.id]);
        });

        it('should serve a filter by the email, which the policy allows', async () => {
            const { data } = await reader.user.getMany({ filters: { email: `own-${marker}@example.com` }, fields: ['id'] });

            expect(data.map((row) => row.id)).toEqual([user.id]);
        });

        it('should withhold the row where only another record is granted the key', async () => {
            const { data: rowPolicy } = await suite.client.policy.create({
                name: `user-withheld-keys-row-${marker}`,
                type: BuiltInPolicyType.ATTRIBUTES,
                invert: false,
                query: { name: 'nobody' },
            } as any);
            const partial = await createReader([PermissionName.USER_READ], policyId, {
                name: PermissionName.USER_UPDATE,
                policyId: rowPolicy.id,
            });

            const withheld = await partial.user.getMany({ filters: { displayName: 'Withheld Label' }, fields: ['id'] });
            const served = await partial.user.getMany({ filters: { name: user.name }, fields: ['id'] });

            expect(withheld.data).toEqual([]);
            expect(served.data.map((row) => row.id)).toEqual([user.id]);
        });

        it('should answer no row on a list that judges its rows by their owner', async () => {
            const { data: policy } = await suite.client.policy.create({
                name: `user-attribute-withheld-keys-${marker}`,
                type: BuiltInPolicyType.ATTRIBUTE_NAMES,
                invert: true,
                names: ['updatedAt'],
            } as any);
            const attributeReader = await createReader([PermissionName.USER_READ], policy.id);

            const served = await attributeReader.userAttribute.getMany({ filters: { name: 'salary', userId: user.id }, fields: ['id'] });
            const withheld = await attributeReader.userAttribute.getMany({ sorts: ['-updatedAt'], fields: ['id'] });

            expect(served.data).toHaveLength(1);
            expect(withheld.data).toEqual([]);
            expect(withheld.meta.total).toEqual(0);
        });

        it('should narrow a self-service list to the own rows', async () => {
            const createSelfReader = async (permissionName: `${PermissionName}`) => {
                const { data: policy } = await suite.client.policy.create({
                    name: `${permissionName}-withheld-keys-${marker}`,
                    type: BuiltInPolicyType.ATTRIBUTE_NAMES,
                    invert: true,
                    names: ['createdAt'],
                } as any);

                return createReader([permissionName], policy.id);
            };

            const sessionReader = await createSelfReader(PermissionName.SESSION_READ);
            const sessions = await sessionReader.session.getMany({ sorts: ['-createdAt'] });

            // its token's session, of the many the realm holds
            expect(sessions.data).toHaveLength(1);
            expect(sessions.meta.total).toEqual(1);

            const consentReader = await createSelfReader(PermissionName.CONSENT_READ);
            const consents = await consentReader.consent.getMany({ sorts: ['-createdAt'] });

            expect(consents.meta.total).toEqual(0);
        });
    });
});
