/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AuthZENEvaluationRequest } from '@authup/access';
import { BuiltInPolicyType } from '@authup/access';
import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { z } from 'zod';

/**
 * How many evaluations one batch may carry: each is a definition lookup and a
 * policy-tree walk, like one call of the single form.
 */
export const AUTHZEN_EVALUATIONS_MAX = 64;

/**
 * The data keys an AuthZEN request names through its own members (the
 * subject, the record); a `context` carrying one is refused rather than let
 * it override them.
 */
const RESERVED_CONTEXT_KEYS = [
    BuiltInPolicyType.IDENTITY,
    BuiltInPolicyType.ATTRIBUTES,
    BuiltInPolicyType.PERMISSION_BINDING,
] as string[];

const propertiesSchema = z.record(z.string(), z.unknown());

const entitySchema = z.object({
    type: z.string().min(1).max(128),
    id: z.string().max(256),
    properties: propertiesSchema.optional(),
}).loose();

const actionSchema = z.object({
    name: z.string().trim().toLowerCase().min(1)
        .max(128),
    properties: z.object({
        realmId: z.uuid().nullable().optional(),
        clientId: z.uuid().nullable().optional(),
    }).loose().optional(),
}).loose();

const contextSchema = propertiesSchema.refine(
    (value) => RESERVED_CONTEXT_KEYS.every((key) => !Object.hasOwn(value, key)),
    { message: `The context may not carry ${RESERVED_CONTEXT_KEYS.join(', ')}: the subject and the resource name them.` },
);

/**
 * One AuthZEN 1.0 access evaluation request. `subject`, `action` and
 * `resource` are required; unknown members are kept, as the spec allows
 * extensions.
 */
export class AuthZENEvaluationValidator extends Container<AuthZENEvaluationRequest> {
    override initialize() {
        super.initialize();

        this.mount('subject', createValidator(entitySchema));
        this.mount('action', createValidator(actionSchema));
        this.mount('resource', createValidator(entitySchema));
        this.mount('context', { optional: true }, createValidator(contextSchema));
    }
}
