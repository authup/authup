/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { User } from '@authup/core-kit';
import { BuiltInPolicyType } from '@authup/access';
import { Client } from '@authup/core-http-kit';
import { PermissionName } from '@authup/core-kit';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { ConfigInjectionKey } from '../../../../../src/index.ts';
import { createTestApplication } from '../../../../app/index.ts';
import {
    createFakeClient,
    createFakeUser,
    expectClientError,
    httpRequest,
} from '../../../../utils/index.ts';

function uniqueName(prefix: string) {
    return `${prefix}_${randomUUID().replace(/-/g, '')}`;
}

describe('src/http/controllers/workflows/authzen', () => {
    const suite = createTestApplication();

    let admin : User;

    function subjectOf(user: Pick<User, 'id'>) {
        return { type: 'user', id: user.id };
    }

    const resource = { type: 'record', id: '' };

    beforeAll(async () => {
        await suite.setup();

        ({ data: admin } = await suite.client.user.getOne('@me'));
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('publishes its metadata under the public url', async () => {
        const { publicUrl } = suite.container.resolve(ConfigInjectionKey);
        const configuration = await suite.client.authzen.getConfiguration();

        expect(configuration.policy_decision_point).toEqual(publicUrl);
        expect(configuration.access_evaluation_endpoint).toEqual(new URL('access/v1/evaluation', `${publicUrl.replace(/\/$/, '')}/`).href);
        expect(configuration.access_evaluations_endpoint).toEqual(new URL('access/v1/evaluations', `${publicUrl.replace(/\/$/, '')}/`).href);
    });

    it('decides for the caller itself and answers an unknown permission as a denial', async () => {
        await expect(suite.client.authzen.evaluate({
            subject: subjectOf(admin),
            action: { name: PermissionName.USER_UPDATE },
            resource,
        })).resolves.toEqual({ decision: true });

        const unknown = await suite.client.authzen.evaluate({
            subject: subjectOf(admin),
            action: { name: uniqueName('missing') },
            resource,
        });

        expect(unknown.decision).toBe(false);
        expect((unknown.context?.error as Record<string, unknown>).status).toEqual(404);
    });

    it('refuses an anonymous caller and a malformed request', async () => {
        const anonymous = await httpRequest(suite, 'POST', '/access/v1/evaluation', {
            body: JSON.stringify({
                subject: subjectOf(admin),
                action: { name: PermissionName.USER_READ },
                resource,
            }),
            headers: { 'Content-Type': 'application/json' },
        });

        expect(anonymous.status).toEqual(401);

        await expectClientError(
            () => suite.client.authzen.evaluate({
                subject: subjectOf(admin),
                action: { name: PermissionName.USER_READ },
            } as any),
            { status: 400 },
        );

        await expectClientError(
            () => suite.client.authzen.evaluate({
                subject: subjectOf(admin),
                action: { name: PermissionName.USER_READ },
                resource,
                context: { [BuiltInPolicyType.IDENTITY]: { type: 'user', id: admin.id } },
            }),
            { status: 400 },
        );
    });

    it('needs permission_check to decide for another subject', async () => {
        const password = 'start123-authzen-subject';
        const { data: subject } = await suite.client.user.create(createFakeUser({ password }));
        const { data: userRead } = await suite.client.permission.getOne(PermissionName.USER_READ);

        await suite.client.userPermission.create({ userId: subject.id, permissionId: userRead.id });

        // admin holds permission_check
        await expect(suite.client.authzen.evaluate({
            subject: subjectOf(subject),
            action: { name: PermissionName.USER_READ },
            resource,
        })).resolves.toEqual({ decision: true });

        await expect(suite.client.authzen.evaluate({
            subject: subjectOf(subject),
            action: { name: PermissionName.USER_UPDATE },
            resource,
        })).resolves.toEqual({ decision: false });

        await expectClientError(
            () => suite.client.authzen.evaluate({
                subject: { type: 'user', id: randomUUID() },
                action: { name: PermissionName.USER_READ },
                resource,
            }),
            { status: 404 },
        );

        await expectClientError(
            () => suite.client.authzen.evaluate({
                subject: { type: 'robot', id: subject.id },
                action: { name: PermissionName.USER_READ },
                resource,
            }),
            { status: 400 },
        );

        // the subject itself holds no permission_check: it may ask about itself only
        const grant = await suite.client.token.createWithPassword({ username: subject.name, password });
        const client = new Client({ baseURL: suite.baseURL });

        client.setAuthorizationHeader({ type: 'Bearer', token: grant.access_token });

        await expect(client.authzen.evaluate({
            subject: subjectOf(subject),
            action: { name: PermissionName.USER_READ },
            resource,
        })).resolves.toEqual({ decision: true });

        await expectClientError(
            () => client.authzen.evaluate({
                subject: subjectOf(admin),
                action: { name: PermissionName.USER_READ },
                resource,
            }),
            { status: 403 },
        );
    });

    it('denies an inactive subject, whatever the permission asks for', async () => {
        const { data: subject } = await suite.client.user.create(createFakeUser());
        const { data: userRead } = await suite.client.permission.getOne(PermissionName.USER_READ);

        await suite.client.userPermission.create({ userId: subject.id, permissionId: userRead.id });

        // a permission without a policy, which passes without a grant
        const open = uniqueName('open');
        const { data: permission } = await suite.client.permission.create({ name: open, realmId: null });
        const { data: links } = await suite.client.permissionPolicy.getMany({ filters: { permissionId: permission.id } });

        await Promise.all(links.map((link) => suite.client.permissionPolicy.delete(link.id)));

        const ask = async () => {
            const { evaluations } = await suite.client.authzen.evaluateMany({
                subject: subjectOf(subject),
                resource,
                evaluations: [
                    { action: { name: PermissionName.USER_READ } },
                    { action: { name: open } },
                ],
            });
            const check = await suite.client.permission.check(open, { identity: { type: 'user', id: subject.id } });

            return [...evaluations.map((entry) => entry.decision), check.status];
        };

        expect(await ask()).toEqual([true, true, 'success']);

        await suite.client.user.update(subject.id, { active: false });

        expect(await ask()).toEqual([false, false, 'error']);
    });

    it('evaluates the definition the action owner names', async () => {
        const { data: owner } = await suite.client.client.create(createFakeClient());
        const name = uniqueName('owned');
        const { data: permission } = await suite.client.permission.create({
            name,
            realmId: owner.realmId,
            clientId: owner.id,
        });
        const { data: subject } = await suite.client.user.create(createFakeUser());

        await suite.client.userPermission.create({ userId: subject.id, permissionId: permission.id });

        await expect(suite.client.authzen.evaluate({
            subject: subjectOf(subject),
            action: { name, properties: { realmId: owner.realmId, clientId: owner.id } },
            resource,
        })).resolves.toEqual({ decision: true });

        // without the owner the global definition is meant, which does not exist
        const global = await suite.client.authzen.evaluate({
            subject: subjectOf(subject),
            action: { name },
            resource,
        });

        expect(global.decision).toBe(false);
        expect((global.context?.error as Record<string, unknown>).status).toEqual(404);
    });

    it('hands the resource properties to an attributes policy', async () => {
        const { data: subject } = await suite.client.user.create(createFakeUser());
        const { data: policy } = await suite.client.policy.create({
            name: uniqueName('visible'),
            type: BuiltInPolicyType.ATTRIBUTES,
            realmId: null,
            query: { visible: { $eq: true } },
        } as any);
        const { data: permission } = await suite.client.permission.getOne(PermissionName.CLIENT_READ);

        await suite.client.userPermission.create({
            userId: subject.id,
            permissionId: permission.id,
            policyId: policy.id,
        });

        const ask = (properties: Record<string, unknown>) => suite.client.authzen.evaluate({
            subject: subjectOf(subject),
            action: { name: PermissionName.CLIENT_READ },
            resource: {
                type: 'client',
                id: '',
                properties,
            },
        });

        await expect(ask({ visible: true })).resolves.toEqual({ decision: true });
        await expect(ask({ visible: false })).resolves.toEqual({ decision: false });
    });

    it('answers a batch with its defaults merged, in request order', async () => {
        const { data: subject } = await suite.client.user.create(createFakeUser());
        const { data: userRead } = await suite.client.permission.getOne(PermissionName.USER_READ);

        await suite.client.userPermission.create({ userId: subject.id, permissionId: userRead.id });

        const response = await suite.client.authzen.evaluateMany({
            subject: subjectOf(subject),
            resource,
            evaluations: [
                { action: { name: PermissionName.USER_READ } },
                { action: { name: PermissionName.USER_UPDATE } },
                { action: { name: PermissionName.USER_READ }, subject: subjectOf(admin) },
            ],
        });

        expect(response.evaluations.map((entry) => entry.decision)).toEqual([true, false, true]);

        const shortened = await suite.client.authzen.evaluateMany({
            subject: subjectOf(subject),
            resource,
            options: { evaluations_semantic: 'deny_on_first_deny' },
            evaluations: [
                { action: { name: PermissionName.USER_UPDATE } },
                { action: { name: PermissionName.USER_READ } },
            ],
        });

        expect(shortened.evaluations).toEqual([{ decision: false }]);

        // without evaluations the batch form is a single evaluation
        const single = await httpRequest(suite, 'POST', '/access/v1/evaluations', {
            body: JSON.stringify({
                subject: subjectOf(admin),
                action: { name: PermissionName.USER_READ },
                resource,
            }),
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Basic ${new TextEncoder().encode('admin:start123').toBase64()}`,
            },
        });

        expect(await single.json()).toEqual({ decision: true });
    });

    it('reports when a decision expires and echoes the request id', async () => {
        const name = uniqueName('timed');
        const { data: permission } = await suite.client.permission.create({ name, realmId: null });
        const { data: policy } = await suite.client.policy.create({
            name: uniqueName('time'),
            type: BuiltInPolicyType.TIME,
            realmId: null,
            start: '00:00:00',
            end: '23:59:59',
        } as any);

        await suite.client.permissionPolicy.create({ permissionId: permission.id, policyId: policy.id });

        const grant = await suite.client.token.createWithPassword({ username: 'admin', password: 'start123' });
        const response = await httpRequest(suite, 'POST', '/access/v1/evaluation', {
            body: JSON.stringify({
                subject: subjectOf(admin),
                action: { name },
                resource,
            }),
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${grant.access_token}`,
                'X-Request-ID': 'req-42',
            },
        });

        expect(response.status).toEqual(200);
        expect(response.headers.get('x-request-id')).toEqual('req-42');

        const match = response.headers.get('cache-control')!.match(/^private, no-cache, max-age=(\d+)$/);

        expect(match).not.toBeNull();
        expect(Number(match![1])).toBeLessThanOrEqual(24 * 60 * 60);

        const { maxAge } = await suite.client.authzen.evaluateWithMaxAge({
            subject: subjectOf(admin),
            action: { name: PermissionName.USER_READ },
            resource,
        });

        expect(maxAge).toBeUndefined();
    });
});
