/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionName } from '@authup/core-kit';

/**
 * One of these lets a visitor read the certificate identities of a client, the
 * same set the server's read gate accepts.
 */
export const CLIENT_CERTIFICATE_IDENTITY_ACCESS_PERMISSIONS : PermissionName[] = [
    PermissionName.CLIENT_READ,
    PermissionName.CLIENT_UPDATE,
    PermissionName.CLIENT_DELETE,
];
