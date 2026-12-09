/*
 * Copyright (c) 2025-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ActorContext as AccessActorContext } from '@authup/access';
import type { Identity } from '@authup/core-kit';

export type { ActorIdentity, INarrowablePermissionEvaluator } from '@authup/access';

/**
 * What a service receives instead of a request. The identity defaults to
 * the full user or client row; a resource server uses `ActorContext<ActorIdentity>`.
 */
export type ActorContext<TIdentity = Identity> = AccessActorContext<TIdentity>;
