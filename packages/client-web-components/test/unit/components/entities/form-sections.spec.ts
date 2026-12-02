/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { FakeRequest } from '@authup/core-http-kit/testing';
import type { VueWrapper } from '@vue/test-utils';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    describe,
    expect,
    it,
} from 'vitest';
import type { Component } from 'vue';
import AKeyForm from '../../../../src/components/entities/key/AKeyForm.vue';
import APermissionForm from '../../../../src/components/entities/permission/APermissionForm.vue';
import APolicyForm from '../../../../src/components/entities/policy/APolicyForm.vue';
import ATrustAnchorForm from '../../../../src/components/entities/trust-anchor/ATrustAnchorForm.vue';
import { AFormSubmit } from '../../../../src/components/utility/index.ts';
import { mountKitComponent } from '../../../utils/index.ts';

const ENTITY = {
    id: '9a5c1d3e-2b4f-4a6c-8d7e-1f2a3b4c5d6e',
    name: 'alpha',
    displayName: 'Alpha',
    description: '',
    realmId: '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c11',
    updatedAt: '2026-01-01T00:00:00.000Z',
};

const mounted : VueWrapper[] = [];

afterEach(() => {
    for (const wrapper of mounted.splice(0)) {
        wrapper.unmount();
    }
});

/** The rendered order: each built-in section and the submit button by their key, a custom block as `custom`. */
function readOrder(wrapper: VueWrapper) : string[] {
    return wrapper.findAll('[data-section], .custom-section')
        .map((el) => el.attributes('data-section') ?? 'custom');
}

async function mountForm(component: Component, props: Record<string, unknown>, slots: Record<string, string> = {}) {
    const { wrapper } = mountKitComponent(component, props, {
        '*': () => ({
            data: [],
            meta: {
                total: 0,
                limit: 10,
                offset: 0,
            },
        }),
    }, {}, { slots, stubs: { VCIcon: true } });

    mounted.push(wrapper);

    await flushPromises();

    return wrapper;
}

describe.each<[string, Component, Record<string, unknown>, string[]]>([
    ['APermissionForm', APermissionForm, { entity: ENTITY }, ['general', 'evaluation']],
    ['APolicyForm', APolicyForm, {
        entity: {
            ...ENTITY,
            type: 'composite',
            decisionStrategy: 'unanimous',
        },
    }, ['general', 'configuration']],
    // the material is given on create only
    ['AKeyForm', AKeyForm, {}, ['general', 'material']],
    // the certificate is given on create only
    ['ATrustAnchorForm', ATrustAnchorForm, {}, ['general', 'certificate']],
])('%s sections', (_name, component, props, sections) => {
    it('should render its sections in their default order, then the submit button', async () => {
        const wrapper = await mountForm(component, props);

        expect(readOrder(wrapper)).toEqual([...sections, 'submit']);
    });

    it('should follow a given order with a custom section and hide what it omits', async () => {
        const [first, second] = sections;
        const wrapper = await mountForm(
            component,
            { ...props, sections: [second, 'x', 'submit'] },
            { 'section-x': '<section class="custom-section" />' },
        );

        expect(readOrder(wrapper)).toEqual([second, 'custom', 'submit']);
        expect(readOrder(wrapper)).not.toContain(first);
    });
});

describe('replaced sections', () => {
    it('should import the key material a replaced Material section supplies', async () => {
        let body : Record<string, unknown> | undefined;

        const { wrapper } = mountKitComponent(AKeyForm, {}, {
            'POST /keys': (request: FakeRequest) => {
                body = request.body as Record<string, unknown>;

                return { data: { id: ENTITY.id, ...body }, meta: {} };
            },
            '*': () => ({
                data: [],
                meta: {
                    total: 0,
                    limit: 10,
                    offset: 0,
                },
            }),
        }, {}, {
            stubs: { VCIcon: true },
            slots: {
                'section-material': `<button
                    type="button"
                    class="use-import"
                    @click="params.setImportEnabled(true); params.fields.decryptionKey.$model.value = 'PRIVATE KEY'"
                />`,
            },
        });

        mounted.push(wrapper);

        await flushPromises();
        await wrapper.find('.use-import').trigger('click');
        await wrapper.findComponent(AFormSubmit).vm.$emit('submit');
        await flushPromises();

        expect(body?.decryptionKey).toEqual('PRIVATE KEY');
    });
});

describe('conditional sections', () => {
    it('should keep the key material create-only even when the order lists it', async () => {
        const wrapper = await mountForm(AKeyForm, {
            entity: {
                ...ENTITY,
                type: 'rsa',
                usage: 'sig',
            },
            sections: ['general', 'material', 'submit'],
        });

        expect(readOrder(wrapper)).toEqual(['general', 'submit']);
    });

    it('should render a policy type\'s configuration a host supplies as a section slot', async () => {
        const wrapper = await mountForm(
            APolicyForm,
            { entity: { ...ENTITY, type: 'custom' } },
            { 'section-configuration': '<p class="custom-configuration" />' },
        );

        expect(readOrder(wrapper)).toEqual(['general', 'configuration', 'submit']);
        expect(wrapper.find('[data-section="configuration"] .custom-configuration').exists()).toBe(true);
    });
});
