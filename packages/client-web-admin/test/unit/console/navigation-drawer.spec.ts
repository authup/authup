/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { flushPromises, mount } from '@vue/test-utils';
import vuecs from '@vuecs/core';
import { createPinia, defineStore } from 'pinia';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { VueWrapper } from '@vue/test-utils';
import {
    defineComponent,
    h,
    reactive,
    ref,
} from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { defineAdmin } from '../../../src/admin/index.ts';
import { provideAdminConsoleConfig } from '../../../src/console/di.ts';

const useStore = defineStore('navigation-drawer-spec', () => ({
    status: ref('authenticated'),
    user: ref<{ name: string, displayName: string | null } | null>({ name: 'admin', displayName: 'Ada Admin' }),
    userId: ref('user'),
    realmManagement: ref(null),
    accessTokenExpireDate: ref(null),
    permissionRevision: ref(0),
}));

// Every label resolves to its key, so the spec asserts which key is used.
vi.mock('@authup/client-web-kit', () => ({
    StoreAuthStatus: { AUTHENTICATED: 'authenticated' },
    injectStore: () => useStore(),
    injectHTTPClient: () => ({ getBaseURL: () => 'http://localhost:3000/' }),
    injectTranslatorLocale: () => ref('en'),
    createColorMode: () => ({ isDark: ref(false) }),
    useTranslationsForNamespace: (_namespace: string, items: { key: string }[]) => reactive(
        Object.fromEntries(items.map((item) => [item.key, item.key])),
    ),
}));

vi.mock('@ilingo/vue', async (importOriginal) => ({
    ...await importOriginal<Record<string, unknown>>(),
    useTranslate: () => async () => '',
}));

vi.mock('@authup/client-web-components', async () => {
    const { defineComponent: define, h: render } = await import('vue');

    return {
        ARealmSwitcher: { name: 'ARealmSwitcher', render: () => null },
        AColorModeSwitcher: { name: 'AColorModeSwitcher', template: '<button class="color-mode"><slot :dark="false" /></button>' },
        ALanguageSwitcherDropdown: define({
            name: 'ALanguageSwitcherDropdown',
            setup: (_props, { slots }) => () => render(
                'button',
                { class: 'language' },
                slots.default?.({ code: 'en', name: 'English' }),
            ),
        }),
    };
});

vi.mock('../../../src/console/config/layout/index.ts', () => ({
    LayoutTopNavigation: [{ name: 'General', icon: 'fa6-solid:house' }],
    Navigation: class {
        getSideItems() {
            return Promise.resolve([]);
        }
    },
}));

const mounted : VueWrapper[] = [];

afterEach(() => {
    for (const wrapper of mounted.splice(0)) {
        wrapper.unmount();
    }
});

async function mountDrawer(pinia = createPinia()) {
    const { default: NavigationDrawer } = await import('../../../src/console/components/navigation-drawer.vue');
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [{ path: '/:any(.*)*', component: { render: () => null } }],
    });

    await router.push('/');

    const wrapper = mount(defineComponent({
        setup() {
            provideAdminConsoleConfig({
                apiUrl: 'http://fake.test',
                accountConsoleUrl: 'http://fake.test/console/account',
                basePath: '/console/admin',
                clientId: 'admin-console',
                cookiePath: '/',
                cookieSession: false,
                enabled: true,
            });

            return () => h(NavigationDrawer, { open: true });
        },
    }), {
        global: {
            plugins: [pinia, router, defineAdmin({ sections: [] }), [vuecs, {}]],
            stubs: {
                VCNavItems: { template: '<ul class="vc-nav-items" />' },
                ARealmSwitcher: true,
                VCCountdown: true,
                VCIcon: true,
                ITranslateT: true,
            },
        },
    });

    mounted.push(wrapper);
    await flushPromises();

    return document.body.querySelector<HTMLElement>('.page-navigation-drawer');
}

describe('components/navigation-drawer', () => {
    it('should render the colour mode and language gadgets as labelled buttons', async () => {
        const drawer = await mountDrawer();

        expect(drawer?.querySelector('.color-mode')?.textContent).toContain('darkMode');
        expect(drawer?.querySelector('.language')?.textContent).toContain('English');
    });

    it('should show the preferences once, above the realm switcher and the one session row', async () => {
        const drawer = await mountDrawer();

        expect(drawer?.querySelectorAll('.navigation-drawer-gadgets')).toHaveLength(1);
        expect(drawer?.querySelectorAll('.sidebar-session')).toHaveLength(1);
        expect(drawer?.querySelector('.navigation-drawer-gadgets')?.nextElementSibling?.nextElementSibling?.classList.contains('sidebar-session')).toBe(true);
        // the name link is the way to the account console; no separate settings link
        expect(drawer?.querySelectorAll('a[href^="http://fake.test/console/account"]')).toHaveLength(1);
        expect(drawer?.querySelector('[aria-label="settings"]')).toBeNull();
    });

    it('should keep the preferences without a session, and no session row', async () => {
        const pinia = createPinia();
        const store = useStore(pinia);

        store.status = 'unauthenticated';
        store.user = null;

        const drawer = await mountDrawer(pinia);

        expect(drawer?.querySelector('.navigation-drawer-gadgets')).not.toBeNull();
        expect(drawer?.querySelector('.sidebar-session')).toBeNull();
    });
});
