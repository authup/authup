/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isTrustAnchorNameValid } from '@authup/core-kit';
import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { z } from 'zod';
import type { ClientCertificateIdentityProvisioningEntity } from './types.ts';
import { resolveProvisioningCertificateSubject } from './utils.ts';

export class ClientCertificateIdentityProvisioningAttributesValidator
    extends Container<ClientCertificateIdentityProvisioningEntity['attributes']> {
    protected initialize() {
        super.initialize();

        this.mount('trustAnchor', createValidator(
            z
                .string()
                .trim()
                .toLowerCase()
                .refine((value) => isTrustAnchorNameValid(value), 'The trust anchor name is not valid.'),
        ));

        // Canonical from here on, so that two files spelling one subject
        // differently declare one identity.
        this.mount('subject', createValidator(
            z
                .string()
                .transform((value, ctx) => {
                    try {
                        return resolveProvisioningCertificateSubject(value);
                    } catch (e) {
                        ctx.issues.push({
                            input: value,
                            code: 'custom',
                            message: Error.isError(e) ? e.message : 'The certificate subject is not valid.',
                        });

                        return z.NEVER;
                    }
                }),
        ));
    }
}
