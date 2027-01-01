/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineIssueItem } from '@ebec/core';
import { DecisionStrategy } from '@authup/kit';
import { createValidator } from '@validup/zod';
import { Container, ValidupError } from 'validup';
import { z } from 'zod';
import { RealmScope } from '../realm-scope/index.ts';
import type {
    AuthorizationCatalog,
    AuthorizationEvaluatorInput,
    AuthorizationGrant,
    AuthorizationGrantsInput,
} from './types.ts';

export type AuthorizationEvaluatorInputParsed = {
    catalog: AuthorizationCatalog,
    grants: AuthorizationGrant[],
    identity: AuthorizationEvaluatorInput['identity'],
};

export type AuthorizationGrantsInputParsed = {
    catalog: AuthorizationCatalog,
    grants: AuthorizationGrant[],
};

export type AuthorizationHolderParsed = Pick<AuthorizationEvaluatorInputParsed, 'grants' | 'identity'>;

const id = z.string().min(1);
const namespaceId = id.nullable();

/**
 * A policy node as it travels. Deliberately LOOSE: every key beyond `type` is
 * that type's own configuration, and `projectAuthorizationPolicy` is what
 * validates it, by running the type's own validator. Mounting a node in a
 * validup container would strip every key the container does not mount, and
 * the whole configuration would go with it.
 */
export const authorizationPolicySchema = z.looseObject({ type: z.string().min(1) });

/**
 * One permission definition. `policies` carries the ids of its
 * definition-layer trees, or `null` when the server could not project one.
 */
export const authorizationDefinitionSchema = z.object({
    name: z.string().min(1),
    realmId: namespaceId,
    clientId: namespaceId,
    decisionStrategy: z.enum(DecisionStrategy).nullable(),
    policies: z.array(id).nullable(),
});

export const authorizationCatalogSchema = z.object({
    policies: z.record(id, authorizationPolicySchema),
    permissions: z.array(authorizationDefinitionSchema),
    meta: z.object({ policyTypes: z.array(z.string()) }).optional(),
});

/**
 * One grant of the identity, as the introspection endpoints report it.
 * Whether a grant's policy ids are declared is checked against the catalog
 * the consumer holds, since the two travel separately.
 */
export const authorizationGrantSchema = z.object({
    name: z.string().min(1),
    realm_id: namespaceId.optional(),
    client_id: namespaceId.optional(),
    realm_scope: z.enum(RealmScope).nullish(),
    policies: z.array(id).nullish(),
});

export const authorizationIdentitySchema = z.object({
    id: z.string().min(1),
    type: z.enum(['user', 'client', 'apiToken']),
    realmId: z.string().nullish(),
    realmName: z.string().nullish(),
    clientId: z.string().nullish(),
});

/**
 * The grants an introspection reports and the identity it names. A validup
 * container over zod mounts, the shape every validator in this package uses.
 */
export class AuthorizationHolderValidator extends Container<Omit<AuthorizationEvaluatorInput, 'catalog'>> {
    override initialize() {
        super.initialize();

        this.mount('grants', createValidator(z.array(authorizationGrantSchema).optional()));
        this.mount('identity', createValidator(authorizationIdentitySchema.optional()));
    }
}

const catalogValidator = new Container<Pick<AuthorizationEvaluatorInput, 'catalog'>>();

catalogValidator.mount('catalog', createValidator(authorizationCatalogSchema));

const holderValidator = new AuthorizationHolderValidator();

function assertCatalogPoliciesDeclared(catalog: AuthorizationCatalog) : void {
    for (const [i, definition] of catalog.permissions.entries()) {
        for (const [j, policyId] of (definition.policies ?? []).entries()) {
            if (Object.hasOwn(catalog.policies, policyId)) {
                continue;
            }

            throw new ValidupError([defineIssueItem({
                message: `The policy ${policyId} is not declared by the catalog.`,
                path: ['catalog', 'permissions', i, 'policies', j],
            })]);
        }
    }
}

