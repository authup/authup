/*
 * Copyright (c) 2022-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

<script lang="ts">
import { VCFormGroup, VCFormInput } from '@vuecs/forms';
import type { ButtonSize } from '@vuecs/button';
import { VCButton } from '@vuecs/button';
import { VCIcon } from '@vuecs/icon';
import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { useValidup } from '@validup/vue';
import { z } from 'zod';
import type { PropType } from 'vue';
import { computed, defineComponent, reactive } from 'vue';
import { IFieldValidation } from '@ilingo/validup-vue';
import { DEFAULT_BUTTON_SIZE } from '../../../core/index.ts';

// Per-row input validator, local because there is no
// "list item name" entity in core-kit.
function createItemValidator(minLength: number, maxLength: number | null) {
    const container = new Container<{ name: string }>();
    const schema = z.string().min(minLength);

    container.mount('name', createValidator(maxLength === null ? schema : schema.max(maxLength)));

    return container;
}

export default defineComponent({
    components: {
        VCFormInput,
        VCFormGroup,
        VCButton,
        VCIcon,
        IFieldValidation,
    },
    props: {
        name: {
            type: String,
            default: undefined,
        },
        disabled: {
            type: Boolean,
            default: false,
        },
        minLength: {
            type: Number,
            default: 2,
        },
        /** `null` sets no upper bound. */
        maxLength: {
            type: [Number, null] as PropType<number | null>,
            default: 512,
        },
        size: {
            type: String as PropType<ButtonSize>,
            default: DEFAULT_BUTTON_SIZE,
        },
    },
    emits: ['updated', 'deleted'],
    setup(props, ctx) {
        const form = reactive({ name: props.name ?? '' });

        const validator = computed(() => createItemValidator(props.minLength, props.maxLength));
        const v = useValidup(validator, form, { detached: true });

        const handleUpdated = () => {
            ctx.emit('updated', v.fields.name.$model.value);
        };

        const handleDeleted = () => {
            ctx.emit('deleted');
        };

        return {
            handleUpdated,
            handleDeleted,
            v,
        };
    },
});
</script>
<template>
    <IFieldValidation
        v-slot="{ value }"
        :field="v.fields.name"
    >
        <!-- a blank, untouched entry is dropped on submit, so it shows no issue -->
        <VCFormGroup :validation="v.fields.name.$dirty.value || v.fields.name.$model.value ? value : undefined">
            <VCFormInput
                v-model="v.fields.name.$model.value"
                @change="handleUpdated"
            >
                <template #groupAppend>
                    <VCButton
                        :disabled="disabled"
                        type="button"
                        :size="size"
                        color="warning"
                        class="rounded-l-none"
                        @click.prevent="handleDeleted"
                    >
                        <VCIcon name="fa6-solid:minus" />
                    </VCButton>
                </template>
            </VCFormInput>
        </VCFormGroup>
    </IFieldValidation>
</template>
