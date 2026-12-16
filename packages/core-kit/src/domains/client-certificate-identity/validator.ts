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
import { CLIENT_CERTIFICATE_SUBJECT_MAX_LENGTH } from './constants.ts';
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

        // Not trimmed: dropping whitespace other than a space would name
        // another certificate, so canonicalizing the subject decides on it.
        const subject = createValidator(
            z
                .string()
                .min(1)
                .regex(/\S/)
                .max(CLIENT_CERTIFICATE_SUBJECT_MAX_LENGTH),
        );

        this.mount('subject', { group: ValidatorGroup.CREATE, optional: true }, subject);
        this.mount('subject', { group: ValidatorGroup.PROVISIONING }, subject);

        this.mount(
            'certificate',
            { group: ValidatorGroup.CREATE, optional: true },
            createValidator(z.string().min(64).max(65536)),
        );
    }
}
