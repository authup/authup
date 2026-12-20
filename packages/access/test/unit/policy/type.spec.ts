/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { createValidator } from '@validup/zod';
import { Container, defineSchema } from 'validup';
import { z } from 'zod';
import { eq, not } from '@rapiq/core';
import type { IPolicyEvaluator } from '../../../src/index.ts';
import {
    BuiltInPolicyType,
    PolicyDefaultDefinitions,
    PolicyDefaultEvaluators,
    PolicyDefaultValidators,
    buildPolicyRegistries,
    definePolicy,
    definePolicyEvaluationContext,
    maybeInvertPolicyOutcome,
    projectAuthorizationPolicy,
} from '../../../src/index.ts';

const evaluator : IPolicyEvaluator = { evaluate: async () => ({ success: true }) };

const defineIpRange = () => definePolicy({
    type: 'ipRange',
    validator: defineSchema()
        .mount('cidrs', createValidator(z.array(z.string()).min(1)))
        .mount('note', { optional: true }, createValidator(z.string()))
        .build(),
    evaluator,
    data: { ip: { kind: 'value', schema: { type: 'string' } } },
});

describe('src/policy/type', () => {
    it('should build exactly the default registries from the built-in types', () => {
        const registries = buildPolicyRegistries([...PolicyDefaultDefinitions]);

        expect(registries.validators).toEqual({ ...PolicyDefaultValidators });
        expect(registries.evaluators).toEqual({ ...PolicyDefaultEvaluators });

        for (const type of Object.keys(PolicyDefaultEvaluators)) {
            expect(registries.validators[type]).toBe(PolicyDefaultValidators[type]);
            expect(registries.evaluators[type]).toBe(PolicyDefaultEvaluators[type as BuiltInPolicyType]);
        }
    });

    it('should describe every data key a built-in evaluator requires', () => {
        for (const definition of PolicyDefaultDefinitions) {
            for (const value of [{}, { scope: 'own' }]) {
                const keys = definition.evaluator.requires ? definition.evaluator.requires(value) : [];

                for (const key of keys) {
                    expect(definition.descriptor.data, `${definition.type} reads ${key}`).toHaveProperty(key);
                }
            }
        }
    });

    it('should refuse a type defined twice', () => {
        expect(() => buildPolicyRegistries([defineIpRange(), defineIpRange()])).toThrow(/more than once/);
    });

    it('should refuse an invalid or reserved type name', () => {
        // 64 is the width of the stored column
        for (const type of ['ip', 'IpRange', 'ip-range', 'withheld', `a${'b'.repeat(64)}`]) {
            expect(() => definePolicy({
                type,
                validator: new Container(),
                evaluator,
            })).toThrow();
        }
    });

    it('should describe the options from the validator and take an invert next to them', async () => {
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

    it('should read a null sent for an optional option as no value', async () => {
        const definition = defineIpRange();

        await expect(definition.validator.run({
            cidrs: ['10.0.0.0/8'],
            note: null,
            invert: null,
        }))
            .resolves.toEqual({ cidrs: ['10.0.0.0/8'] });
    });

    it('should read a null as no value also when the container mounts invert', async () => {
        const definition = definePolicy({
            type: 'notes',
            validator: defineSchema()
                .mount('note', { optional: true }, createValidator(z.string()))
                .mount('invert', { optional: true }, createValidator(z.boolean()))
                .build(),
            evaluator,
        });

        await expect(definition.validator.run({ note: null, invert: true }))
            .resolves.toEqual({ invert: true });
        await expect(definition.validator.run({ invert: 'yes' })).rejects.toThrow();
        expect(definition.descriptor.options).toEqual({
            type: 'object',
            properties: { note: { type: 'string' } },
        });
    });

    it('should let a custom type travel through the catalog projection', async () => {
        const { validators } = buildPolicyRegistries([...PolicyDefaultDefinitions, defineIpRange()]);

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

    it('should describe the options of a built-in type, invert excluded', () => {
        for (const definition of PolicyDefaultDefinitions) {
            expect(definition.descriptor.options).toMatchObject({ type: 'object' });
            expect(definition.descriptor.options?.properties).not.toHaveProperty('invert');
        }

        const required = Object.fromEntries(PolicyDefaultDefinitions
            .filter((definition) => definition.descriptor.options?.required)
            .map((definition) => [definition.type, definition.descriptor.options?.required]));

        expect(required).toEqual({
            [BuiltInPolicyType.COMPOSITE]: ['children'],
            [BuiltInPolicyType.ATTRIBUTE_NAMES]: ['names'],
            [BuiltInPolicyType.ATTRIBUTES]: ['query'],
        });

        expect(PolicyDefaultDefinitions.map((definition) => definition.type).sort())
            .toEqual(Object.values(BuiltInPolicyType).sort());
    });

    describe('invert', () => {
        const define = (custom: IPolicyEvaluator) => definePolicy({
            type: 'custom',
            validator: defineSchema().build(),
            evaluator: custom,
        }).evaluator;

        const ctx = () => definePolicyEvaluationContext();

        it('should invert the outcome of an evaluator that ignores invert', async () => {
            const custom = define({ evaluate: async () => ({ success: true }) });

            await expect(custom.evaluate({ type: 'custom' }, ctx())).resolves.toEqual({ success: true });
            await expect(custom.evaluate({ type: 'custom', invert: false }, ctx())).resolves.toEqual({ success: true });
            await expect(custom.evaluate({ type: 'custom', invert: true }, ctx())).resolves.toEqual({ success: false });
        });

        it('should not invert twice when the evaluator applies invert itself', async () => {
            const custom = define({ evaluate: async (value) => ({ success: maybeInvertPolicyOutcome(true, value.invert) }) });

            await expect(custom.evaluate({ type: 'custom', invert: true }, ctx())).resolves.toEqual({ success: false });
        });

        it('should hand the evaluator the policy without invert', async () => {
            const seen : Record<string, any>[] = [];
            const custom = define({
                evaluate: async (value) => {
                    seen.push(value);

                    return { success: true };
                },
            });

            await custom.evaluate({
                type: 'custom',
                invert: true,
                note: 'a',
            }, ctx());

            expect(seen).toEqual([{ type: 'custom', note: 'a' }]);
        });

        it('should never invert a result that could not be evaluated', async () => {
            const custom = define({ evaluate: async () => ({ success: false, unevaluable: true }) });

            await expect(custom.evaluate({ type: 'custom', invert: true }, ctx()))
                .resolves.toEqual({ success: false, unevaluable: true });
        });

        it('should keep a pending result pending and swap what it can still reach', async () => {
            const pass = eq('visible', true);
            const fail = eq('visible', false);
            const custom = define({
                evaluate: async () => ({
                    success: false,
                    pending: true,
                    reachable: 'pass',
                    condition: pass,
                    failCondition: fail,
                }),
            });

            await expect(custom.evaluate({ type: 'custom', invert: true }, ctx())).resolves.toEqual({
                success: false,
                pending: true,
                reachable: 'fail',
                condition: fail,
                failCondition: pass,
            });
        });

        it('should negate the condition an evaluator lowers to', async () => {
            const condition = eq('visible', true);
            const custom = define({
                evaluate: async () => ({ success: true }),
                toCondition: async () => condition,
            });

            await expect(custom.toCondition!({ type: 'custom' }, ctx())).resolves.toEqual(condition);
            await expect(custom.toCondition!({ type: 'custom', invert: true }, ctx())).resolves.toEqual(not(condition));
        });

        it('should leave a condition that can not be expressed as none', async () => {
            const custom = define({
                evaluate: async () => ({ success: true }),
                toCondition: async () => null,
            });

            await expect(custom.toCondition!({ type: 'custom', invert: true }, ctx())).resolves.toBeNull();
        });
    });
});
