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
    validator: defineSchema()
        .mount('cidrs', createValidator(z.array(z.string()).min(1)))
        .mount('note', { optional: true }, createValidator(z.string()))
        .build(),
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
        const definition = definePolicyType({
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

    it('should describe the options of a built-in type, invert excluded', () => {
        for (const definition of PolicyDefaultTypes) {
            expect(definition.descriptor.options).toMatchObject({ type: 'object' });
            expect(definition.descriptor.options?.properties).not.toHaveProperty('invert');
        }

        const required = Object.fromEntries(PolicyDefaultTypes
            .filter((definition) => definition.descriptor.options?.required)
            .map((definition) => [definition.type, definition.descriptor.options?.required]));

        expect(required).toEqual({
            [BuiltInPolicyType.COMPOSITE]: ['children'],
            [BuiltInPolicyType.ATTRIBUTE_NAMES]: ['names'],
            [BuiltInPolicyType.ATTRIBUTES]: ['query'],
        });

        expect(PolicyDefaultTypes.map((definition) => definition.type).sort())
            .toEqual(Object.values(BuiltInPolicyType).sort());
    });
});
