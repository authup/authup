/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { z } from 'zod';
import { ValidatorGroup } from '@authup/kit';
import { CLIENT_CERTIFICATE_IDENTITY_VALUE_MAX_LENGTH, ClientCertificateIdentityType } from './constants.ts';
import type { ClientCertificateIdentity } from './entity.ts';

export class ClientCertificateIdentityValidator extends Container<ClientCertificateIdentity & { certificate?: string }> {
    protected override initialize() {
        super.initialize();

        // `realmId` is deliberately not mounted: it derives from the client.
        // Nothing is mounted for an update: an identity is replaced, not edited.
        this.mount(
            'clientId',
            { group: ValidatorGroup.CREATE },
            createValidator(z.uuid()),
        );

        this.mount(
            'trustAnchorId',
            { group: ValidatorGroup.CREATE },
            createValidator(z.uuid()),
        );

        const type = createValidator(z.enum(ClientCertificateIdentityType));

        this.mount('type', { group: [ValidatorGroup.CREATE, ValidatorGroup.PROVISIONING] }, type);

        // Not trimmed: dropping whitespace other than a space would name
        // another certificate, so canonicalizing the value decides on it.
        const value = createValidator(
            z
                .string()
                .min(1)
                .regex(/\S/)
                .max(CLIENT_CERTIFICATE_IDENTITY_VALUE_MAX_LENGTH),
        );

        this.mount('value', { group: ValidatorGroup.CREATE, optional: true }, value);
        this.mount('value', { group: ValidatorGroup.PROVISIONING }, value);

        this.mount(
            'certificate',
            { group: ValidatorGroup.CREATE, optional: true },
            createValidator(z.string().min(64).max(65536)),
        );
    }
}
