/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { AIdentityProviderForm } from '@authup/client-web-components';
import { PermissionName } from '@authup/core-kit';
import { describeSectionPages } from '../../utils/index.ts';

describeSectionPages({
    section: 'identity-providers',
    label: 'Identity providers',
    createPermission: PermissionName.IDENTITY_PROVIDER_CREATE,
    form: AIdentityProviderForm,
});
