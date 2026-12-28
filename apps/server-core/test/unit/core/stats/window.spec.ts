/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ICondition } from '@rapiq/core';
import {
    Aggregate,
    Aggregates,
    Filters,
    Group,
    Groups,
    Query,
    and,
    eq,
    gte,
    lt,
    not,
    or,
} from '@rapiq/core';
import { isValidationError } from '@authup/errors';
import { describe, expect, it } from 'vitest';
import {
    isPastRawHorizon,
    readRecordQuery,
    resolveStatsWindow,
    splitWindowConditions,
} from '../../../../src/core/stats/index.ts';

const NOW = new Date('2026-09-23T10:30:00.000Z');
const HOUR_IN_MS = 3_600_000;
const DAY_IN_MS = 86_400_000;

function bucket(field: string, unit: string) {
    return new Group({
        name: 'bucket',
        params: [field, unit],
        lowering: {
            fn: 'bucket',
            field,
            args: [unit],
        },
    });
}

function column(field: string) {
    return new Group({
        name: field,
        lowering: {
            fn: undefined,
            field,
            args: [],
        },
    });
}

function build(filter: ICondition | undefined, groups: Group[]) {
    return new Query({
        filters: new Filters('and', filter ? [filter] : []),
        groups: new Groups(groups),
        aggregates: new Aggregates([new Aggregate({
            name: 'count',
            lowering: {
                fn: 'count',
                field: undefined,
                args: [],
            },
        })]),
    });
}

function resolve(filter: ICondition | undefined, groups: Group[], rawHorizonDays?: number) {
    return resolveStatsWindow(build(filter, groups), {
        dateColumn: 'createdAt',
        now: NOW,
        rawHorizonDays,
    })!;
}

function ago(ms: number): string {
    return new Date(NOW.getTime() - ms).toISOString();
}

function expectRefusal(fn: () => unknown, message: string) {
    try {
        fn();
    } catch (e) {
        expect(isValidationError(e)).toBe(true);
        expect((e as Error).message).toEqual(message);

        return;
    }

    throw new Error('expected a refusal');
}

const RULE_1 = 'The first group must be bucket(createdAt, hour|day|month).';
const RULE_2 = 'The filter must carry a lower bound on createdAt.';

describe('resolveStatsWindow', () => {
    it('requires a group', () => {
        expectRefusal(() => resolve(gte('createdAt', ago(DAY_IN_MS)), []), 'At least one group is required.');
    });

    it('requires a bucket to be the first group and to read the date column', () => {
        const lower = gte('createdAt', ago(DAY_IN_MS));

        expectRefusal(() => resolve(lower, [column('scope'), bucket('createdAt', 'day')]), RULE_1);
        expectRefusal(() => resolve(lower, [bucket('updatedAt', 'day')]), RULE_1);
    });

    it('has no window without a bucket', () => {
        expect(resolve(undefined, [column('scope')])).toBeUndefined();
        expect(resolve(gte('createdAt', ago(DAY_IN_MS)), [column('scope')])).toBeUndefined();
    });

    it('refuses a date range past the raw horizon without a bucket', () => {
        const groups = [column('scope')];
        const message = 'The filter reaches back past 7 days, which is how long the counted rows are kept.';

        expectRefusal(() => resolve(gte('createdAt', ago(8 * DAY_IN_MS)), groups, 7), message);
        expectRefusal(() => resolve(lt('createdAt', ago(8 * DAY_IN_MS)), groups, 7), message);

        const nested = or(gte('createdAt', ago(8 * DAY_IN_MS)), eq('scope', 'entity'));

        expectRefusal(() => resolve(nested, groups, 7), message);
        expectRefusal(() => resolve(not(gte('createdAt', ago(8 * DAY_IN_MS))), groups, 7), message);

        // the horizon day itself is tolerated, as in a day window
        expect(resolve(gte('createdAt', ago(7 * DAY_IN_MS)), groups, 7)).toBeUndefined();
        expect(resolve(lt('createdAt', ago(DAY_IN_MS)), groups, 7)).toBeUndefined();
        expect(resolve(gte('createdAt', ago(8 * DAY_IN_MS)), groups, 0)).toBeUndefined();
    });

    it('requires a top-level lower bound on the date column', () => {
        expectRefusal(() => resolve(undefined, [bucket('createdAt', 'day')]), RULE_2);
        expectRefusal(
            () => resolve(or(gte('createdAt', ago(DAY_IN_MS)), eq('name', 'x')), [bucket('createdAt', 'day')]),
            RULE_2,
        );
    });

    it('finds a lower bound nested in top-level ands', () => {
        const window = resolve(
            and(eq('realmId', 'x'), and(gte('createdAt', '2026-09-20T05:00:00.000Z'))),
            [bucket('createdAt', 'day')],
        );

        expect(window.from).toEqual('2026-09-20T00:00:00.000Z');
    });

    it('snaps the lower bound onto a bucket start, the read instant ending the window', () => {
        const window = resolve(gte('createdAt', '2026-08-24T13:00:00Z'), [bucket('createdAt', 'day'), column('scope')]);

        expect(window).toEqual({
            unit: 'day',
            from: '2026-08-24T00:00:00.000Z',
            to: NOW.toISOString(),
            upperBound: false,
            buckets: 31,
        });
    });

    it('ends the window at an explicit upper bound', () => {
        const window = resolve(
            and(gte('createdAt', '2026-09-01T00:00:00.000Z'), lt('createdAt', '2026-09-08T00:00:00.000Z')),
            [bucket('createdAt', 'day')],
        );

        expect(window.to).toEqual('2026-09-08T00:00:00.000Z');
        expect(window.upperBound).toBe(true);
        expect(window.buckets).toEqual(7);
    });

    it('refuses more than 744 buckets', () => {
        const hour = new Date(NOW);

        hour.setUTCMinutes(0, 0, 0);

        expect(resolve(gte('createdAt', new Date(hour.getTime() - (743 * HOUR_IN_MS)).toISOString()), [bucket('createdAt', 'hour')]).buckets)
            .toEqual(744);

        expectRefusal(
            () => resolve(gte('createdAt', new Date(hour.getTime() - (744 * HOUR_IN_MS)).toISOString()), [bucket('createdAt', 'hour')]),
            'The window spans more than 744 buckets.',
        );
    });

    it('counts month buckets from the first of the month', () => {
        const window = resolve(gte('createdAt', '2024-09-23T00:00:00.000Z'), [bucket('createdAt', 'month')]);

        expect(window.from).toEqual('2024-09-01T00:00:00.000Z');
        expect(window.buckets).toEqual(25);
    });

    it('refuses hour buckets past the raw horizon', () => {
        expectRefusal(
            () => resolve(gte('createdAt', ago(8 * DAY_IN_MS)), [bucket('createdAt', 'hour')], 7),
            'Hour buckets reach back 7 days.',
        );

        expect(resolve(gte('createdAt', ago(6 * DAY_IN_MS)), [bucket('createdAt', 'hour')], 7).unit).toEqual('hour');
        expect(resolve(gte('createdAt', ago(8 * DAY_IN_MS)), [bucket('createdAt', 'hour')], 0).unit).toEqual('hour');
        expect(resolve(gte('createdAt', ago(8 * DAY_IN_MS)), [bucket('createdAt', 'day')], 7).unit).toEqual('day');
    });
});

