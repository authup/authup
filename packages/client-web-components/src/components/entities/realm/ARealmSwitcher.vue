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
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    injectHTTPClient,
    injectStore,
    usePermissionCheck,
    useTranslations,
} from '@authup/client-web-kit';
import { VCButton } from '@vuecs/button';
import { VCIcon } from '@vuecs/icon';
import {
    VCModal,
    VCModalClose,
    VCModalContent,
    VCModalTitle,
    VCModalTrigger,
} from '@vuecs/overlays';
import { storeToRefs } from 'pinia';
import type { SlotsType } from 'vue';
import {
    computed,
    defineComponent,
    ref,
    watch,
} from 'vue';
import { defineEntitySocketManager } from '../../utility/entity/socket/index.ts';
import ARealmSwitcherList from './ARealmSwitcherList.vue';
import { readRecentRealmIds, saveRecentRealmIds } from './recent.ts';
import type { RealmSwitcherSlots } from './types.ts';

// The store's management realm with a Switch button when the session can
// read more than one realm, a plain label otherwise. The button opens a
// dialog: the realms used last, then a search over every readable one.
// Selecting a realm sets it on the store and emits `select`.
export default defineComponent({
    components: {
        ARealmSwitcherList,
        VCButton,
        VCIcon,
        VCModal,
        VCModalClose,
        VCModalContent,
        VCModalTitle,
        VCModalTrigger,
    },
    emits: { select: (realm: Realm) => !!realm },
    slots: Object as SlotsType<RealmSwitcherSlots>,
    setup(_props, { emit }) {
        const store = injectStore();
        const { realmId, realmManagement } = storeToRefs(store);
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

        const labelOf = (realm: { name: string, displayName?: string | null }) => realm.displayName || realm.name;

        const label = computed(() => (realmManagement.value ? labelOf(realmManagement.value) : ''));

        const open = ref(false);
        const recent = ref<Realm[]>([]);

        // Read anew on each opening, as ids: whether a realm still exists and
        // may be read is asked here, and the order is the one remembered.
        // Latest opening wins: a slow read never replaces a newer list.
        let recentGeneration = 0;

        const loadRecent = async () => {
            const current = ++recentGeneration;
            const ids = readRecentRealmIds(store.userId)
                .filter((id) => id !== realmManagement.value?.id);

            if (ids.length === 0) {
                recent.value = [];

                return;
            }

            try {
                const { data } = await client.realm.getMany({ filters: { id: ids } });

                if (current === recentGeneration) {
                    recent.value = ids.flatMap((id) => data.filter((realm) => realm.id === id));
                }
            } catch {
                // a shortcut only: the list below has every realm
                if (current === recentGeneration) {
                    recent.value = [];
                }
            }
        };

        watch(open, (value) => {
            if (value) {
                void loadRecent();
            }
        });

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SWITCH_REALM },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.REALM_MANAGING },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.REALM_RECENT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.REALM_SWITCH },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.CLOSE },
        ]);

        const toggleLabel = computed(() => `${translations.switchRealm}: ${label.value}`);

        const select = (realm: Realm) => {
            // the realm left is remembered too: it is the one to switch back to
            saveRecentRealmIds(store.userId, [
                realm.id,
                ...(realmManagement.value ? [realmManagement.value.id] : []),
            ]);
            store.setRealmManagement(realm);
            recentGeneration += 1;
            open.value = false;
            emit('select', realm);
        };

        // the list focuses its search once it renders; the dialog would
        // otherwise focus its close button first
        const keepSearchFocus = (event: { preventDefault: () => void }) => event.preventDefault();

        return {
            interactive,
            keepSearchFocus,
            label,
            labelOf,
            open,
            realmId,
            realmManagement,
            recent,
            select,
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
        <div class="a-realm-switcher-label">
            <slot
                name="label"
                :realm="realmManagement"
                :caption="translations.realmManaging"
                :label="label"
            >
                <span class="a-realm-switcher-caption">{{ translations.realmManaging }}</span>
                <span class="a-realm-switcher-name">{{ label }}</span>
            </slot>
        </div>

        <VCModal
            v-if="interactive"
            v-model:open="open"
        >
            <VCModalTrigger as-child>
                <VCButton
                    size="xs"
                    color="neutral"
                    variant="outline"
                    class="a-realm-switcher-toggle"
                    aria-haspopup="dialog"
                    :aria-label="toggleLabel"
                >
                    <template #leading>
                        <VCIcon name="fa6-solid:right-left" />
                    </template>
                    {{ translations.realmSwitch }}
                </VCButton>
            </VCModalTrigger>
            <VCModalContent
                class="a-realm-switcher-dialog"
                @open-auto-focus="keepSearchFocus"
            >
                <div class="a-realm-switcher-dialog-header">
                    <VCModalTitle>{{ translations.switchRealm }}</VCModalTitle>
                    <VCModalClose
                        icon
                        :aria-label="translations.close"
                    >
                        <VCIcon name="fa6-solid:xmark" />
                    </VCModalClose>
                </div>
                <div
                    v-if="recent.length > 0"
                    class="a-realm-switcher-recent"
                >
                    <div class="a-realm-switcher-recent-caption">
                        {{ translations.realmRecent }}
                    </div>
                    <div class="a-realm-switcher-recent-items">
                        <VCButton
                            v-for="realm in recent"
                            :key="realm.id"
                            size="sm"
                            color="neutral"
                            variant="outline"
                            class="a-realm-switcher-recent-item"
                            @click="select(realm)"
                        >
                            {{ labelOf(realm) }}
                        </VCButton>
                    </div>
                </div>
                <ARealmSwitcherList
                    :current-id="realmManagement.id"
                    :own-id="realmId"
                    @select="select"
                />
            </VCModalContent>
        </VCModal>
    </div>
</template>
