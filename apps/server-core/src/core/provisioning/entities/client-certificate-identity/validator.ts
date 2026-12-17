/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { Container } from 'validup';
import { ProvisioningStrategyValidator } from '../../strategy/index.ts';
import { ClientCertificateIdentityProvisioningAttributesValidator } from './attributes-validator.ts';
import type { ClientCertificateIdentityProvisioningEntity } from './types.ts';

export class ClientCertificateIdentityProvisioningValidator extends Container<ClientCertificateIdentityProvisioningEntity> {
    protected initialize() {
        super.initialize();

        this.mount('strategy', { optional: true }, new ProvisioningStrategyValidator());

        this.mount('attributes', new ClientCertificateIdentityProvisioningAttributesValidator());
    }
}
