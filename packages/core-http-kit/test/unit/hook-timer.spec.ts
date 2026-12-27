/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { base64URLEncode } from '@authup/kit';
import type { OAuth2TokenGrantResponse } from '@authup/specs';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { ClientAuthenticationHook } from '../../src/index.ts';

const DAY = 24 * 60 * 60 * 1000;

function buildJWT(exp: number) : string {
    return [
        base64URLEncode(JSON.stringify({ alg: 'none' })),
        base64URLEncode(JSON.stringify({ exp })),
        'signature',
    ].join('.');
}

function createHook(grant: () => OAuth2TokenGrantResponse) {
    const creator = vi.fn(async () => grant());
    const hook = new ClientAuthenticationHook({ tokenCreator: creator });

    return { hook, creator };
}

describe('src/hook (refresh timer)', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(1_000_000_000);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('should schedule the next refresh from the access token exp without expires_in', async () => {
        const { hook, creator } = createHook(() => ({
            access_token: buildJWT(Math.floor(Date.now() / 1000) + 120),
            token_type: 'Bearer',
        }));

        await hook.refresh();
        expect(creator).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(59_000);
        expect(creator).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(1_000);
        expect(creator).toHaveBeenCalledTimes(2);

        hook.clearTimer();
    });

    it('should schedule no refresh when the expiry is unknown', async () => {
        const { hook, creator } = createHook(() => ({
            access_token: 'opaque',
            token_type: 'Bearer',
        }));

        await hook.refresh();

        expect(vi.getTimerCount()).toEqual(0);
        expect(creator).toHaveBeenCalledTimes(1);
    });

    it('should wait out an expiry past what a timer can hold', async () => {
        const { hook, creator } = createHook(() => ({
            access_token: 'opaque',
            token_type: 'Bearer',
            expires_in: 30 * DAY / 1000,
        }));

        await hook.refresh();
        expect(creator).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(29 * DAY);
        expect(creator).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(DAY);
        expect(creator).toHaveBeenCalledTimes(2);

        hook.clearTimer();
    });

    it('should refresh at once when a suspended tab resumes past the expiry', async () => {
        const { hook, creator } = createHook(() => ({
            access_token: 'opaque',
            token_type: 'Bearer',
        }));

        hook.setTimer(30 * DAY / 1000);

        // The clock runs on while the timer is held back.
        vi.setSystemTime(Date.now() + 31 * DAY);
        await vi.advanceTimersByTimeAsync(25 * DAY);

        expect(creator).toHaveBeenCalledTimes(1);

        hook.clearTimer();
    });

    it('should drop a re-armed timer when it is cleared', async () => {
        const { hook, creator } = createHook(() => ({
            access_token: 'opaque',
            token_type: 'Bearer',
        }));

        hook.setTimer(30 * DAY / 1000);
        await vi.advanceTimersByTimeAsync(25 * DAY);

        hook.clearTimer();
        await vi.advanceTimersByTimeAsync(30 * DAY);

        expect(creator).not.toHaveBeenCalled();
    });
});
