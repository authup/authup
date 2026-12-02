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
import { defineComponent } from 'vue';
import ARealmPicker from './ARealmPicker.vue';
import type { RealmSwitcherManageTarget } from './types.ts';

// The body of <ARealmSwitcher>, in the popover and inline alike: the
// readable realms (the current one checked) and, when the host names one,
// the way to its realm management.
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
    },
    setup(_props, { emit }) {
        return {
            labelFor: (realm: Realm) => realm.displayName || realm.name,
            onSelect: (realm: Realm) => emit('select', realm),
            onNavigate: () => emit('navigate'),
        };
    },
});
</script>
<template>
    <div class="a-realm-switcher-list">
        <ARealmPicker
            layout="list"
            :auto-select-single="false"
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
