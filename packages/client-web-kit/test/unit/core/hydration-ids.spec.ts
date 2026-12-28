/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionName } from '@authup/core-kit';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { defineComponent, h, useId } from 'vue';
import { usePermissionCheck } from '../../../src/index.ts';
import { createFakeHydrationStore } from '../../utils/hydration.ts';
import { renderKitComponent } from '../../utils/ssr.ts';

const field = defineComponent({
    setup() {
        const id = useId();

        return () => h('input', { id });
    },
});

const gated = defineComponent({
    setup() {
        usePermissionCheck({ name: PermissionName.USER_UPDATE });

        return () => h('div', [h(field)]);
    },
});

describe('hydration ids', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('gives a component below a permission check the id its server render had', async () => {
        const { store } = createFakeHydrationStore();

        vi.stubGlobal('window', undefined);

        const server = await renderKitComponent(gated, {}, {}, { hydrationStore: store });

        vi.unstubAllGlobals();

        // the same render with a window is the browser's first one
        const browser = await renderKitComponent(gated, {}, {}, { hydrationStore: store });

        await flushPromises();

        expect(server.html).toContain('id="v-');
        expect(browser.html).toEqual(server.html);
    });
});
