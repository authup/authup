/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * Validation issue codes of a policy's options. They share the `validup`
 * translation namespace with validup's own vocabulary, so none may take a
 * vocabulary code's name.
 */
export enum PolicyIssueCode {
    OPTION_UNSELECTED = 'policy_option_unselected',
}

/**
 * The names of the policies authup provisions.
 */
export const SystemPolicyName = {
    DEFAULT: 'system.default',
    IDENTITY: 'system.identity',
    PERMISSION_BINDING: 'system.permission_binding',
    REALM_MATCH: 'system.realm_match',
    CLIENT_OWNED: 'system.client_owned',
    CLIENT_NAMES_SELF_MANAGE: 'system.client_names_self_manage',
    USER_NAMES_SELF_MANAGE: 'system.user_names_self_manage',
} as const;
