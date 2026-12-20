/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { z } from 'zod';
import { ClientCertificateIdentityProvisioningValidator } from '../client-certificate-identity/index.ts';
import { ClientTokenExchangeCapabilityProvisioningValidator } from '../client-token-exchange-capability/index.ts';
import { mountPathRelations } from '../path/utils.ts';
import { PermissionProvisioningValidator } from '../permission/index.ts';
import { PolicyProvisioningValidator } from '../policy/index.ts';
import { RoleProvisioningValidator } from '../role/index.ts';
import { createProvisioningEntitiesValidator } from '../utils.ts';
import type { ClientProvisioningRelations } from './types.ts';

export class ClientProvisioningRelationsValidator extends Container<ClientProvisioningRelations> {
    protected initialize() {
        super.initialize();

        const permissionValidator = new PermissionProvisioningValidator();
        const policyValidator = new PolicyProvisioningValidator();
        const roleValidator = new RoleProvisioningValidator();
        const certificateIdentityValidator = new ClientCertificateIdentityProvisioningValidator();
        const tokenExchangeCapabilityValidator = new ClientTokenExchangeCapabilityProvisioningValidator();

        mountPathRelations(this);

        this.mount('policies', { optional: true }, createProvisioningEntitiesValidator(policyValidator));

        this.mount('permissions', { optional: true }, createProvisioningEntitiesValidator(permissionValidator));

        this.mount('realmPermissions', { optional: true }, createValidator(
            z.array(z.string()),
        ));

        this.mount('globalPermissions', { optional: true }, createValidator(
            z.array(z.string()),
        ));

        this.mount('clientPermissions', { optional: true }, createValidator(
            z.record(z.string(), z.array(z.string())),
        ));

        this.mount('roles', { optional: true }, createProvisioningEntitiesValidator(roleValidator));

        this.mount('realmRoles', { optional: true }, createValidator(
            z.array(z.string()),
        ));

        this.mount('globalRoles', { optional: true }, createValidator(
            z.array(z.string()),
        ));

        this.mount('clientRoles', { optional: true }, createValidator(
            z.record(z.string(), z.array(z.string())),
        ));

        this.mount('realmScopes', { optional: true }, createValidator(
            z.array(z.string()),
        ));

        this.mount('globalScopes', { optional: true }, createValidator(
            z.array(z.string().refine(
                (name) => name.trim().toLowerCase() !== 'identity',
                'The built-in scope was renamed, use profile.',
            )),
        ));

        this.mount('tokenExchangeCapabilities', { optional: true }, createProvisioningEntitiesValidator(tokenExchangeCapabilityValidator));

        this.mount('certificateIdentities', { optional: true }, createProvisioningEntitiesValidator(certificateIdentityValidator));
    }
}
