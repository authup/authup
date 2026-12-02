/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import { injectRecordLinkResolver, provideRecordLinkResolver } from '../../../src/index.ts';
import type { RecordLinkResolver } from '../../../src/index.ts';

function readLink(provider: RecordLinkResolver | undefined, id: string | null) {
    let resolved : string | undefined = 'unset';

    const Child = defineComponent({
        setup() {
            resolved = injectRecordLinkResolver()('user', id);

            return () => null;
        },
    });

    const wrapper = mount(defineComponent({
        setup() {
            if (provider) {
                provideRecordLinkResolver(provider);
            }

            return () => h(Child);
        },
    }));

    wrapper.unmount();

    return resolved;
}

describe('record link resolver', () => {
    it('should link nothing without a provider', () => {
        expect(readLink(undefined, 'u1')).toBeUndefined();
    });

    it('should resolve through the provided resolver', () => {
        expect(readLink((type, id) => `/${type}s/${id}`, 'u1')).toEqual('/users/u1');
    });

    it('should resolve nothing for a missing id', () => {
        expect(readLink((type, id) => `/${type}/${id}`, null)).toBeUndefined();
    });
});
