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
import { ErrorCode } from '@authup/errors';
import { createTestApplication } from '../../../../app/index.ts';
import { createFakeRealm, createFakeUser, expectClientError } from '../../../../utils/index.ts';

describe('src/http/controllers/realm (settings)', () => {
    const suite = createTestApplication({
        config: (config) => {
            config.registrationEnabled = true;
            config.passwordRecoveryEnabled = true;
            config.emailVerificationEnabled = false;
        },
    });

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('should store the raw settings and report the effective ones', async () => {
        const { data: created } = await suite.client.realm.create({
            ...createFakeRealm(),
            registrationEnabled: false,
        });

        expect(created.registrationEnabled).toBe(false);

        const { data, meta } = await suite.client.realm.getOne(created.id);

        expect(data.registrationEnabled).toBe(false);
        expect(data.passwordRecoveryEnabled).toBeUndefined();
        expect(meta.features).toEqual({
            registrationEnabled: false,
            passwordRecoveryEnabled: true,
            emailVerificationEnabled: false,
        });

        // a realm cannot enable what the deployment disables
        await suite.client.realm.update(created.id, { registrationEnabled: null, emailVerificationEnabled: true });

        const { data: inherited, meta: inheritedMeta } = await suite.client.realm.getOne(created.id);

        expect(inherited.registrationEnabled).toBeUndefined();
        expect(inherited.emailVerificationEnabled).toBe(true);
        expect(inheritedMeta.features.registrationEnabled).toBe(true);
        expect(inheritedMeta.features.emailVerificationEnabled).toBe(false);

        const { data: list } = await suite.client.realm.getMany({ filters: { id: created.id } });

        expect(list[0].emailVerificationEnabled).toBe(true);

        await suite.client.realm.delete(created.id);
    });

    it('should touch the realm when only a setting changes', async () => {
        const { data: created } = await suite.client.realm.create(createFakeRealm());

        await new Promise((resolve) => {
            setTimeout(resolve, 1100);
        });

        const { data: updated } = await suite.client.realm.update(created.id, { passwordRecoveryEnabled: false });

        expect(updated.passwordRecoveryEnabled).toBe(false);
        expect(updated.updatedAt).not.toEqual(created.updatedAt);

        await suite.client.realm.delete(created.id);
    });

    it('should answer the stored settings on an update of columns only', async () => {
        const { data: created } = await suite.client.realm.create({
            ...createFakeRealm(),
            registrationEnabled: false,
        });

        const { data: updated } = await suite.client.realm.update(created.id, { displayName: 'Updated realm' });

        expect(updated.displayName).toEqual('Updated realm');
        expect(updated.registrationEnabled).toBe(false);
        expect(updated.passwordRecoveryEnabled).toBeUndefined();

        // a projection without the id answers the columns it names
        const { data: projected } = await suite.client.realm.getMany({ fields: ['name'], filters: { id: created.id } });

        expect(projected).toEqual([{ name: created.name }]);

        await suite.client.realm.delete(created.id);
    });

    it('should filter and project the realms by a setting', async () => {
        const { data: closed } = await suite.client.realm.create({
            ...createFakeRealm(),
            registrationEnabled: false,
        });
        const { data: open } = await suite.client.realm.create({
            ...createFakeRealm(),
            registrationEnabled: true,
        });
        const { data: unset } = await suite.client.realm.create(createFakeRealm());

        const ids = [closed.id, open.id, unset.id];

        const { data: filtered } = await suite.client.realm.getMany({ filters: { registrationEnabled: false } });

        expect(filtered.map((realm) => realm.id).filter((id) => ids.includes(id))).toEqual([closed.id]);

        const { data: projected } = await suite.client.realm.getMany({
            fields: ['+registrationEnabled'],
            filters: { id: open.id },
        });

        expect(projected).toHaveLength(1);
        expect(projected[0].name).toEqual(open.name);
        expect(projected[0].registrationEnabled).toBe(true);

        const { data: plain } = await suite.client.realm.getMany({ filters: { id: unset.id } });

        expect(plain).toHaveLength(1);
        expect(plain[0].name).toEqual(unset.name);
        expect(plain[0].registrationEnabled).toBeUndefined();
        expect(plain[0].passwordRecoveryEnabled).toBeUndefined();

        const { data: record, meta } = await suite.client.realm.getOne(closed.id);

        expect(record.registrationEnabled).toBe(false);
        expect(record.passwordRecoveryEnabled).toBeUndefined();
        expect(meta.features).toEqual({
            registrationEnabled: false,
            passwordRecoveryEnabled: true,
            emailVerificationEnabled: false,
        });

        for (const id of ids) {
            await suite.client.realm.delete(id);
        }
    });

    it('should answer only the settings a field selection names', async () => {
        const { data: created } = await suite.client.realm.create({
            ...createFakeRealm(),
            registrationEnabled: false,
            passwordRecoveryEnabled: false,
        });

        const { data: selected } = await suite.client.realm.getMany({
            fields: ['id', 'registrationEnabled'],
            filters: { id: created.id },
        });

        expect(selected).toHaveLength(1);
        expect(selected[0].registrationEnabled).toBe(false);
        expect(selected[0].passwordRecoveryEnabled).toBeUndefined();

        const { data: columns } = await suite.client.realm.getMany({
            fields: ['id', 'name'],
            filters: { id: created.id },
        });

        expect(columns[0].registrationEnabled).toBeUndefined();
        expect(columns[0].passwordRecoveryEnabled).toBeUndefined();

        const { data: plain } = await suite.client.realm.getMany({ filters: { id: created.id } });

        expect(plain[0].registrationEnabled).toBe(false);
        expect(plain[0].passwordRecoveryEnabled).toBe(false);

        await suite.client.realm.delete(created.id);
    });

    it('should refuse a setting of the wrong type', async () => {
        const invalid : Record<string, unknown> = { ...createFakeRealm(), registrationEnabled: 'yes' };

        await expectClientError(
            () => suite.client.realm.create(invalid as ReturnType<typeof createFakeRealm>),
            { status: 400 },
        );
    });

    it('should refuse a registration in a realm that disables it', async () => {
        const { data: closed } = await suite.client.realm.create({
            ...createFakeRealm(),
            registrationEnabled: false,
        });
        const { data: open } = await suite.client.realm.create(createFakeRealm());

        await expectClientError(
            () => suite.client.user.register({ ...createFakeUser(), realmId: closed.id }),
            { status: 400, code: ErrorCode.REGISTRATION_DISABLED },
        );

        const registered = await suite.client.user.register({ ...createFakeUser(), realmId: open.id });

        expect(registered.active).toBe(true);

        await suite.client.realm.delete(closed.id);
        await suite.client.realm.delete(open.id);
    });
});
