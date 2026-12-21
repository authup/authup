<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import type { Realm } from '@authup/core-kit';
import { VCIcon } from '@vuecs/icon';
import { defineComponent, ref } from 'vue';
import { useTranslations } from '@authup/client-web-kit';
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import ARealmPicker from './ARealmPicker.vue';

// The list of <ARealmSwitcher>'s dialog: the search, always shown and
// focused, over the readable realms, the current one first and checked, the
// session's own realm marked.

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
    },
    props: {
        currentId: {
            type: String,
            default: undefined,
        },
        /** The realm the signed-in identity belongs to. */
        ownId: {
            type: String,
            default: undefined,
        },
    },
    emits: { select: (realm: Realm) => !!realm },
    setup(_props, { emit }) {
        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.REALM_OWN },
        ]);

        const root = ref<KeyboardScope | null>(null);

        // Arrow keys move through the options (from the search input into
        // the list and back), Enter selects (the option is a button);
        // Escape is the dialog's.
        const onKeydown = (event: { key: string, preventDefault: () => void }) => {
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
            translations,
            root,
            onKeydown,
            labelFor: (realm: Realm) => realm.displayName || realm.name,
            onSelect: (realm: Realm) => emit('select', realm),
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
            :search-threshold="-1"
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
                    <span
                        v-if="realm.id === ownId"
                        class="a-realm-switcher-option-own"
                    >{{ translations.realmOwn }}</span>
                    <VCIcon
                        v-if="realm.id === currentId"
                        name="fa6-solid:check"
                        class="a-realm-switcher-option-check"
                    />
                </button>
            </template>
        </ARealmPicker>
    </div>
</template>
