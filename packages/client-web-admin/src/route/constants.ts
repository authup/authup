/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/** The route meta keys the routing guard, the record links and the record views read. */
export enum AdminRouteMetaKey {
    REQUIRED_LOGGED_IN = 'requireLoggedIn',
    REQUIRED_LOGGED_OUT = 'requireLoggedOut',

    REQUIRED_PERMISSIONS = 'requirePermissions',

    /** The route handles a `?code=` itself, so the host's guard must not redeem it as a login. */
    IGNORE_AUTHORIZATION_CODE = 'ignoreAuthorizationCode',

    /** The key of the record view a route opens. */
    RECORD_VIEW = 'recordView',
}

/** The names of the routes a component of this package links to. */
export enum AdminRouteName {
    /** Where the authorization server sends the result of a client's sign-in test. */
    CLIENT_TEST_CALLBACK = 'authup-admin:client-test-callback',
}
