/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';
import { AIdentityProviderLdapForm } from '../../../src/components/entities/identity-provider/index.ts';
import { ARoleForm } from '../../../src/components/entities/role/index.ts';
import { AUserPasswordForm } from '../../../src/components/entities/user/index.ts';
import { APasswordForgotForm, APasswordResetForm } from '../../../src/components/workflows/password/index.ts';
import { AActivateForm, ARegisterForm } from '../../../src/components/workflows/register/index.ts';
import { mountKitComponent } from '../../utils/index.ts';

const MESSAGE = 'The minimum length allowed is 10';

// the body the server answers a refused password with
function refuse(path: string) {
    return () => {
        throw Object.assign(new Error('400 Bad Request (POST http://fake.test)'), {
            response: {
                status: 400,
                data: {
                    code: 'bad_request',
                    message: `Property ${path} is invalid`,
                    issues: [{
                        type: 'item',
                        path: [path],
                        code: 'min_length',
                        message: 'Too small: expected string to have >=10 characters',
                        data: { min: 10 },
                        meta: { optional: true },
                    }],
                },
            },
        });
    };
}

async function submit(wrapper: ReturnType<typeof mountKitComponent>['wrapper']) {
    await flushPromises();
    await wrapper.get('form').trigger('submit');
    await flushPromises();
}

const isSubmitDisabled = (wrapper: ReturnType<typeof mountKitComponent>['wrapper']) => wrapper
    .get('button[type="submit"]')
    .attributes('disabled') !== undefined;

describe('server issues', () => {
    it('should show a refused password on its field until it is edited', async () => {
        const { wrapper } = mountKitComponent(AUserPasswordForm, { id: 'u1' }, { 'POST /users/:id': refuse('password') });

        await flushPromises();

        const inputs = wrapper.findAll('input[type="password"]');

        await inputs[0]!.setValue('start456');
        await inputs[1]!.setValue('start456');
        await submit(wrapper);

        expect(wrapper.emitted('failed')).toHaveLength(1);
        expect(wrapper.text()).toContain(MESSAGE);

        await inputs[0]!.setValue('start12345');
        await inputs[1]!.setValue('start12345');
        await flushPromises();

        expect(wrapper.text()).not.toContain(MESSAGE);
        expect(isSubmitDisabled(wrapper)).toBe(false);
    });

    it.each<[string, Component, string, string]>([
        ['an entity form', ARoleForm, 'roles', 'displayName'],
        ['a sub form', AIdentityProviderLdapForm, 'identity-providers', 'displayName'],
    ])('should show an issue on an unedited field of %s', async (_name, component, collection, path) => {
        const entity = {
            id: '9a5c1d3e-2b4f-4a6c-8d7e-1f2a3b4c5d6e',
            name: 'alpha',
            displayName: 'Alpha',
            protocol: 'ldap',
            updatedAt: '2026-01-01T00:00:00.000Z',
        };
        const { wrapper } = mountKitComponent(component, { entity }, { [`POST /${collection}/:id`]: refuse(path) });

        await submit(wrapper);

        expect(wrapper.emitted('failed')).toHaveLength(1);
        expect(wrapper.text()).toContain(MESSAGE);
    });

    it('should not block the submit on an issue the form has no field for', async () => {
        const { wrapper } = mountKitComponent(AUserPasswordForm, { id: 'u1' }, { 'POST /users/:id': refuse('email') });

        await flushPromises();

        for (const input of wrapper.findAll('input[type="password"]')) {
            await input.setValue('start12345');
        }

        await submit(wrapper);

        expect(wrapper.emitted('failed')).toHaveLength(1);
        expect(isSubmitDisabled(wrapper)).toBe(false);
    });

    it('should not print the transport error on a hosted page', async () => {
        const { wrapper } = mountKitComponent(ARegisterForm, {}, { 'POST /register': refuse('password') });

        await flushPromises();

        const inputs = wrapper.findAll('input');

        await inputs[0]!.setValue('alpha');
        await inputs[1]!.setValue('alpha@example.com');
        await inputs[2]!.setValue('start456');
        await submit(wrapper);

        expect(wrapper.emitted('failed')).toHaveLength(1);
        expect(wrapper.text()).toContain(MESSAGE);
        expect(wrapper.text()).not.toContain('400 Bad Request');
    });

    // a value corrected while the save is pending must not receive the refusal
    // of the submitted one
    it.each<[string, Component, Record<string, unknown>, string, string[]]>([
        ['AUserPasswordForm', AUserPasswordForm, { id: 'u1' }, 'POST /users/:id', ['start456', 'start456']],
        ['ARegisterForm', ARegisterForm, {}, 'POST /register', ['alpha', 'alpha@example.com', 'start456']],
        ['AActivateForm', AActivateForm, {}, 'POST /activate', ['code']],
        ['APasswordForgotForm', APasswordForgotForm, {}, 'POST /password-forgot', ['alpha']],
        ['APasswordResetForm', APasswordResetForm, {}, 'POST /password-reset', ['alpha', 'code', 'start456']],
    ])('should lock the fields of %s while the request is pending', async (_name, component, props, route, values) => {
        const deferred = Promise.withResolvers<void>();
        const { wrapper } = mountKitComponent(component, props, {
            [route]: async () => {
                await deferred.promise;

                return refuse('password')();
            },
        });

        await flushPromises();

        const inputs = wrapper.findAll('input:not([type="checkbox"])');

        for (const [index, value] of values.entries()) {
            await inputs[index]!.setValue(value);
        }

        const isLocked = () => wrapper.get('fieldset').attributes('disabled') !== undefined;

        expect(isLocked()).toBe(false);

        await submit(wrapper);

        expect(isLocked()).toBe(true);

        deferred.resolve();
        await flushPromises();

        expect(wrapper.emitted('failed')).toHaveLength(1);
        expect(isLocked()).toBe(false);
    });
});
