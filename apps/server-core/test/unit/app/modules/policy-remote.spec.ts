/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Client as HTTPClient } from '@authup/core-http-kit';
import { PermissionName } from '@authup/core-kit';
import type { Role } from '@authup/core-kit';
import { createNanoID } from '@authup/kit';
import type { Logger } from '@authup/server-kit';
import { createNoopLogger } from '@authup/server-kit';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { LoggerInjectionKey } from '../../../../src/app/modules/logger/index.ts';
import { createTestApplication } from '../../../app/index.ts';
import { createFakeClient, createFakeRole, expectClientError } from '../../../utils/index.ts';

type Answer = { status: number, body: unknown };
type Decide = (body: Record<string, any>) => Answer;

describe('app/modules/policy (remote)', () => {
    const requests : Record<string, any>[] = [];
    const warnings : string[] = [];
    let answer : Answer | Decide = { status: 200, body: { decision: true } };

    const pdp = createServer((req, res) => {
        let raw = '';

        req.on('data', (chunk) => {
            raw += chunk;
        });
        req.on('end', () => {
            const body = JSON.parse(raw);

            requests.push({
                authorization: req.headers.authorization,
                path: req.url,
                body,
            });

            const { status, body: output } = typeof answer === 'function' ? answer(body) : answer;

            res.writeHead(status, { 'content-type': 'application/json' });
            res.end(JSON.stringify(output));
        });
    });

    let port = 0;

    const suite = createTestApplication({
        config: (config) => {
            config.policyEndpoints = {
                pdp: {
                    url: `http://127.0.0.1:${port}/access/v1/evaluation`,
                    timeout: 2_000,
                    auth: { type: 'bearer', token: 'pdp-token' },
                    cacheTtl: 0,
                },
            };
        },
    });

    beforeAll(async () => {
        await new Promise<void>((resolve) => {
            pdp.listen(0, '127.0.0.1', resolve);
        });
        port = (pdp.address() as AddressInfo).port;

        const logger = createNoopLogger();

        logger.warn = ((message: unknown) => {
            warnings.push(String(message));

            return logger;
        }) as Logger['warn'];

        suite.container.register(LoggerInjectionKey, { useValue: logger });

        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
        await new Promise<void>((resolve) => {
            pdp.close(() => resolve());
        });
    });

    beforeEach(() => {
        requests.length = 0;
        answer = { status: 200, body: { decision: true } };
    });

    async function createBoundPermission() {
        const { data: policy } = await suite.client.policy.create({
            name: createNanoID(),
            type: 'remote',
            endpoint: 'pdp',
        });

        const { data: permission } = await suite.client.permission.create({ name: `remote_${createNanoID(8)}` });

        await suite.client.permissionPolicy.create({ permissionId: permission.id, policyId: policy.id });

        return permission;
    }

    it('should describe the type with the configured endpoints', async () => {
        const { data: types } = await suite.client.policy.getTypes();

        expect(types.find((type) => type.type === 'remote')).toMatchObject({
            builtIn: false,
            options: { properties: { endpoint: { enum: ['pdp'] } } },
        });
    });

    it.each(['password', 'email', 'resetHash', 'clientSecret'])('should refuse a policy sending the field %s', async (name) => {
        await expectClientError(
            () => suite.client.policy.create({
                name: createNanoID(),
                type: 'remote',
                endpoint: 'pdp',
                properties: ['name', name],
            }),
            { status: 400 },
        );
    });

    it('should refuse a policy naming an endpoint that is not configured', async () => {
        await expect(suite.client.policy.create({
            name: createNanoID(),
            type: 'remote',
            endpoint: 'elsewhere',
        })).rejects.toMatchObject({ response: { status: 400 } });
    });

    it('should ask the decision point with the identity and the permission', async () => {
        const permission = await createBoundPermission();

        await expect(suite.client.permission.check(permission.id, {}))
            .resolves.toMatchObject({ status: 'success' });

        expect(requests).toHaveLength(1);
        expect(requests[0]).toMatchObject({
            authorization: 'Bearer pdp-token',
            path: '/access/v1/evaluation',
            body: {
                subject: { type: 'user' },
                action: { name: permission.name },
            },
        });

        answer = { status: 200, body: { decision: false } };

        await expect(suite.client.permission.check(permission.id, {}))
            .resolves.toMatchObject({ status: 'error' });
    });

    it('should deny and log when the decision point fails', async () => {
        const permission = await createBoundPermission();

        answer = { status: 500, body: {} };
        warnings.length = 0;

        await expect(suite.client.permission.check(permission.id, {}))
            .resolves.toMatchObject({ status: 'error' });

        expect(warnings.some((line) => line.includes('The policy endpoint pdp gave no decision.'))).toBe(true);
    });

    it('should answer a list read with the rows the decision point permits', async () => {
        const { data: policy } = await suite.client.policy.create({
            name: createNanoID(),
            type: 'remote',
            endpoint: 'pdp',
            // a decision about the record, so it is taken per row
            resource: 'role',
        });

        const { data: { id: realmId } } = await suite.client.realm.getOne('master');
        const secret = createNanoID(32);
        const { data: client } = await suite.client.client.create({
            ...createFakeClient(),
            realmId,
            secret,
            secretHashed: false,
            secretEncrypted: false,
        });
        const { data: permission } = await suite.client.permission.getOne(PermissionName.ROLE_READ);

        await suite.client.clientPermission.create({
            clientId: client.id,
            permissionId: permission.id,
            policyId: policy.id,
        });

        const token = await suite.client.token.createWithClientCredentials({
            client_id: client.id,
            client_secret: secret,
        });
        const reader = new HTTPClient({ baseURL: suite.baseURL });

        reader.setAuthorizationHeader({ type: 'Bearer', token: token.access_token });

        const roles: Role[] = [];

        for (let i = 0; i < 4; i++) {
            const { data } = await suite.client.role.create({ ...createFakeRole(), realmId });

            roles.push(data);
        }

        const ids = roles.map((role) => role.id);
        const permitted = [ids[0], ids[2]];

        requests.length = 0;
        answer = (body) => ({ status: 200, body: { decision: permitted.includes(body.resource?.id) } });

        const { data } = await reader.role.getMany({ filters: { id: ids } });

        expect(data.map((role) => role.id).sort()).toEqual([...permitted].sort());

        // one question per row of the page
        expect(requests.map((request) => request.body.resource.id).sort()).toEqual([...ids].sort());
        expect(requests.every((request) => request.body.action.name === PermissionName.ROLE_READ)).toBe(true);
    });
});
