/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    computed,
    defineComponent,
    h,
    inject,
} from 'vue';
import type { RouteLocationNormalizedLoaded } from 'vue-router';
import { RouterView, matchedRouteKey, routerViewLocationKey } from 'vue-router';

/**
 * The nested view of a page. A host that suspends inside its router view
 * (Nuxt does) keeps the old page mounted while the next one loads. A plain
 * nested view would then already render the next route's child, without the
 * props its own page passes, so this one keeps the last location that still
 * belonged to its page: the same route record with the same params.
 */
export default defineComponent({
    name: 'PageOutlet',
    inheritAttrs: false,
    props: {
        /** Remount the child per path, for sibling routes that share one component. */
        keyed: {
            type: Boolean,
            default: false,
        },
    },
    setup(props, { attrs }) {
        const location = inject(routerViewLocationKey)!;
        const matched = inject(matchedRouteKey)!;
        const owner = matched.value;
        const params = JSON.stringify(location.value.params);

        const route = computed<RouteLocationNormalizedLoaded>((previous) => {
            const isOwn = matched.value === owner && JSON.stringify(location.value.params) === params;

            return isOwn || !previous ? location.value : previous;
        });

        return () => h(RouterView, {
            ...attrs,
            route: route.value,
            ...(props.keyed ? { key: route.value.path } : {}),
        });
    },
});
