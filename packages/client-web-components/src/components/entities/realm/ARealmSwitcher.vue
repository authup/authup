<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import type { Realm } from '@authup/core-kit';
import { EntityType, PermissionName } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    injectHTTPClient,
    injectStore,
    usePermissionCheck,
    useTranslations,
} from '@authup/client-web-kit';
import { VCIcon } from '@vuecs/icon';
import { VCPopover, VCPopoverContent, VCPopoverTrigger } from '@vuecs/overlays';
import { storeToRefs } from 'pinia';
import type { PropType, SlotsType } from 'vue';
import {
    computed,
    defineComponent,
    nextTick,
    ref,
    useId,
    watch,
} from 'vue';
import { defineEntitySocketManager } from '../../utility/entity/socket/index.ts';
import ARealmSwitcherList from './ARealmSwitcherList.vue';
import { saveRecentRealmIds } from './recent.ts';
import type { RealmSwitcherMode, RealmSwitcherSlots } from './types.ts';

// The store's management realm, as a switcher when the session can read
// more than one realm and as a plain label otherwise. Selecting a realm
// sets it on the store and emits `select`.
export default defineComponent({
    components: {
        ARealmSwitcherList,
        VCIcon,
        VCPopover,
        VCPopoverContent,
        VCPopoverTrigger,
    },
    props: {
        mode: {
            type: String as PropType<RealmSwitcherMode>,
            default: 'popover',
            validator: (value: string) => value === 'popover' || value === 'inline',
        },
    },
    emits: { select: (realm: Realm) => !!realm },
    slots: Object as SlotsType<RealmSwitcherSlots>,
    setup(_props, { emit }) {
        const store = injectStore();
        const { realmManagement } = storeToRefs(store);
        const client = injectHTTPClient();

        const canRead = usePermissionCheck({ name: PermissionName.REALM_READ });
        const several = ref(false);

        // Latest wins: a slow read never replaces a newer verdict.
        let generation = 0;

        const probe = async () => {
            const current = ++generation;

            if (!canRead.value) {
                several.value = false;

                return;
            }

            try {
                const response = await client.realm.getMany({ pagination: { limit: 2 } });

                if (current === generation) {
                    several.value = response.data.length > 1;
                }
            } catch {
                // keeps the last verdict
            }
        };

        watch(canRead, probe, { immediate: true });

        // A realm created or deleted while the sidebar stays mounted turns the
        // label into a switcher or back; without realtime the next mount does.
        defineEntitySocketManager({
            type: EntityType.REALM,
            onCreated: probe,
            onDeleted: probe,
        });

        const interactive = computed(() => canRead.value && several.value);

        const open = ref(false);
        const toggle = ref<{ focus: () => void } | null>(null);
        const listId = useId();

        const label = computed(() => (realmManagement.value ?
            realmManagement.value.displayName || realmManagement.value.name :
            ''));

        const translations = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.REALM,
                count: 1,
            },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SWITCH_REALM },
        ]);

        const toggleLabel = computed(() => `${translations.switchRealm}: ${label.value}`);

        const close = () => {
            open.value = false;
        };

        // Escape in the inline list; the popover closes itself and returns
        // the focus on its own
        const dismiss = async () => {
            if (!open.value) {
                return;
            }

            close();

            await nextTick();
            toggle.value?.focus();
        };

        const select = async (realm: Realm) => {
            // the realm left is remembered too: it is the one to switch back to
            saveRecentRealmIds(store.userId, [
                realm.id,
                ...(realmManagement.value ? [realmManagement.value.id] : []),
            ]);
            store.setRealmManagement(realm);
            close();
            emit('select', realm);

            await nextTick();
            toggle.value?.focus();
        };

        return {
            // replaces the theme's panel classes: realm.css styles the panel
            popoverThemeClass: { content: 'a-realm-switcher-popover' },
            close,
            dismiss,
            interactive,
            label,
            listId,
            open,
            realmManagement,
            select,
            toggle,
            toggleLabel,
            translations,
        };
    },
});
</script>
<template>
    <div
        v-if="realmManagement"
        class="a-realm-switcher"
    >
        <div
            v-if="!interactive"
            class="a-realm-switcher-toggle a-realm-switcher-toggle--static"
        >
            <slot
                name="label"
                :realm="realmManagement"
                :caption="translations.realm"
                :label="label"
            >
                <span class="a-realm-switcher-tile"><VCIcon name="fa6-solid:building" /></span>
                <span class="a-realm-switcher-label">
                    <span class="a-realm-switcher-caption">{{ translations.realm }}</span>
                    <span class="a-realm-switcher-name">{{ label }}</span>
                </span>
            </slot>
        </div>

        <template v-else-if="mode === 'inline'">
            <button
                ref="toggle"
                type="button"
                class="a-realm-switcher-toggle"
                :aria-expanded="open ? 'true' : 'false'"
                :aria-controls="listId"
                :aria-label="toggleLabel"
                @click="open = !open"
            >
                <slot
                    name="label"
                    :realm="realmManagement"
                    :caption="translations.realm"
                    :label="label"
                >
                    <span class="a-realm-switcher-tile"><VCIcon name="fa6-solid:building" /></span>
                    <span class="a-realm-switcher-label">
                        <span class="a-realm-switcher-caption">{{ translations.realm }}</span>
                        <span class="a-realm-switcher-name">{{ label }}</span>
                    </span>
                </slot>
                <VCIcon
                    name="fa6-solid:sort"
                    class="a-realm-switcher-chevron"
                />
            </button>
            <ARealmSwitcherList
                v-if="open"
                :id="listId"
                class="a-realm-switcher-inline"
                :current-id="realmManagement.id"
                @select="select"
                @close="dismiss"
            />
        </template>

        <VCPopover
            v-else
            v-model:open="open"
        >
            <VCPopoverTrigger as-child>
                <button
                    ref="toggle"
                    type="button"
                    class="a-realm-switcher-toggle"
                    :aria-label="toggleLabel"
                >
                    <slot
                        name="label"
                        :realm="realmManagement"
                        :caption="translations.realm"
                        :label="label"
                    >
                        <span class="a-realm-switcher-tile"><VCIcon name="fa6-solid:building" /></span>
                        <span class="a-realm-switcher-label">
                            <span class="a-realm-switcher-caption">{{ translations.realm }}</span>
                            <span class="a-realm-switcher-name">{{ label }}</span>
                        </span>
                    </slot>
                    <VCIcon
                        name="fa6-solid:sort"
                        class="a-realm-switcher-chevron"
                    />
                </button>
            </VCPopoverTrigger>
            <VCPopoverContent
                :theme-class="popoverThemeClass"
                side="bottom"
                align="start"
                :side-offset="4"
            >
                <ARealmSwitcherList
                    :current-id="realmManagement.id"
                    @select="select"
                />
            </VCPopoverContent>
        </VCPopover>
    </div>
</template>
