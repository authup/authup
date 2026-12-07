/*
 * Copyright (c) 2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

export const REALM_MASTER_NAME = 'master';
export const REALM_NAME_REGEX = /^[a-zA-Z0-9_]{3,128}$/;

/**
 * The realm settings stored as attribute rows (`kind = 'internal'`), served
 * as fields of the realm (#4004). Each narrows a deployment workflow:
 * `false` switches it off, `null` (or absent) inherits the deployment value.
 */
export enum RealmAttributeName {
    REGISTRATION_ENABLED = 'registrationEnabled',
    PASSWORD_RECOVERY_ENABLED = 'passwordRecoveryEnabled',
    EMAIL_VERIFICATION_ENABLED = 'emailVerificationEnabled',
}
