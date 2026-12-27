/*
 * Copyright (c) 2025-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Grant } from '@authup/access';
import { BuiltInPolicyType, evaluateRecordUpdate } from '@authup/access';
import type { Identity } from '@authup/core-kit';
import { isObject } from '@authup/kit';
import type { ActorContext, ActorIdentity } from './actor/types.ts';
import { readChangedAttributeNames } from './changes.ts';
import type { EntityUpdateEvaluationResolvers } from './types.ts';

export abstract class AbstractEntityService {
    /**
     * Whether the actor may reach its own account without a permission: it
     * has an identity and its credential is not scope-restricted. Every
     * ownership shortcut asks this first, so a token without the `global`
     * scope falls through to the permission gate like a stranger.
     */
    protected mayActOnOwnAccount(actor: ActorContext<unknown>): boolean {
        return !!actor.identity && actor.scopeRestricted !== true;
    }

    /**
     * The actor's grants, or none: an actor whose grants were not resolved can
     * delegate nothing, so a missing resolver denies rather than widens.
     */
    protected async getActorGrants(actor: ActorContext<unknown>): Promise<Grant[]> {
        return actor.grants ? actor.grants() : [];
    }

    /**
     * The actor's realm id, from the full row (`identity.data`) or from a
     * narrow {@link ActorIdentity}.
     */
    protected getActorRealmId(actor: ActorContext<Identity | ActorIdentity>): string | undefined {
        if (!actor.identity) {
            return undefined;
        }

        if (!('data' in actor.identity)) {
            return actor.identity.realmId || undefined;
        }

        const { data } = actor.identity;

        if (data.realmId) {
            return data.realmId;
        }

        if (isObject(data.realm) && data.realm.id) {
            return data.realm.id;
        }

        return undefined;
    }

    /**
     * An UPDATE is allowed only when the permission passes for BOTH the stored
     * row (the actor may only change a row it can already reach) and the
     * updated row (the row must stay in reach afterwards). Evaluating the
     * updated row alone lets an update move a row INTO reach, e.g. refile a
     * client into the folder an ATTRIBUTES policy grants (#3654).
     *
     * Each row is evaluated as the ATTRIBUTES of its own check. An attribute
     * names policy decides which fields the actor may write, so it judges the
     * fields the update changes, never the rest of the row: `current` has to
     * be a snapshot taken before `next` was merged. `realm` is
     * required and resolves the RECORD's realm per row (the stored row's realm
     * for the stored check), which each grant's `realm_scope` is matched
     * against.
     */
    protected async evaluateUpdate(
        actor: ActorContext<unknown>,
        name: string,
        current: Record<string, any>,
        next: Record<string, any>,
        resolvers: EntityUpdateEvaluationResolvers,
    ): Promise<void> {
        const names = readChangedAttributeNames(current, next);
        const target = (row: Record<string, any>) => ({
            realm: resolvers.realm(row),
            ...(resolvers.client ? { client: resolvers.client(row) } : {}),
            data: {
                [BuiltInPolicyType.ATTRIBUTES]: row,
                [BuiltInPolicyType.ATTRIBUTE_NAMES]: names,
            },
        });

        await evaluateRecordUpdate(actor.permissionEvaluator, {
            name,
            current: target(current),
            next: target(next),
        });
    }
}
