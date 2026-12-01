/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { FormOption } from '@vuecs/forms';
import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue';

export type PerformerType = 'user' | 'client';

export type PerformerSearchContext = {
    type: MaybeRefOrGetter<PerformerType | undefined>,
    term: MaybeRefOrGetter<string>,
    selected: MaybeRefOrGetter<string | undefined>,
    enabled?: MaybeRefOrGetter<boolean>,
};

export type PerformerSearchResult = {
    options: ComputedRef<FormOption[]>,
    busy: Ref<boolean>,
};
