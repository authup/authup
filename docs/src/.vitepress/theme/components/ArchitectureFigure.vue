<template>
    <figure class="au-figure">
        <!-- eslint-disable vue/no-v-html -- our own svg files, no user input -->
        <div
            class="au-figure__canvas"
            v-html="svg"
        />
        <!-- eslint-enable vue/no-v-html -->
        <figcaption>{{ caption }}</figcaption>
    </figure>
</template>

<script lang="ts">
import { computed, defineComponent } from 'vue';

// Inlined instead of linked, so the figures follow the theme switch of the site.
const FIGURES = import.meta.glob<string>('../figures/*.svg', {
    query: '?raw',
    import: 'default',
    eager: true,
});

export default defineComponent({
    name: 'AuthupArchitectureFigure',
    props: {
        name: { type: String, required: true },
        caption: { type: String, required: true },
    },
    setup(props) {
        const svg = computed(() => FIGURES[`../figures/${props.name}.svg`]);

        return { svg };
    },
});
</script>

<style>
.au-figure { margin: 24px 0; }
.au-figure__canvas { overflow-x: auto; }
.au-figure figcaption { margin-top: 8px; color: var(--vp-c-text-2); font-size: 0.9rem; }
.au-figure svg { display: block; width: 100%; min-width: 600px; height: auto; }
.au-figure text { fill: var(--vp-c-text-1); font-size: 14px; text-anchor: middle; }
.au-figure .title { font-size: 15px; font-weight: 600; }
.au-figure .muted { fill: var(--vp-c-text-2); font-size: 13px; }
.au-figure .code { font-family: var(--vp-font-family-mono); }
.au-figure .label { fill: var(--vp-c-brand-1); font-weight: 600; text-anchor: start; }
.au-figure .arrow-label { font-size: 13px; }
.au-figure .start { text-anchor: start; }
.au-figure .panel { fill: var(--vp-c-bg-soft); stroke: var(--vp-c-divider); }
.au-figure .box { fill: var(--vp-c-bg); stroke: var(--vp-c-text-3); stroke-width: 1.5; }
.au-figure .box.yours { stroke: var(--au-color-accent-b); }
.au-figure .box.authup { stroke: var(--au-color-accent-a); }
.au-figure .box.api { stroke: var(--au-color-accent-c); }
.au-figure .arrow { fill: none; stroke: var(--vp-c-text-2); stroke-width: 1.75; }
.au-figure .head { fill: var(--vp-c-text-2); }
</style>
