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
