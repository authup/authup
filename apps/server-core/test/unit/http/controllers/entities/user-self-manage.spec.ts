/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { RealmScope } from '@authup/access';
import type { User as UserEntity } from '@authup/core-kit';
import { PermissionName, REALM_MASTER_NAME } from '@authup/core-kit';
import { ErrorCode } from '@authup/errors';
import { Client as HTTPClient } from '@authup/core-http-kit';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { createTestApplication } from '../../../../app/index.ts';
import { createFakeUser, expectClientError, setUserSelfManageDeniedNames } from '../../../../utils/index.ts';

describe('http/controllers/user (self-manage)', () => {
    const suite = createTestApplication();

    let entity: UserEntity;
    let selfClient: HTTPClient;
    const knownPassword = 'self-manage-password-123';

    beforeAll(async () => {
        await suite.setup();

        const { data: created } = await suite.client.user.create({
            ...createFakeUser(),
            password: knownPassword,
            active: true,
        });

        entity = created;

        const { data: permission } = await suite.client.permission.getOne(PermissionName.USER_SELF_MANAGE);

        // an own-reach grant: a self-edit is evaluated against the STORED
        // row's realm, which an own grant reaches
        await suite.client.userPermission.create({
            userId: entity.id,
            permissionId: permission.id,
            realmScope: RealmScope.OWN,
        });

        const tokenResponse = await suite.client.token.createWithPassword({
            username: entity.name,
            password: knownPassword,
            realm_name: REALM_MASTER_NAME,
        });

        selfClient = new HTTPClient({ baseURL: suite.baseURL });
        selfClient.setAuthorizationHeader({
            type: 'Bearer',
            token: tokenResponse.access_token,
        });
    });

    afterAll(async () => {
        await suite.teardown();
    });

    // ---- User entity column edits (denylist semantics) -----------------

    it('should let a user write its own locale and colorMode', async () => {
        const { data: response } = await selfClient.user.update(entity.id, {
            locale: 'de',
            colorMode: 'dark',
        });

        expect(response.locale).toEqual('de');
        expect(response.colorMode).toEqual('dark');

        const { data: current } = await suite.client.user.getOne(entity.id);

        expect(current.locale).toEqual('de');
        expect(current.colorMode).toEqual('dark');

        await selfClient.user.update(entity.id, { locale: null, colorMode: null });
    });

    // custom attributes stay admin-written until definitions exist (#4038)
    it('should refuse a self-edit carrying custom attributes', async () => {
        await expectClientError(
            () => selfClient.user.update(entity.id, { attributes: { foo: 'bar' } }),
            { status: 403 },
        );

        const { data: current } = await suite.client.user.getOne(entity.id);

        expect(current.attributes?.foo).toBeUndefined();
    });

    // the names a self write is judged by are bounded before they are built
    it('should refuse a self-edit whose attribute names would explode', async () => {
        const attributes = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`k${i}`, { ['.'.repeat(4000)]: 1 }]));

        await expectClientError(
            () => selfClient.user.update(entity.id, { attributes }),
            { status: 400 },
        );
    });

    it('should refuse a self-edit carrying an empty attributes object', async () => {
        await expectClientError(
            () => selfClient.user.update(entity.id, { attributes: {} }),
            { status: 403 },
        );
    });

    it('should let an admin write another user\'s custom attributes', async () => {
        const { data: response } = await suite.client.user.update(entity.id, { attributes: { foo: 'bar' } });

        expect(response.attributes).toEqual({ foo: 'bar' });

        await suite.client.user.update(entity.id, { attributes: { foo: null } });
    });

    it('should allow user to update their own displayName (not in denylist)', async () => {
        const { data: response } = await selfClient.user.update(entity.id, { displayName: 'self-renamed' });

        expect(response.displayName).toBe('self-renamed');
    });

    it('should allow user to update their own firstName and lastName (not in denylist)', async () => {
        const { data: response } = await selfClient.user.update(entity.id, {
            firstName: 'Ada',
            lastName: 'Lovelace',
        });

        expect(response.firstName).toBe('Ada');
        expect(response.lastName).toBe('Lovelace');
    });

    it('should reject self-update of active flag (denylisted)', async () => {
        await expect(
            selfClient.user.update(entity.id, { active: false } as Partial<UserEntity>),
        ).rejects.toThrow();
    });

    it('should reject self-update of nameLocked flag (denylisted)', async () => {
        await expect(
            selfClient.user.update(entity.id, { nameLocked: true } as Partial<UserEntity>),
        ).rejects.toThrow();
    });

    it('should reject self-update of emailVerified (denylisted)', async () => {
        await expect(
            selfClient.user.update(entity.id, { emailVerified: true } as Partial<UserEntity>),
        ).rejects.toThrow();
    });

    it('should reject self-update of status (denylisted)', async () => {
        await expect(
            selfClient.user.update(entity.id, { status: 'banned' } as Partial<UserEntity>),
        ).rejects.toThrow();
    });

    // the user half of the refile denylist (#3632); the client half lives in
    // client-self-manage.spec.ts
    it('should reject self-update of pathId (denylisted)', async () => {
        // a real folder in the user's own realm, so the rejection can only
        // come from the self-manage denylist
        const { data: path } = await suite.client.path.create({
            name: `self-${entity.id}`,
            realmId: entity.realmId,
        });

        await expectClientError(
            () => selfClient.user.update(entity.id, { pathId: path.id }),
            {
                status: 403,
                code: ErrorCode.PERMISSION_EVALUATION_FAILED,
            },
        );

        const { data: current } = await suite.client.user.getOne(entity.id);

        expect(current.pathId).toBeNull();
    });

    it('should reject self-update of another user (not self)', async () => {
        const { data: otherUser } = await suite.client.user.create(createFakeUser());

        await expect(
            selfClient.user.update(otherUser.id, { displayName: 'hijacked' }),
        ).rejects.toThrow();
    });

    // a self-edit is matched against the user's own realm, and `none`
    // reaches no realm: the grant permits no self-edit at all
    it('should reject a self-edit through a none-reach grant', async () => {
        const password = 'self-manage-none-password-123';
        const { data: user } = await suite.client.user.create({
            ...createFakeUser(),
            password,
            active: true,
        });

        const { data: permission } = await suite.client.permission.getOne(PermissionName.USER_SELF_MANAGE);

        await suite.client.userPermission.create({
            userId: user.id,
            permissionId: permission.id,
            realmScope: RealmScope.NONE,
        });

        const tokenResponse = await suite.client.token.createWithPassword({
            username: user.name,
            password,
            realm_name: REALM_MASTER_NAME,
        });

        const client = new HTTPClient({ baseURL: suite.baseURL });

        client.setAuthorizationHeader({
            type: 'Bearer',
            token: tokenResponse.access_token,
        });

        await expectClientError(
            () => client.user.update(user.id, { displayName: 'none-renamed' }),
            { status: 403 },
        );

        const { data: current } = await suite.client.user.getOne(user.id);

        expect(current.displayName).not.toBe('none-renamed');
    });

    // ---- UserAttribute writes ------------------------------------------

    // the built-in denylist names `attributes`: custom attributes stay
    // admin-written until definitions exist (#4038)
    describe('while the self-manage denylist names attributes', () => {
        let own: { id: string };

        beforeAll(async () => {
            const { data } = await suite.client.userAttribute.create({
                userId: entity.id,
                name: 'admin_written',
                value: 'v',
            });

            own = data;
        });

        afterAll(async () => {
            await suite.client.userAttribute.delete(own.id);
        });

        it('should refuse a UserAttribute self create', async () => {
            await expectClientError(
                () => selfClient.userAttribute.create({ name: 'theme', value: 'dark' }),
                { status: 403 },
            );
        });

        it('should refuse an object-valued self write on both endpoints', async () => {
            await expectClientError(
                () => selfClient.user.update(entity.id, { attributes: { theme: { v: 'dark' } } }),
                { status: 403 },
            );

            await expectClientError(
                () => selfClient.userAttribute.create({ name: 'theme', value: {} }),
                { status: 403 },
            );
        });

        it('should refuse a UserAttribute self update', async () => {
            await expectClientError(
                () => selfClient.userAttribute.update(own.id, { value: 'changed' }),
                { status: 403 },
            );

            const { data } = await suite.client.userAttribute.getOne(own.id);

            expect(data.value).toEqual('v');
        });

        it('should refuse a UserAttribute self delete', async () => {
            await expectClientError(
                () => selfClient.userAttribute.delete(own.id),
                { status: 403 },
            );
        });

        it('should still let a user read its own UserAttribute', async () => {
            const { data } = await selfClient.userAttribute.getOne(own.id);

            expect(data.name).toEqual('admin_written');
        });
    });

    describe('with attributes re-allowed by the operator', () => {
        let previous: string[];

        beforeAll(async () => {
            previous = await setUserSelfManageDeniedNames(suite, (names) => names.filter((name) => name !== 'attributes'));
        });

        afterAll(async () => {
            await setUserSelfManageDeniedNames(suite, () => previous);
        });

        // a dotted entry governs one custom attribute, on both endpoints
        describe('and one custom attribute denied by a dotted entry', () => {
            beforeAll(async () => {
                await setUserSelfManageDeniedNames(suite, (names) => [...names, 'attributes.tier', 'attributes.app']);
            });

            afterAll(async () => {
                await setUserSelfManageDeniedNames(suite, (names) => names.filter((name) => name !== 'attributes.tier' && name !== 'attributes.app'));
            });

            it('should refuse the denied attribute and pass another through the user', async () => {
                await expectClientError(
                    () => selfClient.user.update(entity.id, { attributes: { tier: 'gold' } }),
                    { status: 403 },
                );

                const { data: response } = await selfClient.user.update(entity.id, { attributes: { other: 'x' } });

                expect(response.attributes?.other).toEqual('x');
                expect(response.attributes?.tier).toBeUndefined();

                await selfClient.user.update(entity.id, { attributes: { other: null } });
            });

            it.each([
                ['an object', { v: 'gold' }],
                ['an empty object', {}],
                ['a nested object', { level: { v: 'gold' } }],
            ])('should refuse the denied attribute holding %s on both endpoints', async (_label, value) => {
                await expectClientError(
                    () => selfClient.user.update(entity.id, { attributes: { tier: value } }),
                    { status: 403 },
                );

                await expectClientError(
                    () => selfClient.userAttribute.create({ name: 'tier', value }),
                    { status: 403 },
                );
            });

            // a dotted key is judged like a nested object: `attributes.app`
            // covers the `app.theme` key
            it('should refuse a dotted key below a denied namespace on both endpoints', async () => {
                await expectClientError(
                    () => selfClient.user.update(entity.id, { attributes: { 'app.theme': 'dark' } }),
                    { status: 403 },
                );

                await expectClientError(
                    () => selfClient.userAttribute.create({ name: 'app.theme', value: 'dark' }),
                    { status: 403 },
                );

                const { data: created } = await selfClient.userAttribute.create({ name: 'color', value: 'blue' });

                await expectClientError(
                    () => selfClient.userAttribute.update(created.id, { name: 'app.theme' }),
                    { status: 403 },
                );

                await selfClient.userAttribute.delete(created.id);
            });

            it('should pass an allowed attribute holding an object', async () => {
                const { data: response } = await selfClient.user.update(entity.id, { attributes: { other: { v: 'gold' } } });

                expect(response.attributes?.other).toEqual({ v: 'gold' });

                await selfClient.user.update(entity.id, { attributes: { other: null } });
            });

            it('should refuse the denied attribute and pass another through the user-attributes endpoint', async () => {
                await expectClientError(
                    () => selfClient.userAttribute.create({ name: 'tier', value: 'gold' }),
                    { status: 403 },
                );

                const { data: created } = await selfClient.userAttribute.create({ name: 'other', value: 'x' });

                expect(created.name).toEqual('other');

                await selfClient.userAttribute.delete(created.id);
            });
        });

        it('should let a user write its own custom attributes through the user', async () => {
            const { data: response } = await selfClient.user.update(entity.id, { attributes: { team: 'blue' } });

            expect(response.attributes).toEqual({ team: 'blue' });

            await selfClient.user.update(entity.id, { attributes: { team: null } });
        });

        it('should allow user to create a UserAttribute with an arbitrary key', async () => {
            const { data: response } = await selfClient.userAttribute.create({
                name: 'theme',
                value: 'dark',
            });

            expect(response.name).toBe('theme');
            expect(response.value).toBe('dark');
            expect(response.userId).toBe(entity.id);
        });

        it('should allow user to create a UserAttribute with another arbitrary key', async () => {
            const { data: response } = await selfClient.userAttribute.create({
                name: 'preferred_language',
                value: 'de-DE',
            });

            expect(response.name).toBe('preferred_language');
            expect(response.value).toBe('de-DE');
        });

        it('should allow user to update their own UserAttribute through an own-reach grant', async () => {
            const { data: created } = await selfClient.userAttribute.create({
                name: 'timezone',
                value: 'Europe/Berlin',
            });

            const { data: updated } = await selfClient.userAttribute.update(created.id, { value: 'Europe/Paris' });

            expect(updated.value).toBe('Europe/Paris');
            expect(updated.realmId).toBe(entity.realmId);
        });

        // a custom attribute lives under `attributes`, so a key named like a
        // column neither shadows it nor reaches the self-manage denylist
        it('should keep a UserAttribute named like a User column apart from the column', async () => {
            const { data: created } = await selfClient.userAttribute.create({
                name: 'email',
                value: 'foo@bar.test',
            });

            const { data: user } = await suite.client.user.getOne(created.userId, { fields: ['+email'] });

            expect(user.email).not.toEqual('foo@bar.test');

            await selfClient.userAttribute.delete(created.id);
        });
        it('should keep a UserAttribute named like a denylisted column off the column', async () => {
            const { data: created } = await selfClient.userAttribute.create({
                name: 'active',
                value: false,
            });

            const { data: user } = await suite.client.user.getOne(created.userId);

            expect(user.active).toBe(true);

            await selfClient.userAttribute.delete(created.id);
        });

        it('should still refuse a denylisted column on the user itself', async () => {
            const { data: created } = await selfClient.userAttribute.create({ name: 'probe', value: 1 });

            await expect(selfClient.user.update(created.userId, { active: false })).rejects.toThrow();

            await selfClient.userAttribute.delete(created.id);
        });
    });
});
