/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createValidator } from '@validup/zod';
import type { ContainerRunOptions } from 'validup';
import { Container } from 'validup';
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

const INVERT_KEY = 'invert';

/**
 * A type's options validator plus the optional `invert` every policy takes.
 * A null sent for an optional option is no value: the form sends it for a
 * cleared option, which the write path then deletes.
 */
class PolicyOptionsContainer extends Container<Record<string, any>> {
    constructor(options: Container<Record<string, any>>) {
        super();

        this.mount(options);
        this.mount(INVERT_KEY, { optional: true }, createValidator(z.boolean().nullable()));
    }

    override async run(
        input: Record<string, any> = {},
        options: ContainerRunOptions<Record<string, any>> = {},
    ) : Promise<Record<string, any>> {
        return super.run(input, { optionalValue: ['undefined', 'null'], ...options });
    }
}

function readProperties(schema: JSONSchema) : Record<string, unknown> {
    return isObject(schema.properties) ? schema.properties : {};
}

/**
 * The options schema of a validator, `invert` excluded. A part the
 * validator cannot describe is `{}` (any value).
 */
function buildOptionsSchema(validator: Container<Record<string, any>>) : JSONSchema {
    const output = { ...validator.describe() };

    delete output.$schema;

    const properties = readProperties(output);

    if (!Object.hasOwn(properties, INVERT_KEY)) {
        return output;
    }

    output.properties = Object.fromEntries(Object.entries(properties).filter(([key]) => key !== INVERT_KEY));

    const required = Array.isArray(output.required) ?
        output.required.filter((key) => key !== INVERT_KEY) :
        [];

    if (required.length > 0) {
        output.required = required;
    } else {
        delete output.required;
    }

    return output;
}

/**
 * Define a policy type: its validator, its evaluator and the descriptor a UI
 * renders its options and its data from. The options schema is the
 * validator's own description, so the two cannot disagree.
 *
 * A validator mounting `invert` itself is used as is; any other gets an
 * optional `invert` mounted next to its options.
 */
export function definePolicyType(input: PolicyTypeDefinitionInput) : PolicyTypeDefinition {
    if (!TYPE_PATTERN.test(input.type)) {
        throw new SyntaxError(`The policy type "${input.type}" must start with a lowercase letter and hold 3 to 64 letters and digits.`);
    }

    if (input.type === AUTHORIZATION_POLICY_WITHHELD_TYPE) {
        throw new SyntaxError(`The policy type "${input.type}" is reserved.`);
    }

    const description = input.validator.describe();

    return {
        type: input.type,
        validator: Object.hasOwn(readProperties(description), INVERT_KEY) ?
            input.validator :
            new PolicyOptionsContainer(input.validator),
        evaluator: input.evaluator,
        descriptor: {
            options: buildOptionsSchema(input.validator),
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
