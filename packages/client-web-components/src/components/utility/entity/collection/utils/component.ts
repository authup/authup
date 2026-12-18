/*
 * Copyright (c) 2023.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityListQueryInput } from '@authup/client-web-kit';
import type { PropType } from 'vue';
import type {
    EntityCollectionVEmitOptions,
    ListBodyOptions,
    ListFooterOptions,
    ListHeaderOptions,
    ListLoadingOptions,
    ListNoMoreOptions,
} from '../types.ts';

export function defineEntityCollectionVEmitOptions<T>() : EntityCollectionVEmitOptions<T> {
    return {

        created: (_item: T) => true,

        deleted: (_item: T) => true,

        updated: (_item: T) => true,

        failed: (_error: Error) => true,
    };
}
export function defineEntityCollectionVProps<T>() {
    return {
        query: {
            type: Object as PropType<EntityListQueryInput<T extends Record<string, any> ? T : never>>,
            default() {
                return {};
            },
        },
        realmId: {
            type: String,
            default: undefined,
        },
        hasAppliedFilters: {
            type: Boolean,
            default: false,
        },
        requestReload: Function as PropType<() => Promise<void>>,
        loadOnSetup: {
            type: Boolean,
            default: true,
        },
        // Live socket updates. Off for a list whose query the socket events
        // cannot be checked against: an insert would ignore its filters.
        realtime: {
            type: Boolean,
            default: true,
        },
        loading: {
            type: [Boolean, Object] as PropType<boolean | ListLoadingOptions<T>>,
            default: true,
        },
        noMore: {
            type: [Boolean, Object] as PropType<boolean | ListNoMoreOptions<T>>,
            default: true,
        },
        footer: {
            type: [Boolean, Object] as PropType<boolean | ListFooterOptions<T>>,
            default: true,
        },
        header: {
            type: [Boolean, Object] as PropType<boolean | ListHeaderOptions<T>>,
            default: true,
        },
        body: { type: Object as PropType<ListBodyOptions<T>> },
    };
}
