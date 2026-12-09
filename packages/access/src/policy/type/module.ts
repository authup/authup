/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { buildIssuesForZodError } from '@validup/zod';
import { Container, ValidupError } from 'validup';
import type { ZodObject } from 'zod';
import { z } from 'zod';
import { isObject } from '@authup/kit';
import { AUTHORIZATION_POLICY_WITHHELD_TYPE } from '../../permission/authorization/constants.ts';
import type {
    JSONSchema,
    PolicyTypeDefinition,
    PolicyTypeDefinitionInput,
    PolicyTypeRegistries,
} from './types.ts';

const TYPE_PATTERN = /^[a-z][a-zA-Z0-9]{2,63}$/;

/**
 * Runs the whole zod object, so its object-level checks (`refine`) and its
 * defaults apply. The input is first reduced to the declared keys: a policy
 * row carries its entity columns (`id`, `name`, ...), which a strict object
 * would otherwise refuse.
 */
class ZodOptionsContainer extends Container<Record<string, any>> {
    protected schema: ZodObject;

    constructor(options: ZodObject) {
        super();

        this.schema = Object.hasOwn(options.shape, 'invert') ?
            options :
            options.safeExtend({ invert: z.boolean().nullable().optional() });
    }

    override async run(input: Record<string, any> = {}) : Promise<Record<string, any>> {
        // A null the option does not accept is no value: the form sends it
        // for a cleared option, which the write path then deletes.
        const declared : Record<string, any> = {};

        for (const [key, schema] of Object.entries(this.schema.shape)) {
            if (!Object.hasOwn(input, key)) {
                continue;
            }

            if (input[key] === null && !(await schema.safeParseAsync(null)).success) {
                continue;
            }

            declared[key] = input[key];
        }

        const result = await this.schema.safeParseAsync(declared);

        if (!result.success) {
            throw new ValidupError(buildIssuesForZodError(result.error, declared));
        }

        return result.data;
    }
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
        throw new SyntaxError(`The policy type "${input.type}" must start with a lowercase letter and hold 3 to 64 letters and digits.`);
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
        validator: new ZodOptionsContainer(input.options),
        evaluator: input.evaluator,
        descriptor: {
            options: buildOptionsSchema(input.options),
            data: input.data ?? {},
        },
    };
}

function isValidTypeName(input: unknown) : input is string {
    return typeof input === 'string' &&
        TYPE_PATTERN.test(input) &&
        input !== AUTHORIZATION_POLICY_WITHHELD_TYPE;
}

/**
 * Whether a value is a policy type definition, duck-typed so a definition
 * built against another copy of this package is recognized too.
 */
export function isPolicyTypeDefinition(input: unknown) : input is PolicyTypeDefinition {
    if (!isObject(input) || !isValidTypeName(input.type)) {
        return false;
    }

    const {
        validator,
        evaluator,
        descriptor,
    } = input;

    return isObject(validator) && typeof validator.run === 'function' &&
        isObject(evaluator) && typeof evaluator.evaluate === 'function' &&
        isObject(descriptor) &&
        (descriptor.options === null || isObject(descriptor.options)) &&
        isObject(descriptor.data);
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
