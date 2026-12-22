/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { AdminRouteMetaKey } from '../../../src/route/constants.ts';
import { buildLayoutSideNavigation } from '../../../src/console/config/layout/constants.ts';
import { admin } from '../../utils/console.ts';

describe('config/layout/navigation', () => {
    it('gates every sidebar link on the same permissions', () => {
        const links = buildLayoutSideNavigation(admin)
            .filter((item) => item.type === 'link')
            .map((item) => ({
                url: item.url,
                permissions: item.meta?.[AdminRouteMetaKey.REQUIRED_PERMISSIONS],
            }));

        expect(links).toMatchInlineSnapshot(`
          [
            {
              "permissions": undefined,
              "url": "/",
            },
            {
              "permissions": [
                "realm_read",
                "realm_create",
                "realm_update",
                "realm_delete",
              ],
              "url": "/realms",
            },
            {
              "permissions": [
                "client_read",
                "client_create",
                "client_update",
                "client_delete",
              ],
              "url": "/clients",
            },
            {
              "permissions": [
                "scope_read",
                "scope_create",
                "scope_update",
                "scope_delete",
              ],
              "url": "/scopes",
            },
            {
              "permissions": [
                "identity_provider_read",
                "identity_provider_create",
                "identity_provider_update",
                "identity_provider_delete",
              ],
              "url": "/identity-providers",
            },
            {
              "permissions": [
                "key_read",
                "key_create",
                "key_update",
                "key_delete",
              ],
              "url": "/keys",
            },
            {
              "permissions": [
                "key_read",
                "key_create",
                "key_update",
                "key_delete",
              ],
              "url": "/trust-anchors",
            },
            {
              "permissions": [
                "user_read",
                "user_create",
                "user_update",
                "user_delete",
              ],
              "url": "/users",
            },
            {
              "permissions": [
                "path_read",
                "path_create",
                "path_update",
                "path_delete",
              ],
              "url": "/paths",
            },
            {
              "permissions": [
                "role_read",
                "role_create",
                "role_update",
                "role_delete",
                "role_permission_read",
                "role_permission_create",
                "role_permission_delete",
              ],
              "url": "/roles",
            },
            {
              "permissions": [
                "permission_read",
                "permission_create",
                "permission_update",
                "permission_delete",
              ],
              "url": "/policies",
            },
            {
              "permissions": [
                "permission_read",
                "permission_create",
                "permission_update",
                "permission_delete",
              ],
              "url": "/permissions",
            },
            {
              "permissions": [
                "session_read",
              ],
              "url": "/sessions",
            },
            {
              "permissions": [
                "event_read",
              ],
              "url": "/events",
            },
          ]
        `);
    });
});
