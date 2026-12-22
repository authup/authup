/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { fileURLToPath } from 'node:url';
import { Client as HTTPClient } from '@authup/core-http-kit';
import { createNanoID } from '@authup/kit';
import type { Logger } from '@authup/server-kit';
import { createNoopLogger } from '@authup/server-kit';
import { Container } from 'eldin';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import type { Config } from '../../../../src/app/modules/config/index.ts';
import { ConfigInjectionKey } from '../../../../src/app/modules/config/index.ts';
import { DatabaseInjectionKey } from '../../../../src/app/modules/database/index.ts';
import { LoggerInjectionKey } from '../../../../src/app/modules/logger/index.ts';
import { PolicyModule, PolicyTypeRegistryInjectionKey } from '../../../../src/app/modules/policy/index.ts';
import { PolicyRepository } from '../../../../src/index.ts';
import { createTestApplication } from '../../../app/index.ts';
import { createFakeClient } from '../../../utils/index.ts';

const fixture = (name: string) => fileURLToPath(new URL(`../../../data/policy-types/${name}`, import.meta.url));

describe('app/modules/policy', () => {
    const suite = createTestApplication({
        config: (config) => {
            config.policyTypes = [fixture('ip-list.ts'), fixture('identity-list.ts')];
        },
    });

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    /**
     * A client holding nothing yet, signed in as itself.
     */
    const createCaller = async () => {
        const secret = createNanoID(32);
        const { data: client } = await suite.client.client.create({
            ...createFakeClient(),
            secret,
            secretHashed: false,
            secretEncrypted: false,
        });

        const token = await suite.client.token.createWithClientCredentials({
            client_id: client.id,
            client_secret: secret,
        });

        const caller = new HTTPClient({ baseURL: suite.baseURL });

        caller.setAuthorizationHeader({ type: 'Bearer', token: token.access_token });

        return { id: client.id, api: caller };
    };

    const setupModule = async (policyTypes: string[]) => {
        const warnings: string[] = [];
        const logger = createNoopLogger();

        logger.warn = ((message: unknown) => {
            warnings.push(String(message));

            return logger;
        }) as Logger['warn'];

        const container = new Container();

        container.register(ConfigInjectionKey, { useValue: { policyTypes, policyEndpoints: {} } as Partial<Config> as Config });
        container.register(LoggerInjectionKey, { useValue: logger });
        container.register(DatabaseInjectionKey.DataSource, { useValue: suite.dataSource });

        await new PolicyModule().setup(container);

        return { container, warnings };
    };

    it('should register a type from a configured module, end to end', async () => {
        const { data: types } = await suite.client.policy.getTypes();

        expect(types.find((type) => type.type === 'ipList')).toMatchObject({ builtIn: false });

        const { data: policy } = await suite.client.policy.create({
            name: createNanoID(),
            type: 'ipList',
            ips: ['10.0.0.1'],
        });

        await expect(suite.client.policy.check(policy.id, { ip: '10.0.0.1' }))
            .resolves.toMatchObject({ status: 'success' });
        await expect(suite.client.policy.check(policy.id, { ip: '10.0.0.2' }))
            .resolves.toMatchObject({ status: 'error' });

        await suite.client.policy.update(policy.id, { note: 'office' });
        await expect(suite.client.policy.getOne(policy.id)).resolves.toMatchObject({ data: { note: 'office' } });

        // the generated form sends a cleared option as null
        await suite.client.policy.update(policy.id, { note: null });

        const { data: cleared } = await suite.client.policy.getOne(policy.id);

        expect(cleared).not.toHaveProperty('note');
        expect(cleared.ips).toEqual(['10.0.0.1']);

        const catalog = await suite.client.authorization.get();

        expect(catalog.meta).toEqual({ policyTypes: ['ipList', 'identityList'] });
    });

    it('should decide a permission check of a non-admin identity by the data it supplies', async () => {
        const { data: policy } = await suite.client.policy.create({
            name: createNanoID(),
            type: 'ipList',
            ips: ['10.0.0.1'],
        });
        const { data: permission } = await suite.client.permission.create({ name: `custom_${createNanoID(8)}` });

        await suite.client.permissionPolicy.create({ permissionId: permission.id, policyId: policy.id });

        const caller = await createCaller();

        await suite.client.clientPermission.create({ clientId: caller.id, permissionId: permission.id });

        await expect(caller.api.permission.check(permission.id, { ip: '10.0.0.1' }))
            .resolves.toMatchObject({ status: 'success' });
        await expect(caller.api.permission.check(permission.id, { ip: '10.0.0.2' }))
            .resolves.toMatchObject({ status: 'error' });

        // the batch check supplies no data, so the policy is not decided
        // there and the permission stays one the caller may attempt
        const verdicts = await caller.api.authorization.check({ names: [permission.name] });

        expect(verdicts.map((verdict) => verdict.name)).toEqual([permission.name]);
    });

    it('should decide the batch check and the permission check of a non-admin identity alike', async () => {
        const listed = await createCaller();
        const unlisted = await createCaller();

        // granted before the policy is bound: the policy does not list the
        // administrator, who could not hand the permission on afterwards
        const { data: permission } = await suite.client.permission.create({ name: `custom_${createNanoID(8)}` });

        await suite.client.clientPermission.create({ clientId: listed.id, permissionId: permission.id });
        await suite.client.clientPermission.create({ clientId: unlisted.id, permissionId: permission.id });

        const { data: policy } = await suite.client.policy.create({
            name: createNanoID(),
            type: 'identityList',
            ids: [listed.id],
        });

        await suite.client.permissionPolicy.create({ permissionId: permission.id, policyId: policy.id });

        const permitted = await listed.api.authorization.check({ names: [permission.name] });

        expect(permitted.map((verdict) => verdict.name)).toEqual([permission.name]);
        await expect(listed.api.permission.check(permission.id))
            .resolves.toMatchObject({ status: 'success' });

        await expect(unlisted.api.authorization.check({ names: [permission.name] })).resolves.toEqual([]);
        await expect(unlisted.api.permission.check(permission.id))
            .resolves.toMatchObject({ status: 'error' });
    });

    it('should warn about stored policies of a type nothing registers', async () => {
        const repository = new PolicyRepository(suite.dataSource);

        await repository.save(repository.create({ name: createNanoID(), type: 'ghostType' }));
        await repository.save(repository.create({ name: createNanoID(), type: 'ipList' }));

        const { container, warnings } = await setupModule([]);

        expect(container.resolve(PolicyTypeRegistryInjectionKey).get('ipList')).toBeUndefined();
        expect(warnings.some((warning) => warning.includes('"ghostType"'))).toBe(true);
        expect(warnings.some((warning) => warning.includes('"ipList"'))).toBe(true);
        expect(warnings.some((warning) => warning.includes('"composite"'))).toBe(false);
    });

    it('should fail the boot on a type a built-in already defines', async () => {
        await expect(setupModule([fixture('shadow.ts')])).rejects.toThrow(/"attributes" .* already defined by the built-in types/);
    });

    it('should fail the boot on a type named like the AuthZEN type', async () => {
        await expect(setupModule([fixture('remote.ts')])).rejects.toThrow(/"remote" .* already defined by the built-in AuthZEN type/);
    });

    it('should fail the boot on a type two modules define', async () => {
        await expect(setupModule([fixture('ip-list.ts'), fixture('ip-list.ts')])).rejects.toThrow(/"ipList" .* already defined by ".*ip-list\.ts"/);
    });

    it('should fail the boot on a module exporting no definition, or not loading', async () => {
        await expect(setupModule([fixture('invalid.ts')])).rejects.toThrow(/must export a policy type definition/);
        await expect(setupModule([fixture('missing.ts')])).rejects.toThrow(/could not be loaded/);
    });
});
