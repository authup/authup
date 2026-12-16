/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    AAttributeNamesPolicyForm,
    AClient,
    AClientCertificateIdentities,
    AClientCertificateIdentityForm,
    AClientForm,
    AClientMatchPolicyForm,
    AClientScope,
    AClientScopes,
    AClientTokenExchangeCapabilities,
    AClientTokenExchangeCapabilityForm,
    AClients,
    ACompositePolicyForm,
    ADatePolicyForm,
    AIdentityPolicyForm,
    AIdentityProvider,
    AIdentityProviderForm,
    AIdentityProviderIcon,
    AIdentityProviderLdapForm,
    AIdentityProviderOAuth2Form,
    AIdentityProviderPreset,
    AIdentityProviderProtocol,
    AIdentityProviderRoleAssignment,
    AIdentityProviderRoleAssignments,
    AIdentityProviders,
    APermission,
    APermissions,
    APolicies,
    APolicy,
    APolicyForm,
    APolicyTypePicker,
    ARealm,
    ARealmForm,
    ARealmMatchPolicyForm,
    ARealms,
    ARole,
    ARoleForm,
    ARoles,
    AScope,
    AScopeForm,
    AScopes,
    ATimePolicyForm,
    AUser,
    AUserForm,
    AUserPasswordForm,
    AUsers,
} from './components/index.ts';

export type Options = {
    /** Register the entity components globally: all (`true`) or the named ones. */
    components?: boolean | string[],
};

declare module 'vue' {
    export interface GlobalComponents {
        AClient: typeof AClient;
        AClients: typeof AClients;
        AClientForm: typeof AClientForm;

        AClientScope: typeof AClientScope;
        AClientScopes: typeof AClientScopes;

        AClientCertificateIdentities: typeof AClientCertificateIdentities;
        AClientCertificateIdentityForm: typeof AClientCertificateIdentityForm;

        AClientTokenExchangeCapabilities: typeof AClientTokenExchangeCapabilities;
        AClientTokenExchangeCapabilityForm: typeof AClientTokenExchangeCapabilityForm;

        AIdentityProvider: typeof AIdentityProvider;
        AIdentityProviders: typeof AIdentityProviders;
        AIdentityProviderForm: typeof AIdentityProviderForm;
        AIdentityProviderIcon: typeof AIdentityProviderIcon;
        AIdentityProviderLdapForm: typeof AIdentityProviderLdapForm;
        AIdentityProviderOAuth2Form: typeof AIdentityProviderOAuth2Form;
        AIdentityProviderPreset: typeof AIdentityProviderPreset;
        AIdentityProviderProtocol: typeof AIdentityProviderProtocol;

        AIdentityProviderRoleAssignment: typeof AIdentityProviderRoleAssignment;
        AIdentityProviderRoleAssignments: typeof AIdentityProviderRoleAssignments;

        APermission: typeof APermission;
        APermissions: typeof APermissions;

        APolicy: typeof APolicy;
        APolicies: typeof APolicies;
        APolicyTypePicker: typeof APolicyTypePicker;
        APolicyForm: typeof APolicyForm;
        AAttributeNamesPolicyForm: typeof AAttributeNamesPolicyForm;
        ACompositePolicyForm: typeof ACompositePolicyForm;
        ADatePolicyForm: typeof ADatePolicyForm;
        AIdentityPolicyForm: typeof AIdentityPolicyForm;
        AClientMatchPolicyForm: typeof AClientMatchPolicyForm;
        ARealmMatchPolicyForm: typeof ARealmMatchPolicyForm;
        ATimePolicyForm: typeof ATimePolicyForm;

        ARealm: typeof ARealm;
        ARealms: typeof ARealms;
        ARealmForm: typeof ARealmForm;

        ARole: typeof ARole;
        ARoles: typeof ARoles;
        ARoleForm: typeof ARoleForm;

        AScope: typeof AScope;
        AScopes: typeof AScopes;
        AScopeForm: typeof AScopeForm;

        AUser: typeof AUser;
        AUsers: typeof AUsers;
        AUserForm: typeof AUserForm;
        AUserPasswordForm: typeof AUserPasswordForm;

    }
}
