<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import type { Realm } from '@authup/core-kit';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import type { PropType } from 'vue';
import { defineComponent, ref } from 'vue';
import ARealmPicker from './ARealmPicker.vue';
import type { RealmSwitcherManageTarget } from './types.ts';

// The body of <ARealmSwitcher>, in the popover and inline alike: the
// readable realms (the current one checked) and, when the host names one,
// the way to its realm management.

// structural, the SFC lint config declares no DOM globals
type Focusable = { focus: () => void };
type KeyboardScope = {
    querySelector: (selector: string) => Focusable | null,
    querySelectorAll: (selector: string) => Iterable<Focusable>,
    ownerDocument: { activeElement: unknown },
};
export default defineComponent({
    components: {
        ARealmPicker,
        VCIcon,
        VCLink,
    },
    props: {
        currentId: {
            type: String,
            default: undefined,
        },
        manageTo: {
            type: [String, Object] as PropType<RealmSwitcherManageTarget>,
            default: undefined,
        },
        manageLabel: {
            type: String,
            required: true,
        },
    },
    emits: {
        select: (realm: Realm) => !!realm,
        navigate: () => true,
        close: () => true,
    },
    setup(_props, { emit }) {
        const root = ref<KeyboardScope | null>(null);

        // Arrow keys move through the options (from the search input into
        // the list and back), Enter selects (the option is a button),
        // Escape closes.
        const onKeydown = (event: { key: string, preventDefault: () => void }) => {
            if (event.key === 'Escape') {
                emit('close');

                return;
            }

            if (!root.value || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
                return;
            }

            const options = [...root.value.querySelectorAll('.a-realm-switcher-option')];

            if (options.length === 0) {
                return;
            }

            event.preventDefault();

            const index = options.indexOf(root.value.ownerDocument.activeElement as Focusable);
            let next : Focusable | null | undefined;

            if (event.key === 'Home') {
                next = options[0];
            } else if (event.key === 'End') {
                next = options[options.length - 1];
            } else if (event.key === 'ArrowDown') {
                next = options[Math.min(index + 1, options.length - 1)];
            } else if (index > 0) {
                next = options[index - 1];
            } else {
                next = root.value.querySelector('.a-realm-search-input');
            }

            next?.focus();
        };

        return {
            root,
            onKeydown,
            labelFor: (realm: Realm) => realm.displayName || realm.name,
            onSelect: (realm: Realm) => emit('select', realm),
            onNavigate: () => emit('navigate'),
        };
    },
});
</script>
<template>
    <div
        ref="root"
        class="a-realm-switcher-list"
        @keydown="onKeydown"
    >
        <ARealmPicker
            layout="list"
            :auto-select-single="false"
            :remote-search="true"
            :focus-search="true"
            :pinned-id="currentId"
            @select="onSelect"
        >
            <template #item="{ realm, select }">
                <button
                    type="button"
                    class="a-realm-switcher-option"
                    :aria-current="realm.id === currentId ? 'true' : undefined"
                    @click.prevent="select"
                >
                    <span class="a-realm-switcher-option-name">{{ labelFor(realm) }}</span>
                    <VCIcon
                        v-if="realm.id === currentId"
                        name="fa6-solid:check"
                        class="a-realm-switcher-option-check"
                    />
                </button>
            </template>
        </ARealmPicker>
        <template v-if="manageTo">
            <hr class="a-realm-switcher-separator">
            <VCLink
                :to="manageTo"
                class="a-realm-switcher-manage"
                @click="onNavigate"
            >
                <slot :label="manageLabel">
                    <VCIcon name="fa6-solid:building" />
                    <span>{{ manageLabel }}</span>
                </slot>
            </VCLink>
        </template>
    </div>
</template>
