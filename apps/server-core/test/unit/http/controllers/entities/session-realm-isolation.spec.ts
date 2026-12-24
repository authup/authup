/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionName } from '@authup/core-kit';
import { Client as HTTPClient } from '@authup/core-http-kit';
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
    createFakeUser,
    httpRequest,
} from '../../../../utils/index.ts';

/**
 * Regression: a `SESSION_READ` holder scoped to its own realm must not be able
 * to read another realm's sessions by projecting `realm_id` out of the response
 * (which would otherwise neutralize the per-row realm_scope gate).
 */
describe('session (realm isolation)', () => {
    const suite = createTestApplication();

    let actor: HTTPClient;
    let actorToken: string;
    let foreignRealmId: string;
    let ownRealmId: string;
    let foreignSessionId: string;
    let ownSessionId: string;
    const knownSecret = 'session-realm-isolation-secret';

    beforeAll(async () => {
        await suite.setup();

        const { data: realmB } = await suite.client.realm.create(createFakeRealm());

        foreignRealmId = realmB.id;

        // a session in the foreign realm (B)
        const passwordB = 'session-iso-foreign-pw';
        const userB = createFakeUser({ realmId: realmB.id, password: passwordB });

        await suite.client.user.create(userB);

        const loginB = await suite.client.token.createWithPassword({
            username: userB.name,
            password: passwordB,
            realm_id: realmB.id,
        });

        foreignSessionId = (await suite.client.token.introspect({ token: loginB.access_token }, { authorizationHeaderInherit: true })).session_id!;

        // a session in the actor's own realm (master)
        const passwordM = 'session-iso-own-pw';
        const userM = createFakeUser({ password: passwordM });

        await suite.client.user.create(userM);

        const loginM = await suite.client.token.createWithPassword({
            username: userM.name,
            password: passwordM,
        });

        ownSessionId = (await suite.client.token.introspect({ token: loginM.access_token }, { authorizationHeaderInherit: true })).session_id!;

        // a restricted actor in master holding SESSION_READ at the default `own` scope
        const { data: cA } = await suite.client.client.create({
            ...createFakeClient(),
            authMethod: 'secret',
            tokenBindingMethod: 'none',
            secret: knownSecret,
            secretHashed: false,
            secretEncrypted: false,
        });
        const { data: permission } = await suite.client.permission.getOne(PermissionName.SESSION_READ);

        await suite.client.clientPermission.create({ clientId: cA.id, permissionId: permission.id });

        const token = await suite.client.token.createWithClientCredentials({
            client_id: cA.id,
            client_secret: knownSecret,
        });

        actorToken = token.access_token;
        ownRealmId = cA.realmId!;

        actor = new HTTPClient({ baseURL: suite.baseURL });
        actor.setAuthorizationHeader({ type: 'Bearer', token: token.access_token });
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('keeps a foreign-realm session hidden even when realm_id is projected away', async () => {
        // control: the own-realm session IS visible to the own-scoped reader
        const own = await actor.session.getMany({ filters: { id: ownSessionId }, fields: ['id', 'sub'] });

        expect(own.data.some((s) => s.id === ownSessionId)).toBe(true);

        // the foreign-realm session must NOT appear despite fields=id,sub omitting realm_id
        const foreign = await actor.session.getMany({ filters: { id: foreignSessionId }, fields: ['id', 'sub'] });

        expect(foreign.data.some((s) => s.id === foreignSessionId)).toBe(false);
    });

    async function countTokens(authorization: string, query: string): Promise<{ total: number, sessionIds: string[] }> {
        const response = await httpRequest(suite, 'GET', `/session-tokens?${query}`, { headers: { authorization } });

        expect(response.status).toEqual(200);

        const body = await response.json() as { data: { sessionId: string }[], meta: { total: number } };

        return { total: body.meta.total, sessionIds: body.data.map((row) => row.sessionId) };
    }

    it('counts the listed session tokens within the realm reach', async () => {
        const admin = `Basic ${Buffer.from('admin:start123').toBase64()}`;
        const bearer = `Bearer ${actorToken}`;

        // control: the foreign realm holds token rows, and the own-realm
        // count is known from a reader that reaches every realm
        const foreign = await countTokens(admin, `filter[session.realmId]=${foreignRealmId}`);
        const own = await countTokens(admin, `filter[session.realmId]=${ownRealmId}`);

        expect(foreign.total).toBeGreaterThan(0);
        expect(own.total).toBeGreaterThan(0);

        const listed = await countTokens(bearer, 'page[limit]=50');

        expect(listed.sessionIds).not.toContain(foreignSessionId);
        expect(listed.total).toEqual(own.total);

        const byRealm = await countTokens(bearer, `filter[session.realmId]=${foreignRealmId}`);

        expect(byRealm.sessionIds).toHaveLength(0);
        expect(byRealm.total).toEqual(0);

        const bySession = await countTokens(bearer, `filter[sessionId]=${foreignSessionId}`);

        expect(bySession.sessionIds).toHaveLength(0);
        expect(bySession.total).toEqual(0);
    });
});
