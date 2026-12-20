/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IPermissionEvaluator, PermissionCompileContext } from './types.ts';

/**
 * Whether a grant of `name` (any of, for an array) reaches every realm with
 * no narrowing policy, i.e. `realm_scope: any`. Reads the `compile()`
 * verdict, so it relies on the binding policy (`system.default`) being bound
 * to the permission: without it a grant's reach is never evaluated and any
 * grant compiles to `allow`. Fail-closed: a policy-bearing `any` grant
 * compiles to `conditional` and reads as `false`. `owner` names the realm and
 * client owning the definition; absent, the global definition is compiled.
 */
export async function hasUnboundedReach(
    evaluator: IPermissionEvaluator,
    name: string | string[],
    owner: Pick<PermissionCompileContext, 'realmId' | 'clientId'> = {},
): Promise<boolean> {
    const result = await evaluator.compile({
        name,
        realmId: owner.realmId,
        clientId: owner.clientId,
    });

    return result.verdict === 'allow';
}