describe('isPastRawHorizon', () => {
    it('tolerates a day window whose first bucket starts on the horizon day', () => {
        // horizon 30 days back is 2026-08-24T10:30Z; its day starts at 00:00
        const window = resolve(gte('createdAt', '2026-08-24T00:00:00.000Z'), [bucket('createdAt', 'day')]);

        expect(isPastRawHorizon(window, 30, NOW)).toBe(false);
    });

    it('refuses a month window starting before the horizon day', () => {
        // 2026-08-01 is inside the horizon's month, but 23 days of it are pruned
        const window = resolve(gte('createdAt', '2026-08-01T00:00:00.000Z'), [bucket('createdAt', 'month')]);

        expect(isPastRawHorizon(window, 30, NOW)).toBe(true);
    });

    it('accepts a month window when the horizon reaches its first day', () => {
        const window = resolve(gte('createdAt', '2026-08-01T00:00:00.000Z'), [bucket('createdAt', 'month')]);

        expect(isPastRawHorizon(window, 60, NOW)).toBe(false);
        expect(isPastRawHorizon(window, 0, NOW)).toBe(false);
    });
});

describe('splitWindowConditions', () => {
    it('splits the top-level range conditions on the date column off the query', () => {
        const lower = gte('createdAt', ago(DAY_IN_MS));
        const upper = lt('createdAt', NOW.toISOString());
        const { query, window } = splitWindowConditions(
            build(and(lower, and(eq('realmId', 'x'), upper)), [bucket('createdAt', 'day')]),
            'createdAt',
        );

        expect(window).toEqual([lower, upper]);
        expect(query.filters.value).toHaveLength(1);
        expect(query.filters.value[0]).toMatchObject({
            operator: 'eq',
            field: 'realmId',
            value: 'x',
        });
        expect(query.groups.value).toHaveLength(1);
        expect(query.aggregates.value).toHaveLength(1);
    });

    it('keeps a range condition nested in an or in the query', () => {
        const condition = or(gte('createdAt', ago(DAY_IN_MS)), eq('name', 'x'));
        const { query, window } = splitWindowConditions(build(condition, []), 'createdAt');

        expect(window).toEqual([]);
        expect(query.filters.value).toEqual([condition]);
    });
});

describe('readRecordQuery', () => {
    it('drops groups and aggregates, keeping the filters', () => {
        const condition = and(gte('createdAt', ago(DAY_IN_MS)), eq('realmId', 'x'));
        const grouped = build(condition, [bucket('createdAt', 'day')]);
        const record = readRecordQuery(grouped);

        expect(record.filters).toEqual(grouped.filters);
        expect(record.groups.value).toHaveLength(0);
        expect(record.aggregates.value).toHaveLength(0);
    });
});
