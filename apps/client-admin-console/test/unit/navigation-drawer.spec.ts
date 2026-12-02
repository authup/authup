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
import { provideAdminConsoleConfig } from '../../src/di.ts';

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
    useTranslator: () => () => '',
    useTranslationsForNamespace: (_namespace: string, items: { key: string }[]) => reactive(
        Object.fromEntries(items.map((item) => [item.key, item.key])),
    ),
}));

vi.mock('@authup/client-web-components', async () => {
    const { defineComponent: define, h: render } = await import('vue');

    return {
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

vi.mock('../../src/config/layout/index.ts', () => ({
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
    const { default: NavigationDrawer } = await import('../../src/components/navigation-drawer.vue');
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
            plugins: [pinia, router, [vuecs, {}]],
            stubs: {
                VCNavItems: { template: '<ul class="vc-nav-items" />' },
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

    it('should render the account row of an authenticated session', async () => {
        const drawer = await mountDrawer();
        const account = drawer?.querySelector('.navigation-drawer-account');

        expect(account).not.toBeNull();
        expect(account?.querySelector('.navigation-drawer-user v-c-icon-stub[name="fa6-solid:circle-user"]')).not.toBeNull();
        expect(account?.querySelector('.navigation-drawer-user-name')?.textContent).toEqual('Ada Admin');
        expect(account?.querySelector('.navigation-drawer-user')?.getAttribute('href'))
            .toMatch(/^http:\/\/fake\.test\/console\/account\/\?ref=/);
        expect(account?.querySelector('[aria-label="settings"]')).not.toBeNull();
        expect(account?.querySelector('[aria-label="logout"]')?.getAttribute('href')).toEqual('/logout');
    });

    it('should omit the account row without a session', async () => {
        const pinia = createPinia();
        const store = useStore(pinia);

        store.status = 'unauthenticated';
        store.user = null;

        const drawer = await mountDrawer(pinia);

        expect(drawer?.querySelector('.navigation-drawer-gadgets')).not.toBeNull();
        expect(drawer?.querySelector('.navigation-drawer-account')).toBeNull();
    });
});
