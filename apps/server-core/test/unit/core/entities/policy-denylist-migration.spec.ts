/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */
import { SystemPolicyName } from '@authup/core-kit';
import type { AttributeNamesPolicy } from '@authup/access';
import {
    AttributeNamesPolicyEvaluator,
    PolicyData,
    definePolicyEvaluationContext,
} from '@authup/access';
import { describe, expect, it } from 'vitest';
import { DefaultProvisioningSource } from '../../../../src/index.ts';

const evaluator = new AttributeNamesPolicyEvaluator();

async function evaluateDenylist(names: string[], attributes: Record<string, any>) {
    const policy : AttributeNamesPolicy = { invert: true, names };

    return evaluator.evaluate(policy, definePolicyEvaluationContext({ data: new PolicyData({ attributes }) }));
}

function loadProvisionedUserDenylistNames(): string[] {
    const entity = new DefaultProvisioningSource()
        .buildPolicies()
        .find((item) => item.attributes.name === SystemPolicyName.USER_NAMES_SELF_MANAGE);

    expect(entity).toBeDefined();
    expect(entity!.attributes.invert).toBe(true);

    const { names } = (entity!.extraAttributes!);

    expect(Array.isArray(names)).toBe(true);

    return names;
}

// A name the denylist does not match is permitted, so it must hold the property names.
describe('the provisioned user self-manage denylist', () => {
    it('denies an admin-only field', async () => {
        const names = loadProvisionedUserDenylistNames();

        const outcome = await evaluateDenylist(names, { nameLocked: true });

        expect(outcome.success).toBeFalsy();
    });

    it('permits benign self-edit fields', async () => {
        const names = loadProvisionedUserDenylistNames();

        const outcome = await evaluateDenylist(names, {
            displayName: 'New Display Name',
            email: 'user@example.com',
        });

        expect(outcome.success).toBeTruthy();
    });

    it('provisions the user denylist with camelCase entries only', () => {
        const names = loadProvisionedUserDenylistNames();

        expect(names).toContain('nameLocked');
        expect(names).toContain('statusMessage');
        expect(names).toContain('realmId');

        for (const name of names) {
            expect(name, name).not.toMatch(/_/);
        }
    });
});
