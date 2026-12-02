/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Ref } from 'vue';
import {
    getCurrentScope,
    onScopeDispose,
    readonly,
    ref,
} from 'vue';

const NOW_INTERVAL = 30_000;

const now = ref(Date.now());
let consumers = 0;
let timer : ReturnType<typeof setInterval> | undefined;

/**
 * The current time in milliseconds, ticking every 30 seconds while any
 * effect scope (a component) reads it. Every consumer shares one timer,
 * which stops once the last one is disposed. Outside a scope, and on the
 * server, the value does not tick.
 */
export function useNow() : Readonly<Ref<number>> {
    now.value = Date.now();

    if (typeof window === 'undefined' || !getCurrentScope()) {
        return readonly(now);
    }

    consumers += 1;

    if (!timer) {
        timer = setInterval(() => {
            now.value = Date.now();
        }, NOW_INTERVAL);
    }

    onScopeDispose(() => {
        consumers -= 1;

        if (!(consumers === 0 && timer)) {
            return;
        }

        clearInterval(timer);
        timer = undefined;
    });

    return readonly(now);
}
