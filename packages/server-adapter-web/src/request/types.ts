/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AuthorizationGrant, IAuthorizationCatalogCache } from '@authup/access';

export type BuildRequestActorOptions = {
    /**
     * The authorization catalog the evaluator is built over. Without it every
     * evaluation is denied.
     */
    catalog?: IAuthorizationCatalogCache,
    /**
     * The grants the request's identity holds, in the wire form a token
     * carries (`permissions` of the verification result).
     */
    grants?: AuthorizationGrant[],
};
