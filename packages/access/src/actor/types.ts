/*
 * Copyright (c) 2025-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IPermissionEvaluator } from '../permission/evaluator/index.ts';
import type { Grant } from '../permission/grant/types.ts';

/**
 * The identity a resource server holds for a caller: what an introspected
 * token offers (`sub`, `sub_kind`, `realm_id`, `realm_name`, `client_id`).
 * `clientName` is the `client_name` claim where the token carries one. `name` is
 * what the identity is called, for people: no policy reads it.
 */
export type ActorIdentity = {
    /** user, client, apiToken */
    type: string,
    id: string,
    name?: string | null,
    realmId?: string | null,
    realmName?: string | null,
    clientId?: string | null,
    clientName?: string | null,
};

/**
 * An evaluator that can hand out a copy of itself holding only those of
 * its own grants that one of `grants` names (same permission, reach and
 * policy): never more grants than the actor holds. A check on an inverted
 * `permissionBinding` can still pass for the copy alone, since it asks for a
 * grant to be missing. Lets a service tell which grant passes a gate.
 */
export interface INarrowablePermissionEvaluator extends IPermissionEvaluator {
    narrowGrants(grants: Grant[]): IPermissionEvaluator;
}

/**
 * What a service receives instead of a request. The identity defaults to
 * `ActorIdentity`; server-core narrows it to the full user or client row.
 */
export type ActorContext<TIdentity = ActorIdentity> = {
    permissionEvaluator: INarrowablePermissionEvaluator;
    identity?: TIdentity;
    /**
     * The actor's own grants, as its request resolved them (for a token, the
     * grants that token carries). A service delegating the actor's grants reads
     * these, so it checks exactly what the actor's gates evaluated.
     */
    grants?: () => Promise<Grant[]>;
    /**
     * True when the credential delegates none of the identity's authority (a
     * token without the `global` scope). Grants are already empty then;
     * ownership shortcuts must not apply either.
     */
    scopeRestricted?: boolean;
};
