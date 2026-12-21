/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Ref } from 'vue';
import { ref, watch } from 'vue';
import { readCookie } from './cookie-read.ts';

export * from './cookie-read.ts';

/**
 * One ref per cookie name and document, the way Nuxt keeps every `useCookie`
 * ref of one name in step: the color-mode toggle in a layout, the
 * `createColorMode()` in `App.vue` and the ref the auth store seeds from the
 * account are then one value, so a toggle anywhere reaches the store and a
 * seed reaches every toggle. The second caller's `initial` is the cookie the
 * first one already read. Server-side there is no document and no sharing:
 * each render seeds its own ref through `initial`.
 */
const refs = new Map<string, Ref<string>>();

/**
 * Cookie-backed ref for non-Nuxt consumers, the counterpart of
 * `useCookie()` in client-admin-console. Client-side writes persist back
 * to the cookie; server-side there is no `document`, so the caller seeds
 * the value through `initial` (the auth console reads the cookie in
 * `renderAuthConsolePage` and hands it over via the hydration payload).
 */
export function createCookieRef(name: string, initial?: string, fallback = '') : Ref<string> {
    if (typeof document === 'undefined') {
        return ref(initial || fallback);
    }

    let source = refs.get(name);

    if (!source) {
        source = ref(initial || readCookie(name) || fallback);

        watch(source, (value) => {
            document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`;
        });

        refs.set(name, source);
    }

    return source;
}
