/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { z } from 'zod';
import { IdentityProviderIssueCode, IdentityProviderProtocol } from '../constants.ts';
import { IdentityProviderEnrollmentAttributesValidator } from '../enrollment/index.ts';
import { ldapTlsOptionsSchema } from './tls.ts';
import type { LdapIdentityProvider } from './types.ts';

export class IdentityProviderLDAPAttributesValidator extends Container<LdapIdentityProvider> {
    protected override initialize() {
        super.initialize();

        this.mount(
            'protocol',
            createValidator(z.string().check((ctx) => {
                if (ctx.value !== IdentityProviderProtocol.LDAP) {
                    ctx.issues.push({
                        input: ctx.value,
                        code: 'custom',
                        message: 'The protocol should be LDAP.',
                        params: {
                            code: IdentityProviderIssueCode.PROTOCOL_MISMATCH,
                            data: { protocol: IdentityProviderProtocol.LDAP },
                        },
                    });
                }
            })),
        );

        this.mount('url', createValidator(z.url()));

        this.mount('timeout', { optional: true }, createValidator(z.number().min(0).optional().nullable()));

        this.mount('startTls', { optional: true }, createValidator(z.boolean().optional().nullable()));

        this.mount('tls', { optional: true }, createValidator(ldapTlsOptionsSchema.optional().nullable()));

        this.mount(
            'baseDn',
            { optional: true },
            createValidator(z.string().min(3).max(2000).optional()
                .nullable()),
        );
        this.mount('user', createValidator(z.string().min(3)));

        this.mount('password', createValidator(z.string().min(3)));

        this.mount('userBaseDn', { optional: true }, createValidator(z.string().optional().nullable()));

        this.mount('userFilter', { optional: true }, createValidator(z.string().optional().nullable()));

        this.mount('userNameAttribute', { optional: true }, createValidator(z.string().optional().nullable()));

        this.mount('userMailAttribute', { optional: true }, createValidator(z.string().optional().nullable()));

        this.mount('userDisplayNameAttribute', { optional: true }, createValidator(z.string().optional().nullable()));

        this.mount('groupBaseDn', { optional: true }, createValidator(z.string().optional().nullable()));

        this.mount('groupFilter', { optional: true }, createValidator(z.string().optional().nullable()));

        this.mount('groupNameAttribute', { optional: true }, createValidator(z.string().optional().nullable()));

        this.mount('groupClass', { optional: true }, createValidator(z.string().optional().nullable()));

        this.mount('groupMemberAttribute', { optional: true }, createValidator(z.string().optional().nullable()));

        this.mount('groupMemberUserAttribute', { optional: true }, createValidator(z.string().optional().nullable()));

        this.mount(new IdentityProviderEnrollmentAttributesValidator());
    }
}
