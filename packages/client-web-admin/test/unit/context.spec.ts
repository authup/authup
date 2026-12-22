/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { createApp, defineComponent, h } from 'vue';
import type { IAdminContext } from '../../src/index.ts';
import {
    adminSections,
    injectAdminContext,
    pickAdminSections,
    provideAdminContext,
} from '../../src/index.ts';

function createProbe(onContext: (ctx: IAdminContext) => void = () => {}) {
    return defineComponent({
        setup() {
            onContext(injectAdminContext());

            return () => h('div');
        },
    });
}

describe('context', () => {
    it('throws a named error without a provider', () => {
        // Vue warns about the missing injection before the error is thrown.
        expect(() => mount(createProbe(), { global: { config: { warnHandler: () => {} } } }))
            .toThrow('The admin context has not been provided.');
    });

    it('hands the provided context to a component of the app', () => {
        let provided : IAdminContext | undefined;
        let injected : IAdminContext | undefined;

        mount(createProbe((ctx) => {
            injected = ctx;
        }), {
            global: {
                plugins: [(app) => {
                    provided = provideAdminContext(app, { sections: adminSections, config: { apiUrl: 'http://api' } });
                }],
            },
        });

        expect(injected).toBeDefined();
        expect(injected).toBe(provided);
    });

    it('resolves urls under its own base', () => {
        const ctx = provideAdminContext(createApp({}), {
            sections: adminSections,
            config: { apiUrl: 'http://api' },
            base: '/admin/',
        });

        expect(ctx.base).toBe('/admin');
        expect(ctx.buildSectionURLs('users')).toEqual({ overviewUrl: '/admin/users', addUrl: '/admin/users/add' });
        expect(ctx.buildRecordURL('users', 'u1', 'access')).toBe('/admin/users/u1/access');
    });

    it('answers undefined for a record of an unmounted section and throws for its section urls', () => {
        const ctx = provideAdminContext(createApp({}), {
            sections: pickAdminSections(adminSections, ['users']),
            config: { apiUrl: 'http://api' },
        });

        expect(ctx.findSection('roles')).toBeUndefined();
        expect(ctx.buildRecordURL('roles', 'r1')).toBeUndefined();
        expect(() => ctx.buildSectionURLs('roles')).toThrow('The admin section roles is not mounted.');
    });

    it('keeps two apps apart', () => {
        const a = provideAdminContext(createApp({}), {
            sections: adminSections,
            config: { apiUrl: 'http://a' },
            base: '/a',
        });
        const b = provideAdminContext(createApp({}), { sections: adminSections, config: { apiUrl: 'http://b' } });

        expect(a.buildSectionURLs('users').overviewUrl).toBe('/a/users');
        expect(b.buildSectionURLs('users').overviewUrl).toBe('/users');
    });
});
