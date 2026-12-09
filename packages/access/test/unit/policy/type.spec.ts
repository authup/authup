/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { isValidupError } from 'validup';
import { z } from 'zod';
import type { IPolicyEvaluator } from '../../../src/index.ts';
import {
    BuiltInPolicyType,
    PolicyDefaultEvaluators,
    PolicyDefaultTypes,
    PolicyDefaultValidators,
    buildPolicyTypeRegistries,
    definePolicyType,
    projectAuthorizationPolicy,
} from '../../../src/index.ts';

const evaluator : IPolicyEvaluator = { evaluate: async () => ({ success: true }) };

const defineIpRange = () => definePolicyType({
    type: 'ipRange',
    options: z.object({
        cidrs: z.array(z.string()).min(1),
        note: z.string().optional(),
    }),
    evaluator,
    data: { ip: { kind: 'value', schema: { type: 'string' } } },
});

describe('src/policy/type', () => {
    it('should build exactly the default registries from the built-in types', () => {
        const registries = buildPolicyTypeRegistries([...PolicyDefaultTypes]);

        expect(registries.validators).toEqual({ ...PolicyDefaultValidators });
        expect(registries.evaluators).toEqual({ ...PolicyDefaultEvaluators });

        for (const type of Object.keys(PolicyDefaultEvaluators)) {
            expect(registries.validators[type]).toBe(PolicyDefaultValidators[type]);
            expect(registries.evaluators[type]).toBe(PolicyDefaultEvaluators[type as BuiltInPolicyType]);
        }
    });

    it('should describe every data key a built-in evaluator requires', () => {
        for (const definition of PolicyDefaultTypes) {
            for (const value of [{}, { scope: 'own' }]) {
                const keys = definition.evaluator.requires ? definition.evaluator.requires(value) : [];

                for (const key of keys) {
                    expect(definition.descriptor.data, `${definition.type} reads ${key}`).toHaveProperty(key);
                }
            }
        }
    });

    it('should refuse a type defined twice', () => {
        expect(() => buildPolicyTypeRegistries([defineIpRange(), defineIpRange()])).toThrow(/more than once/);
    });

    it('should refuse an invalid or reserved type name', () => {
        // 64 is the width of the stored column
        for (const type of ['ip', 'IpRange', 'ip-range', 'withheld', `a${'b'.repeat(64)}`]) {
            expect(() => definePolicyType({
                type,
                options: z.object({}),
                evaluator,
            })).toThrow();
        }
    });

    it('should derive the validator and the options schema from one zod object', async () => {
        const definition = defineIpRange();

        await expect(definition.validator.run({
            cidrs: ['10.0.0.0/8'],
            invert: true,
            extra: 1,
        }))
            .resolves.toEqual({ cidrs: ['10.0.0.0/8'], invert: true });
        await expect(definition.validator.run({ cidrs: [] })).rejects.toThrow();

        expect(definition.descriptor).toEqual({
            options: {
                type: 'object',
                properties: {
                    cidrs: {
                        type: 'array',
                        items: { type: 'string' },
                        minItems: 1,
                    },
                    note: { type: 'string' },
                },
                required: ['cidrs'],
            },
            data: { ip: { kind: 'value', schema: { type: 'string' } } },
        });
    });

    it('should run object-level checks and defaults of the zod object', async () => {
        const definition = definePolicyType({
            type: 'range',
            options: z.strictObject({
                min: z.number(),
                max: z.number(),
                limit: z.number().default(10),
            }).refine((value) => value.min <= value.max, { path: ['max'] }),
            evaluator,
        });

        await expect(definition.validator.run({ min: 10, max: 1 })).rejects.toSatisfy(isValidupError);
        await expect(definition.validator.run({
            id: 'f0000000-0000-7000-8000-000000000000',
            name: 'range',
            min: 1,
            max: 10,
        })).resolves.toEqual({
            min: 1,
            max: 10,
            limit: 10,
        });
        await expect(definition.validator.run({
            min: 1,
            max: 10,
            limit: 3,
            invert: true,
        }))
            .resolves.toEqual({
                min: 1,
                max: 10,
                limit: 3,
                invert: true,
            });
    });

    it('should read a null the option does not accept as an absent option', async () => {
        const definition = definePolicyType({
            type: 'limits',
            options: z.object({
                max: z.number().optional(),
                note: z.string().nullable().optional(),
                checked: z.string().nullable().refine(async () => true).optional(),
            }),
            evaluator,
        });

        await expect(definition.validator.run({
            max: null,
            note: null,
            checked: null,
        }))
            .resolves.toEqual({ note: null, checked: null });
    });

    it('should let a custom type travel through the catalog projection', async () => {
        const { validators } = buildPolicyTypeRegistries([...PolicyDefaultTypes, defineIpRange()]);

        await expect(projectAuthorizationPolicy({
            type: 'ipRange',
            id: 'f0000000-0000-7000-8000-000000000000',
            cidrs: ['10.0.0.0/8'],
            invert: true,
        }, validators)).resolves.toEqual({
            type: 'ipRange',
            cidrs: ['10.0.0.0/8'],
            invert: true,
        });

        await expect(projectAuthorizationPolicy({ type: 'ipRange', cidrs: ['10.0.0.0/8'] })).rejects.toThrow();
    });

    it('should describe no options for a built-in type', () => {
        for (const definition of PolicyDefaultTypes) {
            expect(definition.descriptor.options).toBeNull();
        }

        expect(PolicyDefaultTypes.map((definition) => definition.type).sort())
            .toEqual(Object.values(BuiltInPolicyType).sort());
    });
});
