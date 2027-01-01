/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineIssueItem } from '@ebec/core';
import { createValidator } from '@validup/zod';
import { Container, ValidupError } from 'validup';
import { z } from 'zod';
import { isGrant } from '../../permission/grant/index.ts';
import type { Grant } from '../../permission/grant/index.ts';
import type { IdentityPolicyData } from '../../policy/index.ts';
import { authorizationIdentitySchema } from '../schema.ts';
import type { AuthorizationEvaluatorFactoryInput } from '../types.ts';

/**
 * One stored definition or grant, checked shallowly: its policy trees are
 * projected again by the factory, under the caller's validator registry.
 */
const bindingSchema = z.custom<Grant>(
    (value) => isGrant(value),
    { message: 'The entry is not a permission policy binding.' },
);

class AuthorizationEvaluatorFactoryInputValidator extends Container<AuthorizationEvaluatorFactoryInput> {
    override initialize() {
        super.initialize();

        this.mount('definitions', createValidator(z.array(bindingSchema)));
    }
}

const inputValidator = new AuthorizationEvaluatorFactoryInputValidator();
const identityValidator = new Container<{ identity?: IdentityPolicyData }>();

identityValidator.mount('identity', createValidator(
    authorizationIdentitySchema.extend({ grants: z.array(bindingSchema).optional() }).optional(),
));

/**
 * Validate the stored definitions, plus the rule a per-key validator cannot
 * express: a definition carries no `realmScope`. The definition layer applies
 * no reach, so honouring the member would be impossible and ignoring it would
 * read a restriction as none.
 */
export async function parseAuthorizationEvaluatorFactoryInput(
    input: AuthorizationEvaluatorFactoryInput,
) : Promise<Grant[]> {
    // Detach for the reason the catalog's input is detached: a later mutation
    // of the stored data cannot widen what was validated.
    const { definitions } = await inputValidator.run(
        structuredClone({ definitions: input.definitions }) as Record<string, unknown>,
    ) as { definitions: Grant[] };

    for (const [i, definition] of definitions.entries()) {
        if (typeof definition.realmScope === 'undefined') {
            continue;
        }

        throw new ValidupError([defineIssueItem({
            message: 'A definition applies no realm reach.',
            path: ['definitions', i, 'realmScope'],
        })]);
    }

    return definitions;
}

/**
 * Validate the identity a factory creates an evaluator for, its stored grants
 * included, detached from the caller's objects.
 */
export async function parseAuthorizationEvaluatorFactoryIdentity(
    input: IdentityPolicyData | undefined,
) : Promise<IdentityPolicyData | undefined> {
    const { identity } = await identityValidator.run(
        structuredClone({ identity: input }) as Record<string, unknown>,
    ) as { identity?: IdentityPolicyData };

    return identity;
}
