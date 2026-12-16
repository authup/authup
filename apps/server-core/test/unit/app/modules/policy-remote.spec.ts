/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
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
import { expectClientError } from '../../../utils/index.ts';

type Answer = { status: number, body: unknown };

describe('app/modules/policy (remote)', () => {
    const requests : Record<string, any>[] = [];
    const warnings : string[] = [];
    let answer : Answer = { status: 200, body: { decision: true } };

    const pdp = createServer((req, res) => {
        let raw = '';

        req.on('data', (chunk) => {
            raw += chunk;
        });
        req.on('end', () => {
            requests.push({
                authorization: req.headers.authorization,
                path: req.url,
                body: JSON.parse(raw),
            });

            res.writeHead(answer.status, { 'content-type': 'application/json' });
            res.end(JSON.stringify(answer.body));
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
});
