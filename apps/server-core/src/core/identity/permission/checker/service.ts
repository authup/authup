/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    BasePolicy,
    IdentityPolicyData,
    PermissionEvaluationContext,
    PolicyTransitionSink,
} from '@authup/access';
import {
    BuiltInPolicyType,
    PermissionError,
    PermissionEvaluator,
    buildPermissionKey,
    createPolicyTransitionCollector,
    definePolicyData,
} from '@authup/access';
import type { Permission } from '@authup/core-kit';
import type { Result } from '@authup/kit';
import { hasOwnProperty } from '@authup/kit';
import { EntityNotFoundError, normalizeError } from '@authup/errors';
import type { ActorContext } from '@authup/server-kit';
import { deniesWithoutGrant } from '../../../authorization/check.ts';
import { PolicyEngine } from '../../../security/policy/engine.ts';
import { buildPermissionCheckerData } from './data.ts';
import type { PermissionCheckerData } from './data.ts';
import type {
    IPermissionCheckerService,
    PermissionCheckDefinition,
    PermissionCheckDefinitionOptions,
    PermissionCheckDefinitionResult,
    PermissionCheckerServiceContext,
} from './types.ts';
import { findClientOwnedRowByKey } from '../../../entities/client/owner-realm.ts';
import type { ClientOwnedReadOptions } from '../../../entities/client/types.ts';

export class PermissionCheckerService implements IPermissionCheckerService {
    protected ctx: PermissionCheckerServiceContext;

    constructor(ctx: PermissionCheckerServiceContext) {
        this.ctx = ctx;
    }

    async check(
        idOrName: string,
        data: Record<string, any>,
        actor: ActorContext,
        options: ClientOwnedReadOptions = {},
    ): Promise<void> {
        const input = await buildPermissionCheckerData(data, actor, this.ctx);

        await this.evaluate(idOrName, input, options);
    }

    async safeCheck(
        idOrName: string,
        data: Record<string, any>,
        actor: ActorContext,
        options: ClientOwnedReadOptions = {},
    ): Promise<Result<null>> {
        // outside the try: being refused the subject answers the request, not the check
        const input = await buildPermissionCheckerData(data, actor, this.ctx);

        try {
            await this.evaluate(idOrName, input, options);

            return { success: true, data: null };
        } catch (e) {
            return { success: false, error: normalizeError(e) };
        }
    }

    async safeCheckDefinition(
        definition: PermissionCheckDefinition,
        data: Record<string, any>,
        actor: ActorContext,
        options: PermissionCheckDefinitionOptions = {},
    ): Promise<PermissionCheckDefinitionResult> {
        // outside the try: being refused the subject answers the request, not the check
        const input = await buildPermissionCheckerData(data, actor, this.ctx, { storedIdentity: options.storedIdentity });

        // the owner-key rule of every other check: no realm names the global
        // row, a client its own row (in the client's realm), none the clientless one
        const entity = await findClientOwnedRowByKey(definition.name, this.ctx, {
            realmKey: definition.realmId ?? null,
            clientKey: definition.clientId ?? undefined,
        });

        if (!entity) {
            return { success: false, error: new EntityNotFoundError() };
        }

        const transitions = createPolicyTransitionCollector();

        let result : PermissionCheckDefinitionResult;

        try {
            this.assertSubjectActive(entity, input);

            await this.evaluateEntity(entity, input.data, transitions);

            result = { success: true, data: null };
        } catch (e) {
            result = { success: false, error: normalizeError(e) };
        }

        if (transitions.next && (result.success || await this.affectsSubject(entity, input.data))) {
            result.expiresAt = transitions.next;
        }

        return result;
    }

    /**
     * Whether the clock of a denied check can move the subject's answer, the
     * rule of the batch check: not when the definition denies everyone
     * holding no grant of it and the subject holds none, since the instant
     * would only disclose the window of a permission it cannot hold.
     */
    protected async affectsSubject(entity: Permission, input: Record<string, any>) : Promise<boolean> {
        const key = buildPermissionKey({
            name: entity.name,
            realmId: entity.realmId ?? null,
            clientId: entity.clientId ?? null,
        });

        const identity = input[BuiltInPolicyType.IDENTITY] as IdentityPolicyData | null | undefined;

        const holdsGrant = !!identity?.grants?.some((grant) => buildPermissionKey(grant.permission) === key);

        if (holdsGrant) {
            return true;
        }

        const binding = await this.ctx.permissionProvider.findOne({
            name: entity.name,
            realmId: entity.realmId ?? null,
            clientId: entity.clientId ?? null,
        });

        if (!binding || binding.grants.length === 0) {
            return true;
        }

        return binding.grants.some((grant) => !grant.policy || !deniesWithoutGrant(grant.policy as BasePolicy & Record<string, any>));
    }

    protected async evaluate(
        idOrName: string,
        input: PermissionCheckerData,
        options: ClientOwnedReadOptions,
    ): Promise<void> {
        // a name without a realm names the global row, without a client the clientless one
        const entity = await findClientOwnedRowByKey(idOrName, this.ctx, {
            realmKey: options.realmKey ?? null,
            clientKey: options.clientKey,
        });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        this.assertSubjectActive(entity, input);

        await this.evaluateEntity(entity, input.data);
    }

    protected assertSubjectActive(entity: Permission, input: PermissionCheckerData) : void {
        if (input.inactive) {
            throw PermissionError.denied(entity.name);
        }
    }

    protected async evaluateEntity(
        entity: Permission,
        input: Record<string, any>,
        transitions?: PolicyTransitionSink,
    ): Promise<void> {
        // Surface the resource realm to the realm_scope reach factor (realm-match scope mode).
        // Only when the body carries an ATTRIBUTES realm — so a realm-less check still rides
        // the preEvaluate path below and neutral-passes.
        const attributes = input[BuiltInPolicyType.ATTRIBUTES] as Record<string, any> | undefined;

        if (attributes && hasOwnProperty(attributes, 'realmId')) {
            input[BuiltInPolicyType.REALM_MATCH] = attributes.realmId ?? null;
        }

        // the data already says which identity is evaluated, so nothing may re-assert it
        const evaluator = new PermissionEvaluator({
            provider: this.ctx.permissionProvider,
            policyEngine: new PolicyEngine(this.ctx.policyTypes),
        });

        // the resolved row, not a global permission of the same name
        const evaluationContext: PermissionEvaluationContext = {
            name: entity.name,
            realmId: entity.realmId,
            clientId: entity.clientId,
            data: definePolicyData(input),
            ...(transitions ? { options: { transitions } } : {}),
        };

        if (
            evaluationContext.data &&
            evaluationContext.data.has(BuiltInPolicyType.ATTRIBUTES)
        ) {
            await evaluator.evaluate(evaluationContext);
        } else {
            await evaluator.preEvaluate(evaluationContext);
        }
    }
}
