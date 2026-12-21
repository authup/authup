<script lang="ts">
import { computed, defineComponent } from 'vue';

/**
 * One card of an {@link AEntityGrid}: an initials avatar, the title and a
 * sub line, badges in `aside`, the facts as `<dt>` / `<dd>` pairs in the
 * default slot and the row actions in `actions`.
 */
export default defineComponent({
    props: {
        title: {
            type: String,
            required: true,
        },
        subtitle: {
            type: String,
            default: undefined,
        },
    },
    setup(props) {
        const initials = computed(() => props.title
            .split(/[\s._-]+/)
            .filter((part) => part.length > 0)
            .slice(0, 2)
            .map((part) => part.charAt(0).toUpperCase())
            .join(''));

        return { initials };
    },
});
</script>
<template>
    <article class="a-entity-card">
        <header class="a-entity-card-header">
            <span
                class="a-entity-card-avatar"
                aria-hidden="true"
            >{{ initials }}</span>
            <div class="a-entity-card-heading">
                <div class="a-entity-card-title">
                    {{ title }}
                </div>
                <div
                    v-if="subtitle"
                    class="a-entity-card-subtitle"
                >
                    {{ subtitle }}
                </div>
            </div>
            <div
                v-if="$slots.aside"
                class="a-entity-card-aside"
            >
                <slot name="aside" />
            </div>
        </header>
        <dl
            v-if="$slots.default"
            class="a-entity-card-facts"
        >
            <slot />
        </dl>
        <footer
            v-if="$slots.actions"
            class="a-entity-card-actions"
        >
            <slot name="actions" />
        </footer>
    </article>
</template>
