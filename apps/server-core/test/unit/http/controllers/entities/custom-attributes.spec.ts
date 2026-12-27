/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import type { AttributeValue } from 'repoly';
import { AttributeKind, AttributeValueType, isEntityNotFoundError } from 'repoly';
import {
    IdentityProviderAttributeEntity,
    RoleAttributeEntity,
    UserAttributeEntity,
} from '../../../../../src/adapters/database/domains/index.ts';
import { hashAttributeValue } from '@repoly/typeorm';
import { convertLegacyAttributes } from '../../../../../src/app/modules/database/repositories/attribute/index.ts';
import { UserAttributeRepositoryAdapter } from '../../../../../src/app/modules/database/repositories/user-attribute/index.ts';
import { createTestApplication } from '../../../../app/index.ts';
import {
    createFakeOAuth2IdentityProvider,
    createFakeRole,
    createFakeUser,
    expectClientError,
    httpRequest,
} from '../../../../utils/index.ts';

describe('src/http/controllers (custom attributes)', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    async function get(path: string) : Promise<{ status: number, body: Record<string, any> }> {
        const response = await httpRequest(suite, 'GET', path, { headers: { authorization: `Basic ${Buffer.from('admin:start123').toBase64()}` } });

        return { status: response.status, body: await response.json() };
    }

    async function findUserIds(query: string, ids: string[]) : Promise<string[]> {
        const { status, body } = await get(`/users?${query}&filter[id]=${ids.join(',')}`);

        expect(status).toEqual(200);

        return (body.data as { id: string }[]).map((row) => row.id).sort();
    }

    it('should filter by a served key alone, backed by its value index', async () => {
        const marker = `alone-${Date.now()}`;
        const { data: user } = await suite.client.user.create({
            ...createFakeUser(),
            attributes: { cohort: marker },
        });
        const { data: role } = await suite.client.role.create({
            ...createFakeRole(),
            attributes: { cohort: marker },
        });

        const users = await get(`/users?filter[attributes.cohort]=${marker}`);

        expect(users.status).toEqual(200);
        expect(users.body.data.map((row: { id: string }) => row.id)).toEqual([user.id]);

        const roles = await get(`/roles?filter[attributes.cohort]=${marker}`);

        expect(roles.status).toEqual(200);
        expect(roles.body.data.map((row: { id: string }) => row.id)).toEqual([role.id]);

        const locale = await get('/users?filter[locale]=fr');

        expect(locale.status).toEqual(200);
    });

    it('should write, merge and delete user attributes through the user body', async () => {
        const { data: created } = await suite.client.user.create({
            ...createFakeUser(),
            attributes: {
                department: 'sales',
                level: 3,
                tags: ['a', 'b'],
            },
        });

        expect(created.attributes).toEqual({
            department: 'sales',
            level: 3,
            tags: ['a', 'b'],
        });

        const { data: updated } = await suite.client.user.update(created.id, { attributes: { level: null, region: 'eu' } });

        expect(updated.attributes).toEqual({
            department: 'sales',
            tags: ['a', 'b'],
            region: 'eu',
        });

        const { body } = await get(`/users/${created.id}?fields=%2Battributes`);

        expect(body.data.attributes).toEqual({
            department: 'sales',
            tags: ['a', 'b'],
            region: 'eu',
        });
        expect(body.data.department).toBeUndefined();

        const { body: list } = await get(`/users?filter[id]=${created.id}`);

        expect(list.data[0].attributes).toBeUndefined();

        await suite.client.user.delete(created.id);
    });

    it('should find a text attribute whose value reads as another type', async () => {
        const values : AttributeValue[] = [
            '007',
            7,
            '1e3',
            '1234567890123456789',
            'null',
            'true',
            true,
            [7],
        ];
        const users = await Promise.all(values.map(async (code) => {
            const { data } = await suite.client.user.create({ ...createFakeUser(), attributes: { code } });

            return data;
        }));
        const ids = users.map((user) => user.id);

        const find = async (code: string) => {
            const { data } = await suite.client.user.getMany({ filters: { 'attributes.code': code, id: ids } as any });

            return data.map((user) => values[ids.indexOf(user.id)]);
        };

        expect(await find('007')).toEqual(['007']);
        expect(await find('7')).toEqual([7]);
        expect(await find('1e3')).toEqual(['1e3']);
        expect(await find('1234567890123456789')).toEqual(['1234567890123456789']);
        expect(await find('null')).toEqual(['null']);
        expect(new Set(await find('true'))).toEqual(new Set(['true', true]));
        expect(await find('[7]')).toEqual([]);

        // the bracket dialect reads the same, a bare null stays the null check
        expect(await findUserIds('filter[attributes.code]=007', ids)).toEqual([ids[0]]);
        expect(await findUserIds('filter[attributes.code]=007,7', ids)).toEqual([ids[0], ids[1]].sort());
        expect(await findUserIds('filter[attributes.code]=null', ids)).toEqual([]);

        await Promise.all(ids.map((id) => suite.client.user.delete(id)));
    });

    it('should filter users by attribute, one condition per key', async () => {
        const sets : Record<string, AttributeValue>[] = [
            { department: 'sales', location: 'berlin' },
            { department: 'sales', location: 'paris' },
            {
                department: 'it',
                location: 'berlin',
                'app.theme': 'dark',
            },
            { level: 3 },
            { level: '3' },
        ];
        const users = await Promise.all(sets.map(async (attributes) => (await suite.client.user.create({ ...createFakeUser(), attributes })).data));
        const ids = users.map((user) => user.id);

        expect(await findUserIds('filter[attributes.department]=sales', ids))
            .toEqual([users[0].id, users[1].id].sort());
        expect(await findUserIds('filter[attributes.department]=sales&filter[attributes.location]=berlin', ids))
            .toEqual([users[0].id]);
        expect(await findUserIds('filter[attributes.app.theme]=dark', ids))
            .toEqual([users[2].id]);
        // a coerced number matches the number and the same text
        expect(await findUserIds('filter[attributes.level]=3', ids))
            .toEqual([users[3].id, users[4].id].sort());

        const lower = encodeURIComponent(`>=${new Date(Date.now() - 86_400_000).toISOString()}`);
        const stats = await get(
            `/users/@stats?filter[attributes.department]=sales&filter[id]=${ids.join(',')}` +
            `&filter[createdAt]=${lower}&group=bucket(createdAt,day)&aggregate=count`,
        );

        expect(stats.status).toEqual(200);
        expect(stats.body.meta.total).toEqual(2);

        await Promise.all(ids.map((id) => suite.client.user.delete(id)));
    });

    it('should read legacy rows as before and filter one once written again', async () => {
        const { data: user } = await suite.client.user.create(createFakeUser());
        const rows = suite.dataSource.getRepository(UserAttributeEntity);

        // rows from before value types: no type, so the column default
        // `legacy`, and no hash until their next write
        await rows.insert([
            {
                name: 'team',
                value: 'sales',
                userId: user.id,
                realmId: user.realmId,
            },
            {
                name: 'quoted',
                value: '"x"',
                userId: user.id,
                realmId: user.realmId,
            },
            {
                name: 'flag',
                value: 'true',
                userId: user.id,
                realmId: user.realmId,
            },
            {
                // typed, but from before the hash
                name: 'region',
                kind: AttributeKind.CUSTOM,
                valueType: AttributeValueType.STRING,
                value: 'eu',
                userId: user.id,
                realmId: user.realmId,
            },
        ]);

        const { body } = await get(`/users/${user.id}?fields=%2Battributes`);

        expect(body.data.attributes).toEqual({
            team: 'sales',
            quoted: 'x',
            flag: true,
            region: 'eu',
        });
        expect(await findUserIds('filter[attributes.team]=sales', [user.id])).toEqual([]);
        expect(await findUserIds('filter[attributes.region]=eu', [user.id])).toEqual([]);

        // the same value: the write still stores the missing hash
        await suite.client.user.update(user.id, { attributes: { region: 'eu' } });

        expect(await findUserIds('filter[attributes.region]=eu', [user.id])).toEqual([user.id]);

        await suite.client.user.update(user.id, { attributes: { team: 'sales' } });

        expect(await findUserIds('filter[attributes.team]=sales', [user.id])).toEqual([user.id]);

        await suite.client.user.delete(user.id);
    });

    it('should hash a legacy value over the cap when its row is written without a value', async () => {
        const { data: user } = await suite.client.user.create(createFakeUser());
        const long = 'y'.repeat(5000);

        await suite.dataSource.getRepository(UserAttributeEntity).insert({
            name: 'essay',
            value: long,
            userId: user.id,
            realmId: user.realmId,
        });

        await expectClientError(
            () => suite.client.user.update(user.id, { attributes: { essay: long } }),
            { status: 400 },
        );

        const { data: rows } = await suite.client.userAttribute.getMany({ filters: { userId: user.id, name: 'essay' } });

        expect(rows).toHaveLength(1);

        await suite.client.userAttribute.update(rows[0].id, {});

        expect(await findUserIds(`filter[attributes.essay]=${long}`, [user.id])).toEqual([user.id]);

        const { body } = await get(`/users/${user.id}?fields=%2Battributes`);

        expect(body.data.attributes.essay).toEqual(long);

        await suite.client.user.delete(user.id);
    });

    // a key stored before the rule for keys existed
    it('should update the value of a row whose key the rule refuses', async () => {
        const { data: user } = await suite.client.user.create(createFakeUser());
        const { data: role } = await suite.client.role.create(createFakeRole());
        const name = 'favorite color';

        const { identifiers: [{ id: userAttributeId }] } = await suite.dataSource.getRepository(UserAttributeEntity).insert({
            name,
            value: 'red',
            userId: user.id,
            realmId: user.realmId,
        });
        const { identifiers: [{ id: roleAttributeId }] } = await suite.dataSource.getRepository(RoleAttributeEntity).insert({
            name,
            value: 'red',
            roleId: role.id,
            realmId: role.realmId,
        });

        const assertEditable = async <T extends {
            id: string, 
            name: string, 
            value: AttributeValue 
        }>(
            api: {
                update: (id: string, data: { name?: string, value?: string }) => Promise<{ data: T }>,
                getOne: (id: string) => Promise<{ data: T }>,
            },
            id: string,
        ) => {
            expect((await api.update(id, { value: 'blue' })).data).toMatchObject({
                id, 
                name, 
                value: 'blue', 
            });
            // the console posts the name back
            expect((await api.update(id, { name, value: 'green' })).data).toMatchObject({
                id, 
                name, 
                value: 'green', 
            });
            expect((await api.getOne(id)).data).toMatchObject({ name, value: 'green' });

            await expectClientError(() => api.update(id, { name: 'other color' }), { status: 400 });
        };

        await assertEditable(suite.client.userAttribute, userAttributeId);
        await assertEditable(suite.client.roleAttribute, roleAttributeId);

        await suite.client.user.delete(user.id);
        await suite.client.role.delete(role.id);
    });

    it('should refuse an invalid attribute key and drop a sort on an attribute', async () => {
        await expectClientError(
            () => suite.client.user.create({ ...createFakeUser(), attributes: { 'a b': 1 } }),
            { status: 400 },
        );

        // a map has no order: the sort is dropped like any key not allowed
        const { status } = await get('/users?sort=attributes.department');

        expect(status).toEqual(200);
    });

    it('should filter a custom key named like a timestamp column by equality', async () => {
        const marker = `ts-${Date.now()}`;
        const { data: user } = await suite.client.user.create({
            ...createFakeUser(),
            attributes: { createdAt: marker },
        });

        expect(await findUserIds(`filter[attributes.createdAt]=${marker}`, [user.id])).toEqual([user.id]);

        await expectClientError(
            () => suite.client.user.getMany({ filters: { createdAt: '2026-01-01' } }),
            { status: 400 },
        );

        await suite.client.user.delete(user.id);
    });

    it('should hold an entity to 100 custom attributes', async () => {
        const full = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`k${i}`, i]));
        const { data: created } = await suite.client.user.create({ ...createFakeUser(), attributes: full });

        expect(Object.keys(created.attributes ?? {})).toHaveLength(100);

        await expectClientError(
            () => suite.client.user.update(created.id, { attributes: { extra: 1 } }),
            { status: 400 },
        );

        // the refused write leaves the user's own fields untouched as well
        await expectClientError(
            () => suite.client.user.update(created.id, { displayName: 'refused-write', attributes: { extra: 1 } }),
            { status: 400 },
        );

        const { data: unchanged } = await suite.client.user.getOne(created.id);

        expect(unchanged.displayName).not.toEqual('refused-write');

        // a deletion marker adds no key: 100 kept, one dropped, one added
        await suite.client.user.update(created.id, {
            attributes: {
                ...full,
                k1: null,
                other: 1,
            },
        });

        // replacing one key stays within the bound
        const { data: swapped } = await suite.client.user.update(created.id, { attributes: { k0: null, extra: 1 } });

        expect(swapped.attributes?.extra).toEqual(1);

        await suite.client.user.delete(created.id);
    });

    // a stale update of a row deleted meanwhile must not insert it again:
    // delete x, create y, then save x would hold 101 (#4055 review)
    it('should refuse a stale update of a deleted row at the bound', async () => {
        const attributes = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`k${i}`, i]));
        const { data: created } = await suite.client.user.create({ ...createFakeUser(), attributes });

        const adapter = new UserAttributeRepositoryAdapter(suite.dataSource.getRepository(UserAttributeEntity));
        const stale = await adapter.findOneBy({ userId: created.id, name: 'k0' });

        expect(stale).toBeTruthy();

        await suite.client.userAttribute.delete(stale!.id);
        await suite.client.userAttribute.create({
            userId: created.id,
            name: 'replacement',
            value: 1,
        });

        stale!.value = 'changed';

        await expect(adapter.save(stale!)).rejects.toSatisfy(isEntityNotFoundError);

        const count = await suite.dataSource.getRepository(UserAttributeEntity).countBy({
            userId: created.id,
            kind: AttributeKind.CUSTOM,
        });

        expect(count).toEqual(100);

        // an ordinary update at the bound stays valid
        const current = await adapter.findOneBy({ userId: created.id, name: 'k1' });

        current!.value = 'updated';

        await expect(adapter.save(current!)).resolves.toMatchObject({ value: 'updated' });

        await suite.client.user.delete(created.id);
    });

    it('should hold an entity to 100 custom attributes through the user-attributes endpoint', async () => {
        const attributes = Object.fromEntries(Array.from({ length: 99 }, (_, i) => [`k${i}`, i]));
        const { data: created } = await suite.client.user.create({ ...createFakeUser(), attributes });

        await suite.client.userAttribute.create({
            userId: created.id,
            name: 'last',
            value: 1,
        });

        await expectClientError(
            () => suite.client.userAttribute.create({
                userId: created.id,
                name: 'beyond',
                value: 1,
            }),
            { status: 400 },
        );

        const count = await suite.dataSource.getRepository(UserAttributeEntity).countBy({
            userId: created.id,
            kind: AttributeKind.CUSTOM,
        });

        expect(count).toEqual(100);

        await suite.client.user.delete(created.id);
    });

    it('should write and validate the user preferences as fields', async () => {
        const { data: created } = await suite.client.user.create({
            ...createFakeUser(),
            locale: 'de-DE',
            colorMode: 'dark',
        });

        expect(created.locale).toEqual('de-DE');
        expect(created.colorMode).toEqual('dark');

        const { data: read } = await suite.client.user.getOne(created.id);

        expect(read.locale).toEqual('de-DE');

        await expectClientError(
            () => suite.client.user.update(created.id, { locale: 'not a tag' }),
            { status: 400 },
        );

        const { data: cleared } = await suite.client.user.update(created.id, { locale: null });

        expect(cleared.locale).toBeUndefined();
        expect(cleared.colorMode).toEqual('dark');

        await suite.client.user.delete(created.id);
    });

    it('should filter the preferences and serve them through a relation', async () => {
        const { data: user } = await suite.client.user.create({
            ...createFakeUser(),
            locale: 'fr',
            colorMode: 'dark',
            attributes: { team: 'ops' },
        });
        const { data: other } = await suite.client.user.create(createFakeUser());
        const { data: role } = await suite.client.role.create(createFakeRole());
        const { data: userRole } = await suite.client.userRole.create({ userId: user.id, roleId: role.id });

        expect(await findUserIds('filter[locale]=fr', [user.id, other.id])).toEqual([user.id]);
        expect(await findUserIds('filter[colorMode]=dark', [user.id, other.id])).toEqual([user.id]);
        expect(await findUserIds('filter[colorMode]=purple', [user.id, other.id])).toEqual([]);

        const { status, body } = await get(`/user-roles?filter[id]=${userRole.id}&include=user`);

        expect(status).toEqual(200);
        expect(body.data[0].user.locale).toEqual('fr');

        await suite.client.userRole.delete(userRole.id);
        await suite.client.role.delete(role.id);
        await suite.client.user.delete(other.id);
        await suite.client.user.delete(user.id);
    });

    it('should write and filter role attributes', async () => {
        const { data: role } = await suite.client.role.create({
            ...createFakeRole(),
            attributes: { tier: 'gold' },
        });

        expect(role.attributes).toEqual({ tier: 'gold' });

        const { body } = await get(`/roles?filter[attributes.tier]=gold&filter[id]=${role.id}&fields=%2Battributes`);

        expect(body.data).toHaveLength(1);
        expect(body.data[0].attributes).toEqual({ tier: 'gold' });

        await suite.client.role.delete(role.id);
    });

    it('should match a filter case-insensitively, also beyond 255 characters', async () => {
        const long = `${'x'.repeat(1000)}-${Date.now()}`;
        const { data: user } = await suite.client.user.create({
            ...createFakeUser(),
            attributes: { city: 'Düsseldorf', note: long },
        });
        const { data: other } = await suite.client.user.create({
            ...createFakeUser(),
            attributes: { city: 'Köln' },
        });
        const ids = [user.id, other.id];

        expect(await findUserIds('filter[attributes.city]=DÜSSELDORF', ids)).toEqual([user.id]);
        expect(await findUserIds('filter[attributes.city]=!düsseldorf', ids)).toEqual([other.id]);
        expect(await findUserIds('filter[attributes.city]=köln,düsseldorf', ids)).toEqual([...ids].sort());
        expect(await findUserIds(`filter[attributes.note]=${long.toUpperCase()}`, ids)).toEqual([user.id]);

        const { body } = await get(`/users/${user.id}?fields=%2Battributes`);

        expect(body.data.attributes.note).toEqual(long);

        await Promise.all(ids.map((id) => suite.client.user.delete(id)));
    });

    it('should store no value hash for an identity provider secret', async () => {
        const { data: provider } = await suite.client.identityProvider.create(createFakeOAuth2IdentityProvider({ clientId: 'Client' }));

        const rows = await suite.dataSource.getRepository(IdentityProviderAttributeEntity)
            .createQueryBuilder('attribute')
            .addSelect('attribute.valueHash')
            .where('attribute.providerId = :id', { id: provider.id })
            .getMany();
        const byName = Object.fromEntries(rows.map((row) => [row.name, row.valueHash]));

        expect(byName.clientSecret).toBeNull();
        expect(byName.clientId).toEqual(hashAttributeValue('Client'));

        await suite.client.identityProvider.delete(provider.id);
    });

    it('should type the legacy rows at boot, so a filter finds them, and leave a secret unhashed', async () => {
        const { data: user } = await suite.client.user.create(createFakeUser());
        const { data: provider } = await suite.client.identityProvider.create(createFakeOAuth2IdentityProvider({ clientId: 'Legacy' }));

        await suite.dataSource.getRepository(UserAttributeEntity).insert([
            {
                name: 'team',
                value: 'sales',
                userId: user.id,
                realmId: user.realmId,
            },
            {
                name: 'quoted',
                value: '"x"',
                userId: user.id,
                realmId: user.realmId,
            },
            {
                name: 'flag',
                value: 'true',
                userId: user.id,
                realmId: user.realmId,
            },
        ]);

        // the provider's rows as an older release left them
        await suite.dataSource.getRepository(IdentityProviderAttributeEntity)
            .createQueryBuilder()
            .update()
            .set({ valueType: AttributeValueType.LEGACY, valueHash: null })
            .where({ providerId: provider.id })
            .callListeners(false)
            .execute();

        expect(await findUserIds('filter[attributes.team]=sales', [user.id])).toEqual([]);

        expect(await convertLegacyAttributes(suite.dataSource)).toBeGreaterThanOrEqual(3);
        expect(await convertLegacyAttributes(suite.dataSource)).toEqual(0);

        expect(await findUserIds('filter[attributes.team]=sales', [user.id])).toEqual([user.id]);
        expect(await findUserIds('filter[attributes.quoted]=x', [user.id])).toEqual([user.id]);
        expect(await findUserIds('filter[attributes.flag]=true', [user.id])).toEqual([user.id]);

        const { body } = await get(`/users/${user.id}?fields=%2Battributes`);

        expect(body.data.attributes).toEqual({
            team: 'sales',
            quoted: 'x',
            flag: true,
        });

        const rows = await suite.dataSource.getRepository(IdentityProviderAttributeEntity)
            .createQueryBuilder('attribute')
            .addSelect('attribute.valueHash')
            .where('attribute.providerId = :id', { id: provider.id })
            .getMany();
        const byName = Object.fromEntries(rows.map((row) => [row.name, row]));

        expect(byName.clientId.valueType).toEqual(AttributeValueType.STRING);
        expect(byName.clientId.valueHash).toEqual(hashAttributeValue('Legacy'));
        expect(byName.clientSecret.valueType).toEqual(AttributeValueType.LEGACY);
        expect(byName.clientSecret.valueHash).toBeNull();

        await suite.client.user.delete(user.id);
        await suite.client.identityProvider.delete(provider.id);
    });
});
