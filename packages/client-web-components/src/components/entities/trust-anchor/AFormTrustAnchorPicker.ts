/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { TrustAnchor } from '@authup/core-kit';
import type { SlotsType } from 'vue';
import { defineComponent } from 'vue';
import {
    defineEntityPicker,
    defineEntityPickerVEmitOptions,
    defineEntityPickerVProps,
} from '../../utility/entity/picker/module.ts';
import type { EntityPickerVSlots } from '../../utility/entity/picker/types.ts';
import { ATrustAnchors } from './ATrustAnchors.ts';

export const AFormTrustAnchorPicker = defineComponent({
    props: defineEntityPickerVProps<TrustAnchor>(),
    emits: defineEntityPickerVEmitOptions<TrustAnchor>(),
    slots: Object as SlotsType<EntityPickerVSlots<TrustAnchor>>,
    setup(props, setup) {
        const { render } = defineEntityPicker({
            component: ATrustAnchors,
            props,
            setup,
        });

        return () => render();
    },
});
