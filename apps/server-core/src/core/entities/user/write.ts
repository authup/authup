/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionError, evaluateRecord, isPermissionError } from '@authup/access';
import { PermissionName } from '@authup/core-kit';
import type { ActorContext } from '@authup/server-kit';
import type { UserWriteGrant, UserWriteInput } from './types.ts';

/**
 * Decide a write of a user, its custom attributes included: a USER_UPDATE
 * grant decides at record level; on the actor's own user a refusal falls
 * back to the self-manage policy, as when the grant is not held at all.
 */
export async function evaluateUserWrite(actor: ActorContext, input: UserWriteInput): Promise<UserWriteGrant> {
    if (input.update) {
        try {
            await input.update();

            return 'update';
        } catch (e) {
            if (!input.self || !isPermissionError(e)) {
                throw e;
            }
        }
    } else if (!input.self) {
        throw new PermissionError();
    }

    await evaluateRecord(actor.permissionEvaluator, {
        name: PermissionName.USER_SELF_MANAGE,
        realm: input.realm,
        data: input.selfData(),
    });

    return 'self';
}
