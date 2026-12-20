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
     * An OpenID Connect login: the id_token and the subject, no claim about the person
     */
    OPEN_ID = 'openid',

    /**
     * The email address (id_token, userinfo)
     */
    EMAIL = 'email',

    /**
     * The names of the user's roles (id_token, userinfo)
     */
    ROLES = 'roles',

    /**
     * The profile without the email address (id_token, userinfo)
     */
    PROFILE = 'profile',
}
