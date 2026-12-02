<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
// Upstream: tada5hi/vuecs#1827 (local component until @vuecs/forms ships VCFormSection / VCFormSwitchRow)
import { useComponentDefaults } from '@vuecs/core';
import type { PropType } from 'vue';
import { defineComponent } from 'vue';
import type { FormSectionColumns, FormSectionDefaults, FormSectionLayout } from './types.ts';

const DEFAULTS : FormSectionDefaults = { layout: 'aside', columns: 2 };

/**
 * One titled group of a form's fields: the title and a one-line
 * description beside the fields (`aside`) or above them (`stacked`), the
 * fields in up to `columns` columns. A field spanning every column carries
 * `a-form-section-full`. Both props fall back to the app-wide `formSection`
 * default of `app.use(vuecs, { defaults })`.
 */
export default defineComponent({
    props: {
        title: {
            type: String,
            required: true,
        },
        description: {
            type: String,
            default: undefined,
        },
        layout: {
            type: String as PropType<FormSectionLayout>,
            default: undefined,
        },
        columns: {
            type: Number as PropType<FormSectionColumns>,
            default: undefined,
        },
    },
    setup(props) {
        const defaults = useComponentDefaults('formSection', props, DEFAULTS);

        return { defaults };
    },
});
</script>
<template>
    <section
        class="a-form-section"
        :data-layout="defaults.layout"
        :data-columns="defaults.columns"
    >
        <div>
            <h2 class="a-form-section-title">
                {{ title }}
            </h2>
            <p
                v-if="description"
                class="a-form-section-description"
            >
                {{ description }}
            </p>
        </div>
        <div class="a-form-section-body">
            <slot />
        </div>
    </section>
</template>
