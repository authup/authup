/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import vuecs from '@vuecs/core';
import installNavigation from '@vuecs/navigation';
import { createPinia, defineStore } from 'pinia';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import {
    defineComponent,
    h,
    reactive,
    ref,
} from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { provideAdminConsoleConfig } from '../../src/di.ts';

const useStore = defineStore('header-spec', () => ({
    status: ref('authenticated'),
    user: ref<{ name: string, displayName: string | null } | null>({ name: 'admin', displayName: 'Ada Admin' }),
    realmName: ref<string | undefined>('master'),
}));

// Every label resolves to its key, so the spec asserts which key is used.
vi.mock('@authup/client-web-kit', () => ({
    StoreAuthStatus: { AUTHENTICATED: 'authenticated' },
    injectStore: () => useStore(),
    createColorMode: () => ({ isDark: ref(false) }),
    useTranslationsForNamespace: (_namespace: string, items: { key: string }[]) => reactive(
        Object.fromEntries(items.map((item) => [item.key, item.key])),
    ),
}));

vi.mock('@authup/client-web-components', () => ({
    AColorModeSwitcher: { name: 'AColorModeSwitcher', template: '<button class="color-mode" />' },
    ALanguageSwitcherDropdown: { name: 'ALanguageSwitcherDropdown', template: '<button class="language" />' },
}));

vi.mock('../../src/config/layout/index.ts', () => ({ LayoutTopNavigation: [{ name: 'General', icon: 'fa6-solid:house' }] }));

const mounted : VueWrapper[] = [];

afterEach(() => {
    for (const wrapper of mounted.splice(0)) {
        wrapper.unmount();
    }
});

async function mountHeader(pinia = createPinia()) {
    const { default: PageHeader } = await import('../../src/components/header.vue');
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

            return () => h(PageHeader);
        },
    }), {
        attachTo: document.body,
        global: {
            plugins: [pinia, router, [vuecs, {}], installNavigation],
            stubs: { VCIcon: true },
        },
    });

    mounted.push(wrapper);
    await flushPromises();

    return wrapper;
}

const TRIGGER = '[aria-label="Ada Admin: accountMenu"]';

describe('components/header', () => {
    it('should fold the session controls into an account menu', async () => {
        const wrapper = await mountHeader();
        const trigger = wrapper.find(TRIGGER);

        expect(trigger.exists()).toBe(true);
        expect(trigger.attributes('title')).toEqual('Ada Admin');
        expect(trigger.find('v-c-icon-stub[name="fa6-solid:ellipsis-vertical"]').exists()).toBe(true);
        // name and gear links live in the menu only
        expect(wrapper.findAll('a[href^="http://fake.test/console/account"]')).toHaveLength(0);

        await trigger.trigger('keydown', { key: 'Enter' });
        await flushPromises();

        const menu = document.body.querySelector('.user-menu');

        expect(menu).not.toBeNull();
        expect(menu?.querySelector('.user-menu-name')?.textContent).toEqual('Ada Admin');
        expect(menu?.querySelector('.user-menu-realm')?.textContent).toEqual('master');

        const items = [...(menu?.querySelectorAll('[role="menuitem"]') ?? [])];

        expect(items.map((item) => item.textContent?.trim())).toEqual(['manageAccount', 'logout']);
        expect(items[0].getAttribute('href')).toMatch(/^http:\/\/fake\.test\/console\/account\/\?ref=/);
        expect(items[1].getAttribute('href')).toEqual('/logout');
    });

    it('should keep colour mode and language without a session, and no account menu', async () => {
        const pinia = createPinia();
        const store = useStore(pinia);

        store.status = 'unauthenticated';
        store.user = null;

        const wrapper = await mountHeader(pinia);

        expect(wrapper.find('.color-mode').exists()).toBe(true);
        expect(wrapper.find('.language').exists()).toBe(true);
        expect(wrapper.find('[aria-label$=": accountMenu"]').exists()).toBe(false);
        expect(wrapper.find('.navbar-divider').exists()).toBe(false);
    });
});
