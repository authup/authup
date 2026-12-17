/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ClientCertificateIdentityType, isTrustAnchorNameValid } from '@authup/core-kit';
import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { z } from 'zod';
import type { ClientCertificateIdentityProvisioningEntity } from './types.ts';
import { resolveProvisioningCertificateValue } from './utils.ts';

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

        const typeSchema = z.enum(ClientCertificateIdentityType);

        this.mount('type', createValidator(typeSchema));

        // Canonical from here on, so that two files spelling one value
        // differently declare one identity. A type that is not valid is
        // reported at its own field only.
        this.mount('value', createValidator((ctx) => {
            const type = typeSchema.safeParse(ctx.data.type);

            return z
                .string()
                .transform((value, refinement) => {
                    if (!type.success) {
                        return value;
                    }

                    try {
                        return resolveProvisioningCertificateValue(type.data, value);
                    } catch (e) {
                        refinement.issues.push({
                            input: value,
                            code: 'custom',
                            message: Error.isError(e) ? e.message : 'The value is not valid.',
                        });

                        return z.NEVER;
                    }
                });
        }, { sideEffect: true }));
    }
}
