/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import { AEntityDelete } from '@authup/client-web-components';
import { VCBreadcrumb } from '@vuecs/navigation';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { adminSections, pickAdminSections } from '../../../src/index.ts';
import type { AdminSection } from '../../../src/index.ts';
import { mountAdminPage } from '../../utils/index.ts';

const SESSION_ID = '01a23130-faa7-7e6f-9a17-778bc7664143';
const USER_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';
const CLIENT_ID = '5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d';

const WAIT = { timeout: 10_000 };

const session = {
    id: SESSION_ID,
    sub: USER_ID,
    subKind: 'user',
    userId: USER_ID,
    clientId: CLIENT_ID,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    expiresAt: '2026-01-02T00:00:00.000Z',
    user: { id: USER_ID, name: 'alice' },
    client: { id: CLIENT_ID, name: 'app' },
};

/** A session of a client, which has no user to link. */
const clientSession = {
    ...session,
    id: '01a23130-faa7-7e6f-9a17-778bc7664144',
    subKind: 'client',
    userId: null,
    user: null,
};

const mountPage = (path: string, fails = false, sections?: AdminSection[]) => mountAdminPage(path, {
    sections,
    base: '/admin',
    breadcrumbRoot: { label: 'Admin', url: '/' },
    handlers: {
        'GET /sessions': () => ({
            data: [session, clientSession],
            meta: {
                total: 2,
                limit: 10,
                offset: 0,
            },
        }),
        [`GET /sessions/${SESSION_ID}`]: () => {
            if (fails) {
                throw new Error('not found');
            }

            return { data: session, meta: {} };
        },
        [`GET /users/${USER_ID}`]: () => ({ data: session.user, meta: {} }),
        [`GET /clients/${CLIENT_ID}`]: () => ({ data: session.client, meta: {} }),
        '*': () => ({ data: [], meta: { total: 0 } }),
    },
});

describe('sessions pages', () => {
    beforeEach(() => {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async () => undefined);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('mounts the sessions list under a base, with every link under it', async () => {
        const { wrapper } = await mountPage('/admin/sessions');
        const hrefs = () => wrapper.findAll('a').map((el) => el.attributes('href'));

        await vi.waitFor(() => expect(hrefs()).toEqual(expect.arrayContaining([
            `/admin/sessions/${SESSION_ID}`,
            `/admin/users/${USER_ID}`,
            `/admin/clients/${CLIENT_ID}`,
        ])), WAIT);
        expect(wrapper.find('h1').text()).toContain('Sessions');
        expect(hrefs().filter((href) => href && !href.startsWith('/admin') && href !== '/')).toEqual([]);

        wrapper.unmount();
    });

    it('names the user and the client without a link when their sections are not mounted', async () => {
        const { wrapper } = await mountPage('/admin/sessions', false, pickAdminSections(adminSections, ['sessions']));
        const hrefs = () => wrapper.findAll('a').map((el) => el.attributes('href'));

        // the record link shows that the rows are rendered
        await vi.waitFor(() => expect(hrefs()).toContain(`/admin/sessions/${SESSION_ID}`), WAIT);
        expect(wrapper.text()).toContain('alice');
        expect(wrapper.text()).toContain('app');
        expect(hrefs().filter((href) => href?.includes(USER_ID) || href?.includes(CLIENT_ID))).toEqual([]);

        wrapper.unmount();
    });

    it('opens a record with its tabs under the base', async () => {
        const { wrapper } = await mountPage(`/admin/sessions/${SESSION_ID}`);

        await vi.waitFor(() => expect(wrapper.findComponent(VCBreadcrumb).props()).toMatchObject({
            items: [
                { label: 'Admin', to: '/' },
                { label: 'Sessions', to: '/admin/sessions' },
                { label: 'alice', to: `/admin/sessions/${SESSION_ID}` },
            ],
        }), WAIT);
        await vi.waitFor(() => expect(wrapper.find('[data-record-tabs]').findAll('a').map((el) => el.attributes('href')))
            .toContain(`/admin/sessions/${SESSION_ID}/activity`), WAIT);

        wrapper.unmount();
    });

    it('lands on the list under the base when the record cannot be loaded', async () => {
        const { wrapper, router } = await mountPage(`/admin/sessions/${SESSION_ID}`, true);

        await vi.waitFor(() => expect(router.currentRoute.value.path).toEqual('/admin/sessions'), WAIT);

        wrapper.unmount();
    });

    it('returns to the list under the base once the session is revoked', async () => {
        const { wrapper, router } = await mountPage(`/admin/sessions/${SESSION_ID}`);

        await vi.waitFor(() => expect(wrapper.findComponent(AEntityDelete).exists()).toBe(true), WAIT);
        wrapper.findComponent(AEntityDelete).vm.$emit('deleted', session);

        await vi.waitFor(() => expect(router.currentRoute.value.path).toEqual('/admin/sessions'), WAIT);

        wrapper.unmount();
    });
});
