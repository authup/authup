/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { IdentityType } from '@authup/core-kit';
import {
    afterAll,
    afterEach,
    beforeAll,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import {
    AuthenticationInjectionKey,
    SessionEntity,
    SessionRepository,
    SessionRevocationEntity,
    UserRepositoryAdapter,
} from '../../../../../src/index.ts';
import { createTestApplication } from '../../../../app/index.ts';
import { createFakeUser } from '../../../../utils/index.ts';

const PASSWORD = 'first-password-123';

describe('app/modules/authentication/session-revocation', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    const countSessions = (sub: string) => suite.dataSource.getRepository(SessionEntity).countBy({
        sub,
        subKind: IdentityType.USER,
    });

    const findRevocations = (sub: string) => suite.dataSource.getRepository(SessionRevocationEntity).findBy({ sub });

    const createSignedInUser = async () => {
        const user = await suite.client.user.create(createFakeUser({ password: PASSWORD }));

        await suite.client.token.createWithPassword({
            username: user.data.name,
            password: PASSWORD,
            realm_id: user.data.realmId,
        });

        expect(await countSessions(user.data.id)).toBe(1);

        return user.data;
    };

    it('ends the sessions with the password change and leaves nothing pending', async () => {
        const user = await createSignedInUser();

        await suite.client.user.update(user.id, { password: 'second-password-123' });

        expect(await countSessions(user.id)).toBe(0);
        expect(await findRevocations(user.id)).toEqual([]);
    });

    it('answers the change and retries the revocation when a session cannot be removed', async () => {
        const user = await createSignedInUser();
        const remove = vi.spyOn(SessionRepository.prototype, 'remove').mockRejectedValue(new Error('unavailable'));

        await suite.client.user.update(user.id, { password: 'second-password-123' });

        expect(await countSessions(user.id)).toBe(1);
        expect(await findRevocations(user.id)).toHaveLength(1);

        remove.mockRestore();

        await suite.container.resolve(AuthenticationInjectionKey.SessionManager).retryRevocations();

        expect(await countSessions(user.id)).toBe(0);
        expect(await findRevocations(user.id)).toEqual([]);
    });

    it('does not store the change when the revocation cannot be recorded', async () => {
        const user = await createSignedInUser();

        vi.spyOn(UserRepositoryAdapter.prototype, 'recordSessionRevocation').mockRejectedValue(new Error('unavailable'));

        await expect(suite.client.user.update(user.id, { password: 'second-password-123' })).rejects.toThrow();

        expect(await countSessions(user.id)).toBe(1);
        expect(await findRevocations(user.id)).toEqual([]);

        // better-sqlite3 opens no transaction, so nothing is rolled back there
        if (suite.dataSource.options.type !== 'better-sqlite3') {
            await suite.client.token.createWithPassword({
                username: user.name,
                password: PASSWORD,
                realm_id: user.realmId,
            });
        }
    });
});
