/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ARealmForm } from '@authup/client-web-components';
import { PermissionName } from '@authup/core-kit';
import { describeSectionPages } from '../../utils/index.ts';

describeSectionPages({
    section: 'realms',
    label: 'Realms',
    createPermission: PermissionName.REALM_CREATE,
    form: ARealmForm,
    recordMeta: {
        endpoints: {
            issuer: 'http://fake.test/realms/alpha',
            openidConfiguration: 'http://fake.test/realms/alpha/.well-known/openid-configuration',
            jwks: 'http://fake.test/realms/alpha/jwks',
        },
    },
});
