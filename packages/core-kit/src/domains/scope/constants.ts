/*
 * Copyright (c) 2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

export enum ScopeName {
    /**
     * Full permissions
     */
    GLOBAL = 'global',

    /**
     * for Openid usage (id-token)
     */
    OPEN_ID = 'openid',

    /**
     * The email address (userinfo)
     */
    EMAIL = 'email',

    /**
     * Roles array (id-token)
     */
    ROLES = 'roles',

    /**
     * The profile without the email address (userinfo)
     */
    IDENTITY = 'identity',
}
