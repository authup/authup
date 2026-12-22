/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { APathForm } from '@authup/client-web-components';
import { PermissionName } from '@authup/core-kit';
import { describeSectionPages } from '../../utils/index.ts';

describeSectionPages({
    section: 'paths',
    label: 'Paths',
    createPermission: PermissionName.PATH_CREATE,
    form: APathForm,
});
