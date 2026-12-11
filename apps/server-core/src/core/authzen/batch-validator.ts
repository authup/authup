/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AuthZENEvaluationsRequest } from '@authup/access';
import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { z } from 'zod';
import { AUTHZEN_EVALUATIONS_MAX } from './validator.ts';

/**
 * The batch form before its defaults are merged: every member optional, each
 * evaluation checked once merged.
 */
export class AuthZENEvaluationsValidator extends Container<AuthZENEvaluationsRequest> {
    override initialize() {
        super.initialize();

        this.mount('subject', { optional: true }, createValidator(z.record(z.string(), z.unknown())));
        this.mount('action', { optional: true }, createValidator(z.record(z.string(), z.unknown())));
        this.mount('resource', { optional: true }, createValidator(z.record(z.string(), z.unknown())));
        this.mount('context', { optional: true }, createValidator(z.record(z.string(), z.unknown())));
        this.mount('options', { optional: true }, createValidator(z.object({ evaluations_semantic: z.enum(['execute_all', 'deny_on_first_deny', 'permit_on_first_permit']).optional() }).loose()));
        this.mount('evaluations', { optional: true }, createValidator(
            z.array(z.record(z.string(), z.unknown())).max(AUTHZEN_EVALUATIONS_MAX),
        ));
    }
}
