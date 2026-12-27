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
import { BuiltInPolicyType } from '@authup/access';
import { Client as HTTPClient } from '@authup/core-http-kit';
import type { Client, Policy, User } from '@authup/core-kit';
import { EventName, IdentityType, UserAuthenticatorKind } from '@authup/core-kit';
import { ErrorCode } from '@authup/errors';
import { OAuth2ErrorCode, OAuth2TokenGrant } from '@authup/specs';
import { createFakeClient, createFakeUser, expectClientError } from '../../../../../utils/index.ts';
import { createTestApplication } from '../../../../../app/index.ts';

describe('grant-password (access policy)', () => {
    const suite = createTestApplication({
        config: (config) => {
            config.mfaEnabled = true;
        },
    });

    const secret = 'password-access-policy-secret';
    const password = 'password-access-policy-user';

    let denyPolicy: Policy;
    let allowPolicy: Policy;

    beforeAll(async () => {
        await suite.setup();

        denyPolicy = (await suite.client.policy.createBuiltIn({
            name: 'password-access-deny',
            type: BuiltInPolicyType.IDENTITY,
            invert: false,
            types: [IdentityType.CLIENT],
            realmId: null,
        })).data;
        allowPolicy = (await suite.client.policy.createBuiltIn({
            name: 'password-access-allow',
            type: BuiltInPolicyType.IDENTITY,
            invert: false,
            types: [IdentityType.USER],
            realmId: null,
        })).data;
    });

    afterAll(async () => {
        await suite.teardown();
    });

    const createClient = async (accessPolicyId: string): Promise<Client> => (await suite.client.client.create(createFakeClient({
        secret,
        secretHashed: false,
        secretEncrypted: false,
        authMethod: 'secret',
        tokenBindingMethod: 'none',
        accessPolicyId,
    }))).data;

    const createUser = async (): Promise<User> => (await suite.client.user.create(createFakeUser({ password }))).data;

    const login = (user: User, client?: Client, value = password) => suite.client.token.createWithPassword({
        username: user.name,
        password: value,
        ...(client ? { client_id: client.id, client_secret: secret } : {}),
    });

    const refused = {
        status: 400,
        code: ErrorCode.OAUTH_GRANT_INVALID,
        data: { error: OAuth2ErrorCode.INVALID_GRANT },
    };

    const readDenials = async (client: Client) => {
        const { data } = await suite.client.event.getMany({ filters: { name: EventName.AUTHORIZE_FAILED, clientId: client.id } });

        return data;
    };

    it('should refuse a user the policy of the client excludes', async () => {
        const client = await createClient(denyPolicy.id);
        const user = await createUser();

        await expectClientError(() => login(user, client), refused);

        const events = await readDenials(client);

        expect(events).toHaveLength(1);
        expect(events[0].actorId).toEqual(user.id);
        expect(events[0].data).toEqual({
            reason: 'accessPolicy',
            grantType: OAuth2TokenGrant.PASSWORD,
        });

        const { data: sessions } = await suite.client.session.getMany({ filters: { userId: user.id } });

        expect(sessions).toHaveLength(0);

        // the policy is the client's: the user signs in without it
        expect((await login(user)).access_token).toBeDefined();
    });

    it('should grant a token to a user the policy admits', async () => {
        const client = await createClient(allowPolicy.id);

        expect((await login(await createUser(), client)).access_token).toBeDefined();
        expect(await readDenials(client)).toHaveLength(0);
    });

    it('should not evaluate the policy for a wrong password', async () => {
        const client = await createClient(denyPolicy.id);
        const user = await createUser();

        await expectClientError(
            () => login(user, client, 'not-the-password'),
            { status: 400, code: ErrorCode.ENTITY_CREDENTIALS_INVALID },
        );
        expect(await readDenials(client)).toHaveLength(0);
    });

    it('should hand an excluded user no mfa ticket for the client', async () => {
        const user = await createUser();
        const bearer = new HTTPClient({ baseURL: suite.baseURL });

        bearer.setAuthorizationHeader({ type: 'Bearer', token: (await login(user)).access_token });
        await bearer.userAuthenticator.enroll('@me', { kind: UserAuthenticatorKind.EMAIL });

        const admitting = await createClient(allowPolicy.id);
        const denying = await createClient(denyPolicy.id);

        // the ticket completes the login on its own, so it is not issued
        await expectClientError(() => login(user, admitting), { status: 400, code: ErrorCode.OAUTH_MFA_REQUIRED });
        await expectClientError(() => login(user, denying), refused);
    });
});
