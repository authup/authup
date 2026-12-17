/*
 * Copyright (c) 2026-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { Container } from 'validup';
import { ClientProvisioningValidator } from '../client/index.ts';
import { PathProvisioningValidator } from '../path/index.ts';
import { PermissionProvisioningValidator } from '../permission/index.ts';
import { PolicyProvisioningValidator } from '../policy/index.ts';
import { RoleProvisioningValidator } from '../role/index.ts';
import { ScopeProvisioningValidator } from '../scope/index.ts';
import { TrustAnchorProvisioningValidator } from '../trust-anchor/index.ts';
import { UserProvisioningValidator } from '../user/index.ts';
import { createProvisioningEntitiesValidator } from '../utils.ts';
import type { RealmProvisioningRelations } from './types.ts';

export class RealmProvisioningRelationsValidator extends Container<RealmProvisioningRelations> {
    protected initialize() {
        super.initialize();

        const clientValidator = new ClientProvisioningValidator();
        const policyValidator = new PolicyProvisioningValidator();
        const roleValidator = new RoleProvisioningValidator();
        const permissionValidator = new PermissionProvisioningValidator();
        const scopeValidator = new ScopeProvisioningValidator();
        const pathValidator = new PathProvisioningValidator();
        const trustAnchorValidator = new TrustAnchorProvisioningValidator();
        const userValidator = new UserProvisioningValidator();

        this.mount('clients', { optional: true }, createProvisioningEntitiesValidator(clientValidator));

        this.mount('roles', { optional: true }, createProvisioningEntitiesValidator(roleValidator));

        this.mount('policies', { optional: true }, createProvisioningEntitiesValidator(policyValidator));

        this.mount('permissions', { optional: true }, createProvisioningEntitiesValidator(permissionValidator));

        this.mount('scopes', { optional: true }, createProvisioningEntitiesValidator(scopeValidator));

        this.mount('paths', { optional: true }, createProvisioningEntitiesValidator(pathValidator));

        this.mount('trustAnchors', { optional: true }, createProvisioningEntitiesValidator(trustAnchorValidator));

        this.mount('users', { optional: true }, createProvisioningEntitiesValidator(userValidator));
    }
}
