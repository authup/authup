/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import type { DatePolicyValue } from '../../../src/index.ts';
import {
    BuiltInPolicyType,
    DatePolicyEvaluator,
    DatePolicyValidator,
    PolicyData,
    definePolicyEvaluationContext,
} from '../../../src/index.ts';

describe('src/policy/date', () => {
    it('should restrict', async () => {
        const policy : DatePolicyValue = {
            start: '2024-04-01',
            end: '2024-05-01',
        };

        const evaluator = new DatePolicyEvaluator();
        const dateTime = new Date('2024-04-15');
        let outcome = await evaluator.evaluate(
            policy,
            definePolicyEvaluationContext({ data: new PolicyData({ [BuiltInPolicyType.DATE]: dateTime }) }),
        );

        expect(outcome.success).toBeTruthy();

        // march
        dateTime.setMonth(2, 1);
        outcome = await evaluator.evaluate(policy, definePolicyEvaluationContext({ data: new PolicyData({ [BuiltInPolicyType.DATE]: dateTime }) }));
        expect(outcome.success).toBeFalsy();

        // june
        dateTime.setMonth(5, 1);
        outcome = await evaluator.evaluate(policy, definePolicyEvaluationContext({ data: new PolicyData({ [BuiltInPolicyType.DATE]: dateTime }) }));
        expect(outcome.success).toBeFalsy();
    });

    it('should parse options', async () => {
        const validator = new DatePolicyValidator();
        const output = await validator.run({
            start: '2024-01-01',
            end: '2024-05-01',
        } satisfies DatePolicyValue);

        expect(output.start).toEqual('2024-01-01');
        expect(output.end).toEqual('2024-05-01');
    });

    it('should parse options with unknown', async () => {
        const validator = new DatePolicyValidator();
        const input : DatePolicyValue & { foo?: string } = {
            start: '2024-01-01',
            end: '2024-05-01',
            foo: 'bar',
        };
        const output = await validator.run(input) as Partial<DatePolicyValue> & { foo?: string };

        expect(output.start).toEqual('2024-01-01');
        expect(output.end).toEqual('2024-05-01');
        expect(output.foo).toBeUndefined();
    });
    it('applies a bound at the epoch', async () => {
        const evaluator = new DatePolicyEvaluator();
        const data = () => definePolicyEvaluationContext({ data: new PolicyData({ [BuiltInPolicyType.DATE]: new Date('2024-04-15') }) });

        expect((await evaluator.evaluate({ end: 0 }, data())).success).toBe(false);
        expect((await evaluator.evaluate({ end: new Date(0) }, data())).success).toBe(false);
        expect((await evaluator.evaluate({ start: 0 }, data())).success).toBe(true);
        expect((await evaluator.evaluate({ start: new Date(0) }, data())).success).toBe(true);
    });
});
