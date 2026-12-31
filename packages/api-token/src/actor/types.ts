/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ActorContext, AuthorizationSnapshot } from '@authup/access';

/** The credential a request was made with. No policy reads it. */
export type ApiTokenReference = {
    /** A uuid v7. */
    id: string,
    name: string,
    /** The first instant the token is refused at. Absent, it never expires. */
    expiresAt?: number,
    /** Whether the token is one of the app's configuration, not a stored one. */
    isStatic: boolean,
};

export type ApiTokenActor = ActorContext &
    Required<Pick<ActorContext, 'identity' | 'grants'>> &
    { snapshot: AuthorizationSnapshot, token: ApiTokenReference };

export interface IApiTokenVerifier {
    /** The actor of a value, undefined for one that is another verifier's. */
    verify(value: string, signal?: AbortSignal) : Promise<ApiTokenActor | undefined>;
}
