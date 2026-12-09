/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import type { ZodObject } from 'zod';
import { z } from 'zod';
import { AUTHORIZATION_POLICY_WITHHELD_TYPE } from '../../permission/authorization/constants.ts';
import type {
    JSONSchema,
    PolicyTypeDefinition,
    PolicyTypeDefinitionInput,
    PolicyTypeRegistries,
} from './types.ts';

const TYPE_PATTERN = /^[a-z][a-zA-Z0-9]{2,127}$/;

function buildContainer(options: ZodObject) : Container<Record<string, any>> {
    const container = new Container<Record<string, any>>();
    const shape : Record<string, z.ZodType> = { invert: z.boolean().nullable().optional(), ...options.shape };

    for (const [key, schema] of Object.entries(shape)) {
        if (schema.safeParse(undefined).success) {
            container.mount(key, { optional: true }, createValidator(schema));
        } else {
            container.mount(key, createValidator(schema));
        }
    }

    return container;
}

function buildOptionsSchema(options: ZodObject) : JSONSchema {
    const shape = Object.fromEntries(Object.entries(options.shape).filter(([key]) => key !== 'invert'));
    const output = z.toJSONSchema(z.object(shape), { io: 'input', unrepresentable: 'any' }) as JSONSchema;

    delete output.$schema;

    return output;
}

/**
 * Define a policy type: its validator, its evaluator and the descriptor a UI
 * renders its options and its data from.
 *
 * Given its options as one zod object, the validator and the options schema
 * both derive from it, so they cannot disagree.
 *
 * Upstream: tada5hi/validup#536 (zod-first until validup describes containers)
 */
export function definePolicyType(input: PolicyTypeDefinitionInput) : PolicyTypeDefinition {
    if (!TYPE_PATTERN.test(input.type)) {
        throw new SyntaxError(`The policy type "${input.type}" must start with a lowercase letter and hold 3 to 128 letters and digits.`);
    }

    if (input.type === AUTHORIZATION_POLICY_WITHHELD_TYPE) {
        throw new SyntaxError(`The policy type "${input.type}" is reserved.`);
    }

    if ('validator' in input) {
        return {
            type: input.type,
            validator: input.validator,
            evaluator: input.evaluator,
            descriptor: {
                options: input.options ?? null,
                data: input.data ?? {},
            },
        };
    }

    return {
        type: input.type,
        validator: buildContainer(input.options),
        evaluator: input.evaluator,
        descriptor: {
            options: buildOptionsSchema(input.options),
            data: input.data ?? {},
        },
    };
}

/**
 * The validator and evaluator registries of a set of policy types, keyed by
 * type. A type defined twice throws: the second would silently replace the
 * first.
 */
export function buildPolicyTypeRegistries(definitions: PolicyTypeDefinition[]) : PolicyTypeRegistries {
    const output : PolicyTypeRegistries = { validators: {}, evaluators: {} };

    for (const definition of definitions) {
        if (Object.prototype.hasOwnProperty.call(output.evaluators, definition.type)) {
            throw new SyntaxError(`The policy type "${definition.type}" is defined more than once.`);
        }

        output.validators[definition.type] = definition.validator;
        output.evaluators[definition.type] = definition.evaluator;
    }

    return output;
}
