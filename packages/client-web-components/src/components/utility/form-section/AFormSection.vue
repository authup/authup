<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { defineComponent } from 'vue';

/**
 * One titled group of a form's fields: the title and a one-line
 * description beside the fields. A field spanning both columns carries
 * `a-form-section-full`.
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
    },
});
</script>
<template>
    <section class="a-form-section">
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
