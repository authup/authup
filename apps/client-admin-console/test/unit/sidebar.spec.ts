/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { mount } from '@vue/test-utils';
import { createPinia, defineStore } from 'pinia';
import {
    defineComponent,
    h,
    reactive,
    ref,
} from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { ARealmSwitcher } from '@authup/client-web-components';
import { provideAdminConsoleConfig } from '../../src/di.ts';

const useStore = defineStore('sidebar-spec', () => ({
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
    useTranslationsForNamespace: (_namespace: string, items: { key: string }[]) => reactive(
        Object.fromEntries(items.map((item) => [item.key, item.key])),
    ),
}));

vi.mock('@ilingo/vue', async (importOriginal) => ({
    ...await importOriginal<Record<string, unknown>>(),
    useTranslate: () => async () => '',
}));

vi.mock('../../src/config/layout/index.ts', () => ({
    Navigation: class {
        getSideItems() {
            return Promise.resolve([]);
        }
    },
}));

async function mountSidebar(pinia = createPinia(), drawer = false) {
    const { default: Sidebar } = await import('../../src/components/sidebar.vue');
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [{ path: '/:any(.*)*', component: { render: () => null } }],
    });

    await router.push('/');

    return mount(defineComponent({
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

            return () => h(Sidebar, { drawer });
        },
    }), {
        global: {
            plugins: [pinia, router],
            stubs: {
                VCNavItems: {
                    name: 'VCNavItems',
                    props: ['data', 'watch'],
                    template: '<div />',
                },
                ARealmSwitcher: true,
                VCCountdown: true,
                VCIcon: true,
                ITranslateT: true,
            },
        },
    });
}

describe('components/sidebar', () => {
    it('should open the realm switcher in a popover, leading to the realms section', async () => {
        const wrapper = await mountSidebar();
        const switcher = wrapper.findComponent(ARealmSwitcher);

        expect(switcher.props()).toMatchObject({ mode: 'popover', manageTo: '/realms' });
        // pinned above the scrolling list
        expect(switcher.element.nextElementSibling?.classList.contains('sidebar-body')).toBe(true);
    });

    it('should expand the realm switcher inline in the drawer', async () => {
        const wrapper = await mountSidebar(createPinia(), true);

        expect(wrapper.findComponent(ARealmSwitcher).props()).toMatchObject({ mode: 'inline', manageTo: '/realms' });
    });

    // The resolver awaits its permission checks, so only the watch list
    // re-runs it. A date or time policy flipping changes the verdicts of the
    // same session and moves nothing else.
    it('re-resolves the side items when the session verdicts change', async () => {
        const pinia = createPinia();
        const wrapper = await mountSidebar(pinia);

        const watchers = wrapper.findComponent({ name: 'VCNavItems' }).props('watch') as (() => unknown)[];
        const sample = () => watchers.map((fn) => fn());

        const before = sample();

        useStore(pinia).permissionRevision += 1;

        expect(sample()).not.toEqual(before);
    });

    it('should end with the session row: account link and logout', async () => {
        const wrapper = await mountSidebar();
        const row = wrapper.find('.sidebar-session');

        expect(row.exists()).toBe(true);
        // pinned after the scrolling list, not inside it
        expect(row.element.previousElementSibling?.classList.contains('sidebar-body')).toBe(true);

        const account = row.find('.sidebar-session-account');

        expect(account.attributes('href')).toMatch(/^http:\/\/fake\.test\/console\/account\/\?ref=/);
        expect(account.find('.sidebar-session-name').text()).toEqual('Ada Admin');
        expect(account.find('.sidebar-session-hint').text()).toEqual('manageAccount');

        const logout = row.find('[aria-label="logout"]');

        expect(logout.exists()).toBe(true);
        expect(logout.attributes('href')).toEqual('/logout');
    });

    it('should fall back to the user name without a display name', async () => {
        const pinia = createPinia();

        useStore(pinia).user = { name: 'admin', displayName: null };

        const wrapper = await mountSidebar(pinia);

        expect(wrapper.find('.sidebar-session-name').text()).toEqual('admin');
    });

    it('should render no session row without a session', async () => {
        const pinia = createPinia();
        const store = useStore(pinia);

        store.status = 'unauthenticated';
        store.user = null;

        const wrapper = await mountSidebar(pinia);

        expect(wrapper.find('.sidebar-session').exists()).toBe(false);
    });
});
