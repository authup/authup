/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

export enum RouteMetaKey {
    REQUIRE_LOGGED_IN = 'requireLoggedIn',
    REQUIRE_LOGGED_OUT = 'requireLoggedOut',

    REQUIRE_PERMISSIONS = 'requirePermissions',

    /** The route handles a `?code=` itself, so the middleware does not redeem it as a login. */
    IGNORE_AUTHORIZATION_CODE = 'ignoreAuthorizationCode',
}
