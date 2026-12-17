<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import type { Realm } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { defineQuery } from '@rapiq/core';
import type { PropType, SlotsType } from 'vue';
import {
    computed,
    defineComponent,
    onBeforeUnmount,
    onMounted,
    ref,
    watch,
} from 'vue';
import {
    TranslatorTranslationCommonKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { VCAlert, VCEmptyState } from '@vuecs/elements';
import { VCIcon } from '@vuecs/icon';
import { injectHTTPClient, useTranslations } from '@authup/client-web-kit';
import { buildEntitySearchCondition } from '../../utility/entity/collection/utils/search.ts';
import type { RealmPickerLayout, RealmPickerSlots } from './types.ts';

const LIMIT = 100;
const SEARCH_DELAY = 250;

export default defineComponent({
    components: {
        VCAlert,
        VCEmptyState,
        VCIcon,
    },
    props: {
        // `grid` renders one tile per realm, `list` one row per realm with
        // its description.
        layout: {
            type: String as PropType<RealmPickerLayout>,
            default: 'grid',
            validator: (value: string) => value === 'grid' || value === 'list',
        },
        // When exactly one realm is available, emit `select` for it
        // immediately instead of rendering a single-tile chooser. Lets the
        // common single-realm deployment skip the picker entirely.
        autoSelectSingle: {
            type: Boolean,
            default: true,
        },
        // Reveal the filter input only once the realm count crosses this
        // threshold — small deployments stay clutter-free.
        searchThreshold: {
            type: Number,
            default: 8,
        },
        // Search on the server (debounced, name and display name) instead
        // of filtering the one page loaded, for more realms than it holds.
        remoteSearch: {
            type: Boolean,
            default: false,
        },
        // Keep this realm first, whatever the sort or the search.
        pinnedId: {
            type: String,
            default: undefined,
        },
        // List these realms next, in the order given, while no term is
        // entered. One that can not be read is left out.
        recentIds: {
            type: Array as PropType<string[]>,
            default: () => [],
        },
        // Focus the search input once it renders.
        focusSearch: {
            type: Boolean,
            default: false,
        },
    },
    emits: ['select'],
    slots: Object as SlotsType<RealmPickerSlots>,
    setup(props, { emit }) {
        const client = injectHTTPClient();

        const translations = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.SEARCH,
            },
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.NO_RESULTS,
            },
        ]);

        const items = ref<Realm[]>([]);
        // realms the unfiltered read reported: decides whether to search
        const total = ref(0);
        const pinned = ref<Realm | null>(null);
        const recent = ref<Realm[]>([]);
        const searchInput = ref<{ focus: () => void } | null>(null);
        const busy = ref(false);
        // False until the first load settles. The SSR pass and the first
        // hydration frame run before onMounted's load(), so without this
        // gate the grid would paint the "no results" empty state (with its
        // still-unresolved translation fallback) instead of the skeleton.
        const loaded = ref(false);
        const error = ref<string | null>(null);
        const search = ref('');

        // Kept true from the single-realm auto-select until the browser
        // navigates away, so the skeleton stays up instead of flashing the
        // lone tile for a frame.
        const redirecting = ref(false);

        // Latest wins: a slow response for an older term never replaces the
        // matches of a newer one.
        let generation = 0;

        let pinGeneration = 0;

        const pin = async (candidates: Realm[]) => {
            const current = ++pinGeneration;
            const id = props.pinnedId;

            if (!id) {
                pinned.value = null;

                return;
            }

            const match = candidates.find((realm) => realm.id === id);

            if (match) {
                pinned.value = match;

                return;
            }

            if (pinned.value?.id === id) {
                return;
            }

            pinned.value = null;

            // beyond the page the list reads: fetched on its own
            try {
                const { data } = await client.realm.getOne(id);

                if (current === pinGeneration) {
                    pinned.value = data;
                }
            } catch {
                // listed unpinned
            }
        };

        watch(() => props.pinnedId, () => pin(items.value));

        // The recent realms, those beyond the page the list reads fetched on
        // their own; a failed read leaves them out.
        const readRecent = async (candidates: Realm[]) : Promise<Realm[]> => {
            const byId = new Map(candidates.map((realm) => [realm.id, realm]));
            const missing = props.recentIds.filter((id) => !byId.has(id));

            if (missing.length > 0) {
                try {
                    const { data } = await client.realm.getMany(defineQuery<Realm>({
                        filters: { id: missing },
                        pagination: { limit: missing.length },
                    }));

                    data.forEach((realm) => byId.set(realm.id, realm));
                } catch {
                    // listed without them
                }
            }

            return props.recentIds
                .map((id) => byId.get(id))
                .filter((realm) => !!realm);
        };

        const load = async (term = '') => {
            const current = ++generation;

            busy.value = true;
            error.value = null;

            try {
                const response = await client.realm.getMany(defineQuery<Realm>({
                    ...(term ? { filters: buildEntitySearchCondition(EntityType.REALM, term) } : {}),
                    sorts: { name: 'ASC' },
                    pagination: { limit: LIMIT },
                }));

                if (current !== generation) {
                    return;
                }

                items.value = response.data;

                if (!term) {
                    total.value = response.meta?.total ?? response.data.length;
                }

                const [recentRealms] = await Promise.all([
                    term ? [] : readRecent(response.data),
                    pin(response.data),
                ]);

                if (current !== generation) {
                    return;
                }

                if (!term) {
                    recent.value = recentRealms;
                }

                if (!term && props.autoSelectSingle && items.value.length === 1) {
                    redirecting.value = true;
                    emit('select', items.value[0]);
                }
            } catch (e) {
                if (current === generation) {
                    error.value = e instanceof Error ? e.message : 'The realms could not be loaded.';
                }
            } finally {
                if (current === generation) {
                    busy.value = false;
                    loaded.value = true;
                }
            }
        };

        let timer : ReturnType<typeof setTimeout> | undefined;

        watch(search, (value) => {
            if (!props.remoteSearch) {
                return;
            }

            clearTimeout(timer);
            timer = setTimeout(() => load(value.trim()), SEARCH_DELAY);
        });

        onBeforeUnmount(() => clearTimeout(timer));

        if (props.focusSearch) {
            watch(searchInput, (el) => el?.focus());
        }

        onMounted(() => load());

        const searching = computed(() => search.value.trim().length > 0);

        const showSearch = computed(() => searching.value || Math.max(total.value, items.value.length) > props.searchThreshold);

        const matched = computed(() => {
            const term = search.value.trim().toLowerCase();

            // the server already matched the term
            if (!term || props.remoteSearch) {
                return items.value;
            }

            return items.value.filter((realm) => {
                const haystack = `${realm.displayName || ''} ${realm.name || ''}`.toLowerCase();

                return haystack.includes(term);
            });
        });

        const filtered = computed(() => {
            const first = pinned.value ? [pinned.value] : [];
            const next = searching.value ? [] : recent.value.filter((realm) => realm.id !== pinned.value?.id);
            const leading = new Set([...first, ...next].map((realm) => realm.id));

            return [...first, ...next, ...matched.value.filter((realm) => !leading.has(realm.id))];
        });

        const labelFor = (realm: Realm) => realm.displayName || realm.name;

        // Show the technical name beneath the label only when a display
        // name shadows it — otherwise the tile would repeat itself.
        const slugFor = (realm: Realm) => (
            realm.displayName && realm.displayName !== realm.name ?
                realm.name :
                null
        );

        const handleSelect = (realm: Realm) => {
            emit('select', realm);
        };

        const containerClass = computed(() => (props.layout === 'list' ? 'a-realm-list' : 'a-realm-grid'));
        const itemClass = computed(() => (props.layout === 'list' ? 'a-realm-list-item' : 'a-realm-grid-item'));

        // Recovery hatch for the auto-select path: if the parent's redirect
        // glue fails (e.g. PKCE crypto unavailable on an insecure origin) it
        // can call this to drop the skeleton and re-show the tiles instead of
        // stranding the user. Exposed via template ref.
        const reset = () => {
            redirecting.value = false;
        };

        return {
            items,
            busy,
            loaded,
            error,
            search,
            redirecting,
            showSearch,
            searching,
            searchInput,
            filtered,
            translations,
            labelFor,
            slugFor,
            handleSelect,
            containerClass,
            itemClass,
            reset,
        };
    },
});
</script>
<template>
    <div class="a-realm-select">
        <VCAlert
            v-if="error"
            color="error"
            variant="soft"
            class="a-realm-select-alert"
        >
            {{ error }}
        </VCAlert>

        <div
            v-if="!loaded || redirecting"
            :class="containerClass"
            aria-hidden="true"
        >
            <div
                v-for="n in 6"
                :key="n"
                :class="[itemClass, `${itemClass}--skeleton`]"
            />
        </div>

        <template v-else>
            <div
                v-if="showSearch"
                class="a-realm-search"
            >
                <VCIcon
                    name="fa6-solid:magnifying-glass"
                    class="a-realm-search-icon"
                />
                <input
                    ref="searchInput"
                    v-model="search"
                    type="text"
                    class="a-realm-search-input"
                    :placeholder="translations.search"
                >
            </div>

            <VCEmptyState
                v-if="filtered.length === 0 && searching"
                variant="noResults"
                :title="translations.noResults"
                @action="search = ''"
            >
                <template #icon>
                    <VCIcon name="fa6-solid:folder-open" />
                </template>
            </VCEmptyState>

            <VCEmptyState
                v-else-if="filtered.length === 0"
                :description="translations.noResults"
            >
                <template #icon>
                    <VCIcon name="fa6-solid:folder-open" />
                </template>
            </VCEmptyState>

            <div
                v-else
                :class="containerClass"
            >
                <template
                    v-for="realm in filtered"
                    :key="realm.id"
                >
                    <slot
                        name="item"
                        :realm="realm"
                        :select="() => handleSelect(realm)"
                    >
                        <button
                            type="button"
                            :class="itemClass"
                            @click.prevent="handleSelect(realm)"
                        >
                            <span :class="`${itemClass}-name`">
                                {{ labelFor(realm) }}
                            </span>
                            <span
                                v-if="slugFor(realm)"
                                :class="`${itemClass}-slug`"
                            >
                                {{ slugFor(realm) }}
                            </span>
                            <span
                                v-if="layout === 'list' && realm.description"
                                class="a-realm-list-item-description"
                            >
                                {{ realm.description }}
                            </span>
                        </button>
                    </slot>
                </template>
            </div>
        </template>
    </div>
</template>
