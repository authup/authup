/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * The entity sections that own a top-level route group
 * (`/clients`, `/users`, ...).
 */
export enum AdminSectionName {
    REALMS = 'realms',
    CLIENTS = 'clients',
    SCOPES = 'scopes',
    IDENTITY_PROVIDERS = 'identity-providers',
    KEYS = 'keys',
    TRUST_ANCHORS = 'trust-anchors',
    USERS = 'users',
    PATHS = 'paths',
    ROLES = 'roles',
    POLICIES = 'policies',
    PERMISSIONS = 'permissions',
    SESSIONS = 'sessions',
    EVENTS = 'events',
}
