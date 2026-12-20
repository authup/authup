/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import type { TimePolicyValue } from '../../../src/index.ts';
import {
    BuiltInPolicyType,
    PolicyData,
    TimePolicyEvaluator,
    TimePolicyValidator,
    definePolicyEvaluationContext,
} from '../../../src/index.ts';

describe('src/policy/time', () => {
    it('should restrict', async () => {
        const config: TimePolicyValue = {
            start: '08:00:00',
            end: '16:00:00',
        };

        const evaluator = new TimePolicyEvaluator();
        const time = new Date();

        time.setHours(12, 0);

        let outcome = await evaluator.evaluate(
            config,
            definePolicyEvaluationContext({ data: new PolicyData({ [BuiltInPolicyType.TIME]: time }) }),
        );

        expect(outcome.success)
            .toBeTruthy();

        time.setHours(6, 0);
        outcome = await evaluator.evaluate(
            config,
            definePolicyEvaluationContext({ data: new PolicyData({ [BuiltInPolicyType.TIME]: time }) }),
        );
        expect(outcome.success)
            .toBeFalsy();
    });

    it.each(['weekly', 'monthly', 'yearly'] as const)('should enforce Sunday for %s intervals', async (interval) => {
        const evaluator = new TimePolicyEvaluator();

        for (let day = 0; day < 7; day++) {
            const time = new Date(2024, 3, 21 + day, 12);

            for (const invert of [false, true]) {
                const outcome = await evaluator.evaluate(
                    {
                        interval,
                        dayOfWeek: 0,
                        invert,
                    },
                    definePolicyEvaluationContext({ data: new PolicyData({ [BuiltInPolicyType.TIME]: time }) }),
                );

                expect(outcome.success).toBe(invert ? day !== 0 : day === 0);
            }
        }
    });

    it.each(['{"interval":"weekly","dayOfWeek":null}', '{"interval":"weekly"}'])(
        'should leave weekday unrestricted for %s',
        async (input) => {
            const evaluator = new TimePolicyEvaluator();

            for (const invert of [false, true]) {
                const policy = await new TimePolicyValidator().run({ ...JSON.parse(input), invert });
                const outcome = await evaluator.evaluate(
                    policy,
                    definePolicyEvaluationContext({ data: new PolicyData({ [BuiltInPolicyType.TIME]: new Date(2024, 3, 22, 12) }) }),
                );

                expect(outcome.success).toBe(!invert);
            }
        },
    );

    it('should parse options', async () => {
        const validator = new TimePolicyValidator();
        const output = await validator.run({
            start: '08:00:00',
            end: '16:00:00',
            interval: 'daily',
            dayOfWeek: 0,
            dayOfMonth: 1,
            dayOfYear: 1,
        } satisfies TimePolicyValue);

        expect(output.start)
            .toEqual('08:00:00');
        expect(output.end)
            .toEqual('16:00:00');
        expect(output.interval)
            .toEqual('daily');
        expect(output.dayOfWeek)
            .toEqual(0);
        expect(output.dayOfMonth)
            .toEqual(1);
        expect(output.dayOfYear)
            .toEqual(1);
    });

    it('should parse options with unknown', async () => {
        const validator = new TimePolicyValidator();
        const input: TimePolicyValue & { foo?: string } = {
            start: '08:00:00',
            foo: 'bar',
        };
        const output = await validator.run(input) as Partial<TimePolicyValue> & { foo?: string };

        expect(output.start)
            .toEqual('08:00:00');
        expect(output.foo)
            .toBeUndefined();
    });
    it('applies a bound at the epoch', async () => {
        // 23:59 local is after the epoch's local time of day in every zone
        const evaluator = new TimePolicyEvaluator();
        const data = () => {
            const time = new Date();

            time.setHours(23, 59, 0, 0);

            return definePolicyEvaluationContext({ data: new PolicyData({ [BuiltInPolicyType.TIME]: time }) });
        };

        expect((await evaluator.evaluate({ end: 0 }, data())).success).toBe(false);
        expect((await evaluator.evaluate({ end: new Date(0) }, data())).success).toBe(false);
        expect((await evaluator.evaluate({ start: 0 }, data())).success).toBe(true);
        expect((await evaluator.evaluate({ start: new Date(0) }, data())).success).toBe(true);
    });
});