/**
 * Validate a catalog, plus the rule a per-key validator cannot express.
 *
 * Every id a definition names must be a key of `policies`: a dangling id
 * resolves to `undefined`, which reads as "this layer carries no policy", so
 * a catalog that merely omitted a tree would grant unrestricted access rather
 * than fail. The lookup is own-property only, so an id such as `constructor`
 * cannot be answered by a member of `Object.prototype`.
 */
export async function parseAuthorizationCatalog(input: unknown) : Promise<AuthorizationCatalog> {
    // Detach: a later mutation of a cached HTTP response cannot widen grants
    // after validation (attribute queries carry arbitrary nested data).
    //
    // The cast is the container's boundary: its generic describes the INPUT,
    // whose wire members are `unknown` by design, while what a run returns is
    // what the mounted schemas accepted (the `parseThemeManifest` idiom).
    const { catalog } = await catalogValidator.run(
        structuredClone({ catalog: input }) as Record<string, any>,
    ) as { catalog: AuthorizationCatalog };

    assertCatalogPoliciesDeclared(catalog);

    return catalog;
}

/**
 * Validate the identity and its grants, plus the rule per-key validators
 * cannot express: the two travel together. Grants without an identity
 * belong to nobody, while an identity without a grant list is the shape an
 * INACTIVE introspection produces (`permissions` is absent unless the
 * credential is active), which read as "holds nothing" would authorize every
 * definition that carries no binding check. An identity holding no grant says
 * so with an empty array.
 */
export async function parseAuthorizationHolder(
    input: Omit<AuthorizationEvaluatorInput, 'catalog'>,
) : Promise<AuthorizationHolderParsed> {
    const identityGiven = typeof input.identity !== 'undefined';
    const grantsGiven = typeof input.grants !== 'undefined';

    if (!identityGiven && grantsGiven) {
        throw new ValidupError([defineIssueItem({
            message: 'Grants require the identity they belong to.',
            path: ['identity'],
        })]);
    }

    if (identityGiven && !grantsGiven) {
        throw new ValidupError([defineIssueItem({
            message: 'An identity requires its grant list; pass an empty array for an identity holding none.',
            path: ['grants'],
        })]);
    }

    const { grants, identity } = await holderValidator.run(
        structuredClone({ grants: input.grants, identity: input.identity }) as Record<string, any>,
    ) as {
        grants?: AuthorizationGrant[],
        identity?: AuthorizationEvaluatorInput['identity'],
    };

    return { grants: grants ?? [], identity };
}

/**
 * Validate the whole input `createAuthorizationEvaluator` takes. Both halves
 * are detached before anything is awaited, so what is evaluated is the input
 * as it was handed over.
 */
export async function parseAuthorizationEvaluatorInput(
    input: AuthorizationEvaluatorInput,
) : Promise<AuthorizationEvaluatorInputParsed> {
    const [holder, catalog] = await Promise.all([
        parseAuthorizationHolder(input),
        parseAuthorizationCatalog(input.catalog),
    ]);

    return { catalog, ...holder };
}

/**
 * Validate the input of `buildAuthorizationGrants` under the catalog rules.
 * There is no identity: grants are built before anyone evaluates them.
 */
export async function parseAuthorizationGrantsInput(
    input: AuthorizationGrantsInput,
) : Promise<AuthorizationGrantsInputParsed> {
    // detached before anything is awaited, like the catalog
    const holder = structuredClone({ grants: input.grants }) as Record<string, any>;
    const catalog = await parseAuthorizationCatalog(input.catalog);
    const { grants } = await holderValidator.run(holder) as { grants?: AuthorizationGrant[] };

    return { catalog, grants: grants ?? [] };
}

/**
 * One verdict: the permission namespace and the requested target realms it
 * holds in. A realm value is a realm key the caller itself supplied, or `null`
 * for the global rows, so nothing here is resolved or looked up.
 */
export const authorizationCheckPermissionSchema = z.object({
    name: z.string().min(1),
    realmId: namespaceId.optional(),
    clientId: namespaceId.optional(),
    targetRealms: z.array(z.string().min(1).nullable()).min(1),
});

export const authorizationCheckPermissionsSchema = z.array(authorizationCheckPermissionSchema);
