/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType } from '@authup/access';
import { ValidatorGroup } from '@authup/kit';
import { describe, expect, it } from 'vitest';
import { PolicyProvisioningValidator } from '../../../../../src/core/provisioning/entities/policy/validator.ts';
import type { PolicyProvisioningEntity } from '../../../../../src/core/provisioning/entities/policy/types.ts';

function validate(extraAttributes: Record<string, any>) {
    return new PolicyProvisioningValidator().run({
        attributes: { name: 'provisioned-attributes', type: BuiltInPolicyType.ATTRIBUTES },
        extraAttributes,
    } as PolicyProvisioningEntity, { group: ValidatorGroup.PROVISIONING });
}

describe('core/provisioning/entities/policy', () => {
    it('should accept an attributes policy reading fields of its resource', async () => {
        await expect(validate({ resource: 'user', query: { name: 'admin' } })).resolves.toBeDefined();
    });

    it('should refuse an attributes policy reading a key its resource does not have', async () => {
        await expect(validate({ resource: 'user', query: { nmae: 'admin' } })).rejects.toMatchObject({ issues: [expect.objectContaining({ path: ['extraAttributes', 'query'], message: expect.stringContaining('nmae') })] });
    });
});
