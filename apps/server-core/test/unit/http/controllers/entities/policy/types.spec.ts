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
import { createValidator } from '@validup/zod';
import { defineSchema } from 'validup';
import { z } from 'zod';
import type { PolicyEvaluationContext } from '@authup/access';
import { BuiltInPolicyType, definePolicyType } from '@authup/access';
import { createNanoID } from '@authup/kit';
import { PolicyTypeRegistry } from '../../../../../../src/core/index.ts';
import { PolicyTypeRegistryInjectionKey } from '../../../../../../src/index.ts';
import { createTestApplication } from '../../../../../app/index.ts';
import { httpRequest } from '../../../../../utils/index.ts';

const ipList = definePolicyType({
    type: 'ipList',
    validator: defineSchema().mount('ips', createValidator(z.array(z.string()).min(1))).build(),
    evaluator: {
        evaluate: async (value: Record<string, any>, ctx: PolicyEvaluationContext) => {
            const ip = ctx.data.get<string>('ip');

            return { success: Array.isArray(value.ips) && value.ips.includes(ip) };
        },
        requires: () => ['ip'],
    },
    data: { ip: { kind: 'value', schema: { type: 'string' } } },
});

describe('http/controllers/entities/policy/types', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        suite.container.register(PolicyTypeRegistryInjectionKey, { useValue: new PolicyTypeRegistry([ipList]) });

        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('should describe the built-in types and a registered one', async () => {
        const response = await suite.client.policy.getTypes();

        expect(response.meta.total).toEqual(response.data.length);
        expect(response.data.filter((type) => type.builtIn).map((type) => type.type).sort())
            .toEqual(Object.values(BuiltInPolicyType).sort());
        expect(response.data.find((type) => type.type === 'ipList')).toEqual({
            type: 'ipList',
            builtIn: false,
            options: {
                type: 'object',
                properties: {
                    ips: {
                        type: 'array',
                        items: { type: 'string' },
                        minItems: 1,
                    },
                },
                required: ['ips'],
            },
            data: { ip: { kind: 'value', schema: { type: 'string' } } },
        });
    });

    it('should refuse an anonymous caller', async () => {
        const response = await httpRequest(suite, 'GET', '/policies/@types');

        expect([401, 403]).toContain(response.status);
    });

    it('should store and evaluate a policy of a registered type', async () => {
        const { data: policy } = await suite.client.policy.create({
            name: createNanoID(),
            type: 'ipList',
            ips: ['10.0.0.1'],
        });

        const { data: stored } = await suite.client.policy.getOne(policy.id);

        expect(stored.ips).toEqual(['10.0.0.1']);

        await expect(suite.client.policy.check(policy.id, { ip: '10.0.0.1' }))
            .resolves.toMatchObject({ status: 'success' });
        await expect(suite.client.policy.check(policy.id, { ip: '10.0.0.2' }))
            .resolves.toMatchObject({ status: 'error' });
    });
});
