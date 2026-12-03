/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import ALanding from '../../../../src/components/landing/ALanding.vue';
import type { ALandingStatus } from '../../../../src/components/landing/types.ts';
import { mountKitComponent } from '../../../utils/index.ts';

function createStatus(input: {
    admin?: string | null,
    account?: string | null,
    docs?: string | null,
    registration?: boolean,
} = {}) : ALandingStatus {
    return {
        version: '1.0.0',
        publicUrl: 'https://auth.example.com',
        features: {
            registration: input.registration ?? true,
            passwordRecovery: true,
            emailVerification: false,
            accountConsole: !!input.account,
            adminConsole: !!input.admin,
        },
        endpoints: {
            openidConfiguration: 'https://auth.example.com/.well-known/openid-configuration',
            authupConfiguration: 'https://auth.example.com/.well-known/authup-configuration',
            realms: 'https://auth.example.com/realms',
            docs: input.docs ?? null,
            openapi: input.docs ? `${input.docs}/openapi.json` : null,
        },
        consoles: {
            admin: input.admin === undefined ? 'https://auth.example.com/console/admin' : input.admin,
            account: input.account === undefined ? 'https://auth.example.com/console/account' : input.account,
            auth: 'https://auth.example.com/console/auth',
        },
    };
}

function hrefs(wrapper: ReturnType<typeof mountKitComponent>['wrapper']) : string[] {
    return wrapper.findAll('a').map((link) => link.attributes('href') as string);
}

describe('ALanding', () => {
    it('should link every enabled console', () => {
        const { wrapper } = mountKitComponent(ALanding, { status: createStatus() });

        expect(wrapper.find('.a-landing-tile--primary .a-landing-button--primary').attributes('href'))
            .toEqual('https://auth.example.com/console/account');
        expect(hrefs(wrapper)).toContain('https://auth.example.com/console/admin');
        expect(hrefs(wrapper)).toContain('https://auth.example.com/console/auth/register');
    });

    it('should leave a disabled console out', () => {
        const { wrapper } = mountKitComponent(ALanding, { status: createStatus({ admin: null }) });

        expect(hrefs(wrapper).some((href) => href.includes('/console/admin'))).toBe(false);
    });

    it('should leave the account box out without an account console', () => {
        const { wrapper } = mountKitComponent(ALanding, { status: createStatus({ account: null }) });

        expect(wrapper.find('.a-landing-tile--primary').exists()).toBe(false);
        expect(hrefs(wrapper)).toContain('https://auth.example.com/console/admin');
        expect(hrefs(wrapper).some((href) => href.endsWith('/register'))).toBe(false);
    });

    it('should render no console boxes without a console', () => {
        const { wrapper } = mountKitComponent(ALanding, { status: createStatus({ account: null, admin: null }) });

        expect(wrapper.find('.a-landing-consoles').exists()).toBe(false);
    });

    it('should offer registration only while it is enabled', () => {
        const { wrapper } = mountKitComponent(ALanding, { status: createStatus({ registration: false }) });

        expect(hrefs(wrapper).some((href) => href.endsWith('/register'))).toBe(false);
    });

    it('should list the OpenAPI UI only while the docs are served', () => {
        const without = mountKitComponent(ALanding, { status: createStatus() });

        expect(hrefs(without.wrapper).some((href) => href.endsWith('/docs'))).toBe(false);

        const withDocs = mountKitComponent(ALanding, { status: createStatus({ docs: 'https://auth.example.com/docs' }) });

        expect(hrefs(withDocs.wrapper)).toContain('https://auth.example.com/docs');
    });

    it('should list the endpoints, the OpenAPI document and UI only while the docs are served', () => {
        const urls = (status: ALandingStatus) => mountKitComponent(ALanding, { status }).wrapper
            .findAll('.a-landing-endpoint-url')
            .map((link) => link.text());

        expect(urls(createStatus())).toEqual([
            'https://auth.example.com',
            'https://auth.example.com/.well-known/openid-configuration',
            'https://auth.example.com/.well-known/authup-configuration',
            'https://auth.example.com/realms',
        ]);

        expect(urls(createStatus({ docs: 'https://auth.example.com/docs' }))).toEqual([
            'https://auth.example.com',
            'https://auth.example.com/.well-known/openid-configuration',
            'https://auth.example.com/.well-known/authup-configuration',
            'https://auth.example.com/docs/openapi.json',
            'https://auth.example.com/docs',
            'https://auth.example.com/realms',
        ]);
    });

    it('should name the version in the footer', () => {
        const { wrapper } = mountKitComponent(ALanding, { status: createStatus() });

        expect(wrapper.find('.a-landing-footer').text()).toContain('v1.0.0');
    });

    it('should give every endpoint a copy button', () => {
        const { wrapper } = mountKitComponent(ALanding, { status: createStatus() });

        expect(wrapper.findAll('.a-landing-endpoint .a-landing-copy')).toHaveLength(4);
    });
});
