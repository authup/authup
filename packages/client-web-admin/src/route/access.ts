/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType, PolicyData } from '@authup/access';
import type { Store } from '@authup/client-web-kit';
import type { RouteLocationNormalized } from 'vue-router';
import { AdminRouteMetaKey } from './constants.ts';

/**
 * Whether the session holds a permission of every matched route that requires
 * one. For a navigation guard, after the session is resolved and
 * `requireLoggedIn` is checked. It names no record, so the page and the API
 * still decide about the single one.
 */
export async function canOpenAdminRoute(route: Pick<RouteLocationNormalized, 'matched'>, store: Store) : Promise<boolean> {
    const data = new PolicyData({ [BuiltInPolicyType.IDENTITY]: store.userId ? { type: 'user', id: store.userId } : undefined });

    for (const { meta } of route.matched) {
        const permissions = meta[AdminRouteMetaKey.REQUIRED_PERMISSIONS] ?? [];

        if (permissions.length === 0) {
            continue;
        }

        try {
            await store.permissionEvaluator.preEvaluateOneOf({ name: permissions, data });
        } catch {
            return false;
        }
    }

    return true;
}
