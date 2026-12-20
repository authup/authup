/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyConfig } from '@authup/access';
import type { Result } from '@authup/kit';
import type { ActorContext } from '@authup/server-kit';
import type {
    IPolicyRepository,
    IRealmRepository,
} from '../../../entities/index.ts';
import type { IIdentityPermissionProvider } from '../../permission/types.ts';
import type { IIdentityResolver } from '../../resolver/types.ts';
import type { ClientOwnedReadOptions, IClientRepository } from '../../../entities/client/types.ts';
import type { IPolicyTypeRegistry } from '../../../security/policy/types.ts';

/**
 * Loads a policy as the engine evaluates it: with its options and its
 * children, which a plain row read leaves out.
 */
export interface IPolicyTreeProvider {
    findDescendantsTreeById(id: string): Promise<PolicyConfig | null>;
}

export type PolicyCheckerServiceContext = {
    repository: IPolicyRepository;
    treeProvider: IPolicyTreeProvider;
    realmRepository: IRealmRepository;
    clientRepository: IClientRepository;
    identityResolver: IIdentityResolver;
    identityPermissionProvider: IIdentityPermissionProvider;
    policyTypes: IPolicyTypeRegistry;
};

export interface IPolicyCheckerService {
    /**
     * Resolve a policy by id (UUID) or name and evaluate it against the
     * supplied data. Throws on any failure: entity not found, evaluator
     * denial, validator error.
     *
     * `data[identity]` decides who is evaluated (see `buildPermissionCheckerData`):
     * absent, the actor's identity; `null`, no identity; an identity, that
     * identity as given, which needs PERMISSION_CHECK reaching the subject's
     * stored realm when it is not the actor's own.
     *
     * @param idOrName Policy UUID or name. A name is resolved within the
     *   realm `options.realmId` names (none: the global row) and addresses the row
     *   `options.clientId` owns (none: the clientless row).
     * @param data Caller-supplied evaluation input. A copy is used
     *   internally.
     * @param actor The caller context: its identity is the default (the HTTP
     *   route passes one only when the request's scopes include `global`),
     *   and its evaluator gates a check for another subject.
     * @param options The realm and the owning client a name is resolved in.
     * @throws {ValidationError} When `data[identity]` is present but malformed.
     * @throws {PermissionError} When the actor may not check for the subject.
     * @throws {EntityNotFoundError} When no policy or subject matches.
     * @throws {Error} Whatever the policy engine throws on denial.
     */
    check(
        idOrName: string,
        data: Record<string, any>,
        actor: ActorContext,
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
        options?: ClientOwnedReadOptions,
    ): Promise<Result<null>>;
}
