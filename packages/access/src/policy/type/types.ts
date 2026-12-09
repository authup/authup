/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Container } from 'validup';
import type { ZodObject } from 'zod';
import type { IPolicyEvaluator, PolicyEvaluators } from '../evaluation/index.ts';
import type { PolicyValidators } from '../types.ts';

/**
 * A JSON Schema (draft 2020-12) as a plain object.
 */
export type JSONSchema = Record<string, unknown>;

/**
 * What a policy data key holds, so a caller can supply it.
 *
 * - `record`: the resource row acted on (`attributes`).
 * - `recordKeys`: the names of the keys a write touches (`attributeNames`).
 * - `identity`: the subject, filled from the request or the checked record, never an input.
 * - `permissionBinding`: the subject's grants, loaded by the server, never an input.
 * - `value`: a key of the type's own, shaped by `schema`.
 */
export type PolicyDataKeyDescriptor = {
    kind: 'record' | 'recordKeys' | 'identity' | 'permissionBinding',
} | {
    kind: 'value',
    schema: JSONSchema,
};

export type PolicyTypeDescriptor = {
    /**
     * The options a policy of this type takes, as an object schema, `invert`
     * excluded. `null` when the type does not describe them.
     */
    options: JSONSchema | null,
    /**
     * Every data key the type's evaluator may read, keyed by name.
     */
    data: Record<string, PolicyDataKeyDescriptor>,
};

export type PolicyTypeDefinition = {
    type: string,
    validator: Container<Record<string, any>>,
    evaluator: IPolicyEvaluator,
    descriptor: PolicyTypeDescriptor,
};

export type PolicyTypeDefinitionInput = {
    type: string,
    /**
     * The options as one zod object: the validator and the options schema
     * both derive from it. An optional `invert` is added unless declared.
     */
    options: ZodObject,
    evaluator: IPolicyEvaluator,
    data?: Record<string, PolicyDataKeyDescriptor>,
} | {
    type: string,
    validator: Container<Record<string, any>>,
    evaluator: IPolicyEvaluator,
    /**
     * The options schema, stated by hand next to an explicit validator.
     */
    options?: JSONSchema | null,
    data?: Record<string, PolicyDataKeyDescriptor>,
};

export type PolicyTypeRegistries = {
    validators: PolicyValidators,
    evaluators: PolicyEvaluators,
};

/**
 * A policy type as a UI sees it: no code, only what it takes and reads.
 */
export type PolicyTypeDescription = PolicyTypeDescriptor & {
    type: string,
    builtIn: boolean,
};
