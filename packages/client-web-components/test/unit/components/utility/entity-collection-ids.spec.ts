/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Role } from '@authup/core-kit';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { defineComponent, h, useId } from 'vue';
import {
    defineEntityCollectionManager,
    defineEntityCollectionVEmitOptions,
    defineEntityCollectionVProps,
} from '../../../../src/components/utility/index.ts';
import { createFakeHydrationStore } from '../../../utils/hydration.ts';
import { renderKitComponent } from '../../../utils/ssr.ts';

const field = defineComponent({
    setup() {
        const id = useId();

        return () => h('input', { id });
    },
});

const collection = defineComponent({
    props: defineEntityCollectionVProps<Role>(),
    emits: defineEntityCollectionVEmitOptions<Role>(),
    setup(props, setup) {
        defineEntityCollectionManager<'role'>({
            type: 'role',
            props,
            setup,
            socket: false,
        });

        return () => h('div', [h(field)]);
    },
});

function readRoles(status: 'ok' | 'failed') {
    return {
        'GET /roles': () => {
            if (status === 'failed') {
                throw new Error('boom');
            }

            return {
                data: [{ id: 'role-1', name: 'admin' }],
                meta: {
                    total: 1,
                    limit: 10,
                    offset: 0,
                },
            };
        },
    };
}

describe('entity collection ids', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    // a failed render load hands nothing over, so the browser loads itself
    it.each(['ok', 'failed'] as const)('gives a component below the collection the id its server render had (load %s)', async (status) => {
        const { entries, store } = createFakeHydrationStore();

        vi.stubGlobal('window', undefined);

        const server = await renderKitComponent(collection, {}, readRoles(status), { hydrationStore: store });

        vi.unstubAllGlobals();

        expect(Object.keys(entries)).toHaveLength(status === 'ok' ? 1 : 0);

        // the same render with a window is the browser's first one
        const browser = await renderKitComponent(collection, {}, readRoles(status), { hydrationStore: store });

        await flushPromises();

        expect(server.html).toContain('id="v-');
        expect(browser.html).toEqual(server.html);
    });
});
