/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { effectScope } from 'vue';
import { useNow } from '../../../src/composables/now.ts';

describe('useNow', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('should share one timer between its consumers', () => {
        const first = effectScope();
        const second = effectScope();

        const a = first.run(() => useNow())!;
        const b = second.run(() => useNow())!;

        expect(vi.getTimerCount()).toEqual(1);

        const before = a.value;

        vi.advanceTimersByTime(30_000);

        expect(a.value).toEqual(before + 30_000);
        expect(b.value).toEqual(a.value);

        first.stop();
        second.stop();
    });

    it('should stop the timer when the last consumer goes away', () => {
        const first = effectScope();
        const second = effectScope();

        first.run(() => useNow());
        second.run(() => useNow());

        first.stop();
        expect(vi.getTimerCount()).toEqual(1);

        second.stop();
        expect(vi.getTimerCount()).toEqual(0);
    });

    it('should start no timer outside an effect scope', () => {
        const now = useNow();

        expect(now.value).toEqual(Date.now());
        expect(vi.getTimerCount()).toEqual(0);
    });
});
