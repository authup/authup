/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AAccountShell from '../../../../src/components/utility/AAccountShell.vue';
import AAuthBackLink from '../../../../src/components/utility/AAuthBackLink.vue';
import type { AAccountShellNavItem } from '../../../../src/components/utility/types.ts';
import { mountKitComponent, mountLoginForm } from '../../../utils/index.ts';

// An embedding host without vue-router: a string `to` must still navigate,
// as a real anchor.
describe('links without a router', () => {
    it('should render the login form links as anchors', async () => {
        const { wrapper } = mountLoginForm({
            registerLink: { to: '/register?client_id=app' },
            passwordForgotLink: { to: '/password-forgot#form', query: { realm: 'master' } },
        });

        await flushPromises();

        const register = wrapper.findAll('a').find((link) => link.text() === 'Create account');
        const forgot = wrapper.findAll('a').find((link) => link.text() === 'Forgot password?');

        expect(register?.attributes('href')).toEqual('/register?client_id=app');
        expect(forgot?.attributes('href')).toEqual('/password-forgot?realm=master#form');
    });

    it('should render the back link as an anchor', () => {
        const { wrapper } = mountKitComponent(AAuthBackLink, { link: { to: '/login', query: { redirect_uri: 'https://app.example.com/cb' } } });

        expect(wrapper.get('a.a-auth-back-link').attributes('href'))
            .toEqual(`/login?redirect_uri=${encodeURIComponent('https://app.example.com/cb')}`);
    });

    it('should render the account nav items as anchors', () => {
        const items : AAccountShellNavItem[] = [
            {
                key: 'overview',
                label: 'Overview',
                link: { to: '/account' },
            },
            {
                key: 'sessions',
                label: 'Sessions',
                link: { to: '/account/sessions#current', query: { ref: 'app' } },
            },
        ];

        const { wrapper } = mountKitComponent(AAccountShell, { items });

        const hrefs = wrapper.findAll('a.a-account-shell-nav-link')
            .map((link) => link.attributes('href'));

        expect(hrefs).toEqual(['/account', '/account/sessions?ref=app#current']);
    });
});
