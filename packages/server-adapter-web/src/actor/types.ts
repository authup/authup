/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ActorIdentity, AuthorizationGrant, IAuthorizationCatalogCache } from '@authup/access';

export type BuildActorOptions = {
    /**
     * Who the actor is; none for an anonymous caller, which holds no grants.
     */
    identity?: ActorIdentity,
    /**
     * The authorization catalog the evaluator is built over. Without it every
     * evaluation is denied.
     */
    catalogCache?: IAuthorizationCatalogCache,
    /**
     * The grants the identity holds, in the wire form a token
     * carries (`permissions` of the verification result).
     */
    grants?: AuthorizationGrant[],
};
