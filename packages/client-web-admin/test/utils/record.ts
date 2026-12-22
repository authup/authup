/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { FakeHandlerMap } from '@authup/core-http-kit/testing';
import { VCNavItems } from '@vuecs/navigation';
import {
    Suspense,
    defineComponent,
    h,
    ref,
} from 'vue';
import type { RouteRecordRaw } from 'vue-router';
import { RouterView, useRoute } from 'vue-router';
import { useAdminErrorToast } from '../../src/composables/index.ts';
import {
    ADMIN_RECORD_VIEW_TABS,
    ARecordSummaries,
    ARecordTabPage,
    ARecordViewPage,
    useRecordTabs,
} from '../../src/record/index.ts';
import { AdminRouteMetaKey, AdminRouteName } from '../../src/route/index.ts';
import type { AdminSection } from '../../src/sections/index.ts';
import { adminSections } from '../../src/sections/index.ts';
import { mountWithAdminContext } from './mount.ts';

/** The frame a host renders around a record: its tabs, and a toast for a failed view. */
function createRecordFrame(section: string) {
    return defineComponent({
        setup() {
            const entity = { id: useRoute().params.id as string };
            const errorToast = useAdminErrorToast();
            const tabs = useRecordTabs(section, ref(entity.id));

            return () => h('div', [
                h('div', { 'data-record-tabs': '' }, [h(VCNavItems, { data: tabs.value })]),
                h(RouterView, { entity, onFailed: (e: Error) => errorToast.show(e) }),
            ]);
        },
    });
}

function createRecordOverview(section: string) {
    return defineComponent({
        props: { entity: { type: Object, required: true } },
        setup(props) {
            return () => h(ARecordSummaries, { section, entityId: props.entity.id });
        },
    });
}

const TabIndex = defineComponent({ render: () => null });

/** The record routes a host mounts for a section, without redirects or guards. */
function createRecordRoutes(section: AdminSection) : RouteRecordRaw {
    const views = section.views ?? [];

    return {
        path: `/${section.path}/:id`,
        component: createRecordFrame(section.name),
        children: [
            { path: '', component: createRecordOverview(section.name) },
            ...ADMIN_RECORD_VIEW_TABS
                .filter((tab) => views.some((view) => view.tab === tab))
                .map((tab) : RouteRecordRaw => ({
                    path: tab,
                    component: ARecordTabPage,
                    props: { section: section.name, tab },
                    children: [
                        { path: '', component: TabIndex },
                        ...views.filter((view) => view.tab === tab).map((view) : RouteRecordRaw => ({
                            path: view.key,
                            component: ARecordViewPage,
                            props: { section: section.name, view: view.key },
                            meta: { [AdminRouteMetaKey.RECORD_VIEW]: view.key },
                        })),
                    ],
                })),
        ],
    };
}

/** Mount the record page a path names, e.g. `/users/<id>/access/roles`. */
export async function mountRecord(path: string, handlers: FakeHandlerMap = {}) {
    return mountWithAdminContext(defineComponent({
        // an assignment view has an async setup, so the host brings the boundary
        render: () => h(Suspense, null, { default: () => h(RouterView) }),
    }), {
        path,
        handlers,
        routes: [
            // the sign-in test of the client section sends its result here
            {
                path: '/clients/test/callback',
                name: AdminRouteName.CLIENT_TEST_CALLBACK,
                component: {},
            },
            ...adminSections.filter((section) => section.views).map((section) => createRecordRoutes(section)),
        ],
    });
}

/**
 * Import every lazy record view once, so the cold transform is paid in a
 * hook with a generous timeout instead of inside a `vi.waitFor`.
 */
export async function warmRecordViews() {
    await Promise.all(adminSections
        .flatMap((section) => section.views ?? [])
        .map((view) => view.component()));
}
