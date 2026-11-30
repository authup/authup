/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ComputedRef } from 'vue';

export type FilterQuery<K extends string> = {
    /** The current value of every key, `''` when the route carries none. */
    values: ComputedRef<Record<K, string>>,
    /** Write several keys in one navigation; `''` removes a key. */
    set: (patch: Partial<Record<K, string>>) => void,
    /** Remove every key, plus the `extra` keys the page owns elsewhere. */
    reset: () => void,
    /** True when any key, `extra` included, is set. */
    active: ComputedRef<boolean>,
};
