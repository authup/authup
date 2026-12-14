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
import { PolicyAttributeEntity } from '../../../../src/adapters/database/domains/index.ts';
import { LoggerInjectionKey } from '../../../../src/app/modules/logger/index.ts';
import { createTestApplication } from '../../../app/index.ts';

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
            config.policyEndpointOrigins = [`http://127.0.0.1:${port}`];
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

    const url = () => `http://127.0.0.1:${port}/access/v1/evaluation`;

    async function createBoundPermission() {
        const { data: policy } = await suite.client.policy.create({
            name: createNanoID(),
            type: 'remote',
            url: url(),
            token: 'pdp-token',
        });

        const { data: permission } = await suite.client.permission.create({ name: `remote_${createNanoID(8)}` });

        await suite.client.permissionPolicy.create({ permissionId: permission.id, policyId: policy.id });

        return permission;
    }

    it('should describe the type with its options', async () => {
        const { data: types } = await suite.client.policy.getTypes();

        expect(types.find((type) => type.type === 'remote')).toMatchObject({
            builtIn: false,
            options: { properties: { url: { type: 'string' }, token: { type: 'string' } } },
        });
    });

    it('should refuse a policy pointing at an origin that is not allowed', async () => {
        await expect(suite.client.policy.create({
            name: createNanoID(),
            type: 'remote',
            url: 'http://169.254.169.254/latest/meta-data',
        })).rejects.toMatchObject({ response: { status: 400 } });
    });

    it('should store a secret encrypted, never answer it, and keep it on an update', async () => {
        const { data: created } = await suite.client.policy.create({
            name: createNanoID(),
            type: 'remote',
            url: url(),
            token: 'pdp-token',
        });

        expect(created).toMatchObject({ url: url() });
        expect(created).not.toHaveProperty('token');

        const { data: read } = await suite.client.policy.getOne(created.id);

        expect(read).not.toHaveProperty('token');

        const { data: listed } = await suite.client.policy.getMany({ filters: { id: created.id } });

        expect(listed[0]).not.toHaveProperty('token');

        const stored = await suite.dataSource.getRepository(PolicyAttributeEntity)
            .findOneByOrFail({ policyId: created.id, name: 'token' });

        expect(stored.value).not.toContain('pdp-token');

        await suite.client.policy.update(created.id, { requires: ['ip'] });

        const kept = await suite.dataSource.getRepository(PolicyAttributeEntity)
            .findOneByOrFail({ policyId: created.id, name: 'token' });

        expect(kept.value).toEqual(stored.value);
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

        const catalog = JSON.stringify(await suite.client.authorization.get());

        expect(catalog).toContain(url());
        expect(catalog).not.toContain('"token"');
    });

    it('should deny and log when the decision point fails', async () => {
        const permission = await createBoundPermission();

        answer = { status: 500, body: {} };
        warnings.length = 0;

        await expect(suite.client.permission.check(permission.id, {}))
            .resolves.toMatchObject({ status: 'error' });

        expect(warnings.some((line) => line.includes(`The policy endpoint ${url()} gave no decision.`))).toBe(true);
    });
});
