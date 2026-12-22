/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { Suspense, defineComponent, h } from 'vue';
import { RouterView } from 'vue-router';
import { provideRecordLinks } from '../../src/composables/index.ts';
import { buildAdminRoutes } from '../../src/route/index.ts';
import { adminSections } from '../../src/sections/index.ts';
import { mountWithAdminContext } from './mount.ts';
import type { MountAdminPageOptions } from './types.ts';

/** What a host renders around the routed page. */
const Host = defineComponent({
    setup() {
        provideRecordLinks();

        return () => h(Suspense, null, { default: () => h(RouterView) });
    },
});

/**
 * Mount the page a path resolves to, over the routes `buildAdminRoutes`
 * yields for the given sections, by default every section with pages.
 */
export async function mountAdminPage(path: string, options: MountAdminPageOptions = {}) {
    const {
        sections = adminSections.filter((section) => section.pages),
        base,
        handlers,
        breadcrumbRoot,
        routes = buildAdminRoutes({ sections, base }),
    } = options;

    return mountWithAdminContext(Host, {
        path,
        sections,
        base,
        handlers,
        routes,
        breadcrumbRoot,
    });
}
