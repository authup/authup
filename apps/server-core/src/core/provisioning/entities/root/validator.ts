/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { Container } from 'validup';
import { ProvisioningStrategyValidator } from '../../strategy/index.ts';
import { PermissionProvisioningValidator } from '../permission/index.ts';
import { PolicyProvisioningValidator } from '../policy/index.ts';
import { RealmProvisioningValidator } from '../realm/index.ts';
import { GlobalRoleProvisioningValidator } from '../role/index.ts';
import { ScopeProvisioningValidator } from '../scope/index.ts';
import { createProvisioningEntitiesValidator } from '../utils.ts';

import type { RootProvisioningEntity } from './types.ts';

export class RootProvisioningValidator extends Container<RootProvisioningEntity> {
    protected initialize() {
        super.initialize();

        const strategyValidator = new ProvisioningStrategyValidator();

        this.mount('strategy', { optional: true }, strategyValidator);

        const policyValidator = new PolicyProvisioningValidator();

        this.mount('policies', { optional: true }, createProvisioningEntitiesValidator(policyValidator));

        const realmValidator = new RealmProvisioningValidator();

        this.mount('realms', { optional: true }, createProvisioningEntitiesValidator(realmValidator));

        const roleValidator = new GlobalRoleProvisioningValidator();

        this.mount('roles', { optional: true }, createProvisioningEntitiesValidator(roleValidator));

        const scopeValidator = new ScopeProvisioningValidator();

        this.mount('scopes', { optional: true }, createProvisioningEntitiesValidator(scopeValidator));

        const permissionValidator = new PermissionProvisioningValidator();

        this.mount('permissions', { optional: true }, createProvisioningEntitiesValidator(permissionValidator));
    }
}
