/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { z } from 'zod';

/**
 * The options of a `remote` policy. It names an endpoint by key, so only
 * the given keys can be written.
 */
export class RemotePolicyValidator extends Container<Record<string, any>> {
    constructor(endpoints: string[]) {
        super();

        const endpoint = endpoints.length > 0 ?
            z.enum(endpoints as [string, ...string[]]) :
            z.never();

        this.mount('endpoint', createValidator(endpoint.describe('The configured policy decision point to ask.')));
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
}
