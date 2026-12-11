/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IPermissionProvider } from '@authup/access';
import type { Result } from '@authup/kit';
import type { ActorContext } from '@authup/server-kit';
import type {
    IPermissionRepository,
    IRealmRepository,
} from '../../../entities/index.ts';
import type { IIdentityResolver } from '../../resolver/types.ts';
import type { ClientOwnedReadOptions } from '../../../entities/client/types.ts';
import type { IPolicyTypeRegistry } from '../../../security/policy/types.ts';
import type { IIdentityPermissionProvider } from '../types.ts';

export type PermissionCheckerServiceContext = {
    repository: IPermissionRepository;
    realmRepository: IRealmRepository;
    identityResolver: IIdentityResolver;
    permissionProvider: IPermissionProvider;
    identityPermissionProvider: IIdentityPermissionProvider;
    policyTypes: IPolicyTypeRegistry;
};

/**
 * A permission definition by its unique key: the name and the realm and
 * client owning it, `null` (or absent) for none.
 */
export type PermissionCheckDefinition = {
    name: string,
    realmId?: string | null,
    clientId?: string | null,
};

export type PermissionCheckDefinitionOptions = {
    /**
     * Evaluate the subject as stored (see `PermissionCheckerDataOptions`).
     */
    storedIdentity?: boolean,
};

export type PermissionCheckDefinitionResult = Result<null> & {
    /**
     * The next instant a clock-dependent policy could change the answer,
     * when one can and the subject may observe it.
     */
    expiresAt?: Date,
};

export interface IPermissionCheckerService {
    /**
     * Resolve a permission by id (UUID) or name and evaluate it against the
     * supplied data. Throws on any failure: entity not found, evaluator
     * denial, validator error.
     *
     * `data[identity]` decides who is evaluated (see `buildPermissionCheckerData`):
     * absent, the actor's identity; `null`, no identity; an identity, that
     * identity as given, which needs PERMISSION_CHECK reaching the subject's
     * stored realm when it is not the actor's own.
     * The resolved permission row is evaluated, not a global permission of
     * the same name. If
     * `data[attributes]` is present, the evaluator runs a full `evaluate` and
     * its `realmId` reaches the realm reach factor under `realmMatch`;
     * otherwise it runs a `preEvaluate` (data-less gate check).
     *
     * @param idOrName Permission UUID or name. A name is resolved within the
     *   supplied realm (none: the global row) and addresses the row
     *   `options.clientId` owns (none: the clientless row).
     * @param data Caller-supplied evaluation input. A copy is used
     *   internally.
     * @param actor The caller context: its identity is the default (the HTTP
     *   route passes one only when the request's scopes include `global`),
     *   and its evaluator gates a check for another subject.
     * @param realm Optional realm id used to disambiguate name lookups.
     * @param options The client owning the row a name addresses.
     * @throws {ValidationError} When `data[identity]` is present but malformed.
     * @throws {PermissionError} When the actor may not check for the subject.
     * @throws {EntityNotFoundError} When no permission or subject matches.
     * @throws {Error} Whatever the evaluator throws on denial.
     */
    check(
        idOrName: string,
        data: Record<string, any>,
        actor: ActorContext,
        realm?: string,
        options?: ClientOwnedReadOptions,
    ): Promise<void>;

    /**
     * Same as `check`, but collapses a failure of the check itself into a
     * `Result<null>` with `success: false` and the originating error. Use
     * this at boundaries that want to embed denial in a response body
     * rather than propagate it. Resolving the subject still throws: a
     * refusal to check for it answers the request, not the check.
     */
    safeCheck(
        idOrName: string,
        data: Record<string, any>,
        actor: ActorContext,
        realm?: string,
        options?: ClientOwnedReadOptions,
    ): Promise<Result<null>>;

    /**
     * `safeCheck` for the definition with exactly this key, a definition
     * that does not exist answering `success: false` with
     * `EntityNotFoundError`, and with the instant the answer expires.
     */
    safeCheckDefinition(
        definition: PermissionCheckDefinition,
        data: Record<string, any>,
        actor: ActorContext,
        options?: PermissionCheckDefinitionOptions,
    ): Promise<PermissionCheckDefinitionResult>;
}
