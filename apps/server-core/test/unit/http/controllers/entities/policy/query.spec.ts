/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { Policy, Realm } from '@authup/core-kit';
import { BuiltInPolicyType } from '@authup/access';
import { PermissionName } from '@authup/core-kit';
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
    createFakeRealm,
    httpRequest,
} from '../../../../../utils/index.ts';

const ADMIN = `Basic ${new TextEncoder().encode('admin:start123').toBase64()}`;

describe('src/http/controllers/policy (query)', () => {
    const suite = createTestApplication();

    let realm: Realm;

    let realmReader: string;

    let unanimous: Policy;

    let affirmative: Policy;

    let foreign: Policy;

    const createComposite = async (decisionStrategy: string, realmId?: string) => {
        const { data } = await suite.client.policy.createBuiltIn({
            name: `query-${randomUUID()}`,
            type: BuiltInPolicyType.COMPOSITE,
            invert: false,
            decisionStrategy,
            realmId,
            children: [{
                name: `query-${randomUUID()}`,
                type: BuiltInPolicyType.IDENTITY,
                invert: false,
                types: ['client'],
            }],
        } as Record<string, any> as Parameters<typeof suite.client.policy.createBuiltIn>[0]);

        return data;
    };

    beforeAll(async () => {
        await suite.setup();

        ({ data: realm } = await suite.client.realm.create(createFakeRealm()));

        unanimous = await createComposite('unanimous', realm.id);
        affirmative = await createComposite('affirmative', realm.id);
        foreign = await createComposite('unanimous');

        const secret = 'policy-query-secret';
        const { data: client } = await suite.client.client.create({
            ...createFakeClient(),
            realmId: realm.id,
            authMethod: 'secret',
            tokenBindingMethod: 'none',
            secret,
            secretHashed: false,
            secretEncrypted: false,
        });
        const { data: permission } = await suite.client.permission.getOne(PermissionName.PERMISSION_READ);

        await suite.client.clientPermission.create({ clientId: client.id, permissionId: permission.id });

        const token = await suite.client.token.createWithClientCredentials({
            client_id: client.id,
            client_secret: secret,
        });

        realmReader = `Bearer ${token.access_token}`;
    });

    afterAll(async () => {
        await suite.teardown();
    });

    async function list(path: string, authorization: string = ADMIN) {
        const response = await httpRequest(suite, 'GET', `/policies${path}`, { headers: { authorization } });

        return {
            status: response.status,
            body: await response.text(),
        };
    }

    async function rows(path: string, authorization: string = ADMIN) : Promise<Record<string, any>[]> {
        const { status, body } = await list(path, authorization);

        expect(status).toEqual(200);

        return JSON.parse(body).data;
    }

    it('should filter by an option with an anchor', async () => {
        const data = await rows(`?filter%5BrealmId%5D=${realm.id}&filter%5BdecisionStrategy%5D=unanimous`);

        expect(data.map((row) => row.id)).toEqual([unanimous.id]);
        expect(data[0].decisionStrategy).toEqual('unanimous');

        const typed = await rows('?filter%5Btype%5D=composite&filter%5BdecisionStrategy%5D=affirmative');

        expect(typed.map((row) => row.id)).toContain(affirmative.id);
        expect(typed.map((row) => row.id)).not.toContain(unanimous.id);
    });

    it('should refuse an option filter alone and a filter on a JSON option', async () => {
        expect((await list('?filter%5BdecisionStrategy%5D=unanimous')).status).toEqual(400);
        expect((await list(`?codec=url-expression&filter=and(eq(realmId,'${realm.id}'),eq(types,'client'))`)).status).toEqual(400);
        expect((await list(`?codec=url-expression&filter=and(eq(realmId,'${realm.id}'),eq(decisionStrategy,'unanimous'))`)).status).toEqual(200);
    });

    it('should keep an option in a narrowed projection', async () => {
        const data = await rows(`?filter%5Bid%5D=${unanimous.id}&fields=id,decisionStrategy`);

        expect(data).toHaveLength(1);
        expect(data[0].id).toEqual(unanimous.id);
        expect(data[0].decisionStrategy).toEqual('unanimous');
        expect(data[0]).not.toHaveProperty('name');
        expect(data[0]).not.toHaveProperty('type');
    });

    it('should answer the plain list as before', async () => {
        const data = await rows(`?filter%5BparentId%5D=${unanimous.id}`);

        expect(data).toHaveLength(1);
        expect(data[0].types).toEqual(['client']);

        const [root] = await rows(`?filter%5Bid%5D=${unanimous.id}`);

        expect(root.decisionStrategy).toEqual('unanimous');
        expect(root.type).toEqual(BuiltInPolicyType.COMPOSITE);
    });

    it('should carry the options of an included child', async () => {
        const [root] = await rows(`?filter%5Bid%5D=${unanimous.id}&include=children`);

        expect(root.decisionStrategy).toEqual('unanimous');
        expect(root.children).toHaveLength(1);
        expect(root.children[0].type).toEqual(BuiltInPolicyType.IDENTITY);
        expect(root.children[0].types).toEqual(['client']);
    });

    it('should never match a policy outside the reader\'s realm by an option filter', async () => {
        const data = await rows('?filter%5Btype%5D=composite&filter%5BdecisionStrategy%5D=unanimous', realmReader);
        const ids = data.map((row) => row.id);

        expect(ids).toContain(unanimous.id);
        expect(ids).not.toContain(foreign.id);
        expect(ids).not.toContain(affirmative.id);
    });
});
