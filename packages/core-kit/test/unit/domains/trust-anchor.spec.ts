/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ValidatorGroup } from '@authup/kit';
import { describe, expect, it } from 'vitest';
import { TrustAnchorValidator } from '../../../src/index.ts';

describe('TrustAnchorValidator', () => {
    const validator = new TrustAnchorValidator();

    it('should identify a provisioned anchor by its name alone', async () => {
        await expect(validator.run({ name: ' Partner-CA ' }, { group: ValidatorGroup.PROVISIONING }))
            .resolves.toEqual({ name: 'partner-ca' });
        await expect(validator.run({}, { group: ValidatorGroup.PROVISIONING })).rejects.toThrow();
    });

    it('should check a provisioned certificate like the one of a request', async () => {
        const certificate = 'a'.repeat(64);

        await expect(validator.run({ name: 'partner-ca', certificate }, { group: ValidatorGroup.PROVISIONING }))
            .resolves.toEqual({ name: 'partner-ca', certificate });
        await expect(validator.run({ name: 'partner-ca', certificate: 'a' }, { group: ValidatorGroup.PROVISIONING }))
            .rejects.toThrow();
    });

    it('should require the certificate on create', async () => {
        await expect(validator.run({ name: 'partner-ca' }, { group: ValidatorGroup.CREATE })).rejects.toThrow();
    });
});
