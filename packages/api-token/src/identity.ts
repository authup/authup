/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PolicyIdentityDataValidator } from '@authup/access';
import type { ActorIdentity } from '@authup/access';

/** By the rules of the evaluator, which denies everything to an identity they refuse. */
export async function parseIdentity(identity: ActorIdentity) : Promise<ActorIdentity> {
    return await new PolicyIdentityDataValidator().run({ ...identity, grants: undefined }) as ActorIdentity;
}
