/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { defineComponent, h } from 'vue';
import { injectAdminConsoleConfig } from '../../../src/console/di.ts';
import type { AdminConsole, AdminConsoleOptions } from '../../../src/index.ts';
import {
    adminSections,
    createAdminConsole,
    defineAdminSection,
    pickAdminSections,
} from '../../../src/index.ts';

// The HTTP client keeps the `fetch` it finds when it loads. No session: every
// read is refused.
vi.hoisted(() => {
    globalThis.fetch = async () => new Response(JSON.stringify({ code: 'identity_unauthorized' }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
    });
});

const mounted : AdminConsole[] = [];

const ConfigPage = defineComponent({
    setup() {
        const config = injectAdminConsoleConfig();

        return () => h('p', { 'data-page': '' }, config.apiUrl);
    },
});

const open = { component: ConfigPage };

async function boot(options: Partial<AdminConsoleOptions> = {}, path = '/') {
    const target = document.createElement('div');

    document.body.append(target);
    window.history.replaceState({}, '', `/console/admin${path}`);

    const adminConsole = await createAdminConsole({ themes: [], ...options });

    mounted.push(adminConsole);
    await adminConsole.mount(target);
    await flushPromises();

    return { ...adminConsole, target };
}

describe('createAdminConsole', () => {
    afterEach(() => {
        mounted.splice(0).forEach(({ app }) => app.unmount());
        document.body.replaceChildren();
        delete window.__AUTHUP__;
    });

    it('mounts the given sections and sends a visitor without a session to the login', async () => {
        const billing = defineAdminSection({
            name: 'billing',
            path: 'billing',
            icon: 'fa6-solid:coins',
            label: 'Billing',
            permissions: [],
            pages: {
                collection: { component: async () => ConfigPage, permissions: [] },
                list: async () => ConfigPage,
            },
        });
        const { router, admin } = await boot({ sections: [...pickAdminSections(adminSections, ['users']), billing] }, '/billing');

        expect(admin.sections.map((section) => section.name)).toEqual(['users', 'billing']);
        expect(router.currentRoute.value.path).toBe('/login');
        expect(router.currentRoute.value.query.redirect).toBe('/billing');
        expect(router.resolve('/roles').path).toBe('/roles');
        expect(router.resolve('/roles').matched[0]?.redirect).toBe('/');
    });

    it('refuses a section on a path of the console', async () => {
        const login = defineAdminSection({
            name: 'signins',
            path: 'login',
            icon: 'fa6-solid:key',
            label: 'Sign-ins',
            permissions: [],
        });

        await expect(createAdminConsole({ themes: [], sections: [login] })).rejects.toThrow('taken by the console');
    });

    it('prefers an own page over the console page of the same path', async () => {
        const { target } = await boot({ routes: [{ path: '/', ...open }] });

        expect(target.querySelector('[data-page]')).not.toBeNull();
    });

    it('takes the config of the panel, and an injected value over it', async () => {
        const routes = [{ path: '/', ...open }];
        const config = { apiUrl: 'https://panel.example.com' };

        const own = await boot({ routes, config });

        expect(own.target.querySelector('[data-page]')?.textContent).toBe('https://panel.example.com');

        window.__AUTHUP__ = { apiUrl: 'https://injected.example.com' };

        const served = await boot({ routes, config });

        expect(served.target.querySelector('[data-page]')?.textContent).toBe('https://injected.example.com');
    });

    it('shows the brand in place of the Authup one', async () => {
        const logo = defineComponent({ render: () => h('i', { 'data-logo': '' }) });
        const { target } = await boot({ routes: [{ path: '/', ...open }], brand: { name: 'Acme', logo } });

        expect(target.querySelector('.page-header [data-logo]')).not.toBeNull();
        expect(target.querySelector('.logo-text')?.textContent?.trim()).toBe('Acme');
        expect(target.querySelector('.page-footer')?.textContent).toContain('Acme');
        expect(target.textContent).not.toContain('Authup');
    });

    it('keeps the Authup brand without one', async () => {
        const { target } = await boot({ routes: [{ path: '/', ...open }] });

        expect(target.querySelector('.logo-text')?.textContent?.trim()).toBe('Authup');
    });
});
