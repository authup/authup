/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */
import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { z } from 'zod';
import { IdentityProviderIssueCode } from '../constants.ts';
import { IdentityProviderEnrollmentAttributesValidator } from '../enrollment/index.ts';
import { getIdentityProviderProtocolForPreset } from '../preset/index.ts';
import type { OAuth2IdentityProvider } from './types.ts';

export class IdentityProviderOAuth2AttributesValidator extends Container<OAuth2IdentityProvider> {
    protected override initialize() {
        super.initialize();

        this.mount(
            'preset',
            createValidator(z
                .string()
                .optional()
                .nullable()
                .check((ctx) => {
                    let protocol : string | null | undefined;

                    if (typeof ctx.value === 'string') {
                        protocol = getIdentityProviderProtocolForPreset(ctx.value);
                    }

                    if (typeof protocol === 'string') {
                        ctx.issues.push({
                            input: ctx.value,
                            code: 'custom',
                            message: 'The preset should not be defined.',
                            params: { code: IdentityProviderIssueCode.PRESET_FORBIDDEN },
                        });
                    }
                })),
        );

        this.mount(
            'clientId',
            createValidator(z.string().min(3).max(128)),
        );

        this.mount(
            'clientSecret',
            { optional: true },
            createValidator(z.string().min(3).max(128).optional()
                .nullable()),
        );

        this.mount(
            'tokenUrl',
            createValidator(z.url()),
        );

        this.mount(
            'tokenRevokeUrl',
            { optional: true },
            createValidator(z.url().optional().nullable()),
        );

        this.mount(
            'authorizeUrl',
            createValidator(z.url()),
        );

        this.mount(
            'userInfoUrl',
            { optional: true },
            createValidator(z.url().optional().nullable()),
        );

        this.mount(
            'scope',
            { optional: true },
            createValidator(z.string().min(3).max(2000).optional()
                .nullable()),
        );

        // Upstream assurance allow-lists (opt-in, both null = trust the
        // provider unconditionally). A single `acr` value may be as short as
        // `"1"`, so unlike `scope` these have no lower bound beyond non-empty
        // - but the value has to carry a token, since a list of separators
        // parses to nothing and would silently disable the check.
        this.mount(
            'requiredAmr',
            { optional: true },
            createValidator(z.string().min(1).max(2000).regex(/[^\s,]/)
                .optional()
                .nullable()),
        );

        this.mount(
            'requiredAcr',
            { optional: true },
            createValidator(z.string().min(1).max(2000).regex(/[^\s,]/)
                .optional()
                .nullable()),
        );

        this.mount(new IdentityProviderEnrollmentAttributesValidator());
    }
}
