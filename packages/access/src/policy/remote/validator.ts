/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineIssueItem } from '@ebec/core';
import { ValidatorGroup } from '@authup/kit';
import { createValidator } from '@validup/zod';
import type { ContainerRunOptions } from 'validup';
import { Container, ValidupError } from 'validup';
import { z } from 'zod';
import { isRemotePolicyOriginAllowed } from './origin.ts';

export type RemotePolicyValidatorOptions = {
    /**
     * The origins `url` and `tokenUrl` may point at. Empty or absent: any.
     */
    origins?: string[],
};

/**
 * The groups a secret is accepted in: a write. A run without a group (the
 * catalog projection) strips it.
 */
const SECRET_GROUPS = [
    ValidatorGroup.CREATE,
    ValidatorGroup.UPDATE,
    ValidatorGroup.PROVISIONING,
];

/**
 * The options of a `remote` policy.
 */
export class RemotePolicyValidator extends Container<Record<string, any>> {
    constructor(options: RemotePolicyValidatorOptions = {}) {
        super();

        const origins = options.origins ?? [];
        const url = z.url({ protocol: /^https?$/ })
            .max(2048)
            .refine((value) => isRemotePolicyOriginAllowed(value, origins), 'The origin of the url is not allowed.');

        this.mount('url', createValidator(url.describe('The access evaluation endpoint of the policy decision point.')));
        this.mount('timeout', { optional: true }, createValidator(
            z.number().int().min(1).max(60_000)
                .describe('Milliseconds to wait for a decision (default 2000).'),
        ));
        this.mount('cacheTtl', { optional: true }, createValidator(
            z.number().int().min(0).max(86_400_000)
                .describe('Milliseconds a decision is reused for an identical request (default 0).'),
        ));
        this.mount('token', { optional: true, group: SECRET_GROUPS }, createValidator(
            z.string().min(1).max(4096)
                .describe('A bearer token sent with each request. Write-only.'),
        ));
        this.mount('tokenUrl', { optional: true }, createValidator(
            url.describe('The token endpoint a client credentials grant mints the bearer token at.'),
        ));
        this.mount('clientId', { optional: true }, createValidator(
            z.string().min(1).max(256)
                .describe('The client the token is minted for.'),
        ));
        this.mount('clientSecret', { optional: true, group: SECRET_GROUPS }, createValidator(
            z.string().min(1).max(4096)
                .describe('The secret of the client. Write-only.'),
        ));
        this.mount('scope', { optional: true }, createValidator(
            z.string().min(1).max(512)
                .describe('The scope the token is minted with.'),
        ));
        this.mount('resource', { optional: true }, createValidator(
            z.string().trim().min(1).max(64)
                .describe('The resource type the decision point is told about; the record is then required.'),
        ));
        this.mount('properties', { optional: true }, createValidator(
            z.array(z.string().min(1).max(128)).max(64)
                .describe('Fields of the record sent as resource properties.'),
        ));
        this.mount('requires', { optional: true }, createValidator(
            z.array(z.string().min(1).max(64)).max(32)
                .describe('Further data keys that must be present; they travel as context.'),
        ));
    }

    override async run(
        input: Record<string, any> = {},
        options: ContainerRunOptions<Record<string, any>> = {},
    ) : Promise<Record<string, any>> {
        const output = await super.run(input, options);

        if (output.token && output.tokenUrl) {
            throw new ValidupError([defineIssueItem({
                code: 'remote_policy_auth_ambiguous',
                message: 'A policy authenticates with a token or a token url, not both.',
                path: ['tokenUrl'],
            })]);
        }

        if (output.tokenUrl && !output.clientId) {
            throw new ValidupError([defineIssueItem({
                code: 'remote_policy_client_missing',
                message: 'A token url needs a client id.',
                path: ['clientId'],
            })]);
        }

        return output;
    }
}
