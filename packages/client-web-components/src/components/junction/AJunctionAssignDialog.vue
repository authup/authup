<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
// Upstream: tada5hi/vuecs#1825, #1833, #1835 (local view until @vuecs/assignments can bind its search and page)
import {
    injectHTTPClient,
    useEntityNameSearch,
    useEntityNameTranslator,
    useTranslations,
} from '@authup/client-web-kit';
import { pickEntityAPI } from '@authup/core-http-kit';
import type { EntityTypeMap } from '@authup/core-kit';
import { normalizeError } from '@authup/errors';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { VCButton } from '@vuecs/button';
import { VCFormInput, VCFormSwitch } from '@vuecs/forms';
import { VCModal, VCModalContent, VCModalTitle } from '@vuecs/overlays';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    ref,
    watch,
} from 'vue';
import { composeFilters } from '../../composables/filter-condition/index.ts';
import { APermissionPolicyBindingButton } from '../entities/permission-policy-binding/index.ts';
import { buildEntitySearchCondition } from '../utility/entity/collection/utils/search.ts';
import { APagination } from '../utility/pagination/index.ts';
import type { JunctionDefinition } from './types.ts';

type Option = {
    id: string,
    name: string,
    displayName?: string | null,
    builtIn?: boolean | null,
};

const PAGE_LIMIT = 20;

export default defineComponent({
    components: {
        APagination,
        APermissionPolicyBindingButton,
        VCButton,
        VCFormInput,
        VCFormSwitch,
        VCModal,
        VCModalContent,
        VCModalTitle,
    },
    props: {
        open: {
            type: Boolean,
            default: false,
        },
        definition: {
            type: Object as PropType<JunctionDefinition>,
            required: true,
        },
        ownerId: {
            type: String,
            required: true,
        },
    },
    emits: ['update:open', 'assigned', 'failed'],
    setup(props, { emit }) {
        const client = injectHTTPClient();
        const translateEntityName = useEntityNameTranslator();
        const searchEntityNames = useEntityNameSearch();

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.ASSIGN },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.CLOSE },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.ASSIGNED },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.SEARCH },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.NO_RESULTS },
        ]);

        const total = ref(0);
        const offset = ref(0);
        const term = ref('');
        const options = ref<Option[]>([]);
        const assigned = ref<string[]>([]);
        const selected = ref<string[]>([]);
        const busy = ref(false);

        let generation = 0;
        // Bumped per opening, so a confirm outliving its opening leaves a later one alone.
        let opening = 0;

        const targetAPI = () => pickEntityAPI(client, props.definition.target as keyof EntityTypeMap);
        const junctionAPI = () => pickEntityAPI(client, props.definition.junction as keyof EntityTypeMap);

        const loadAssigned = async (ids: string[]) => {
            const api = junctionAPI();

            if (!api?.getMany || ids.length === 0) {
                return [];
            }

            const response = await api.getMany({
                filters: {
                    [props.definition.ownerKey]: props.ownerId,
                    [props.definition.targetKey]: ids,
                },
                pagination: { limit: ids.length },
            });

            return (response.data as Record<string, string>[]).map((row) => row[props.definition.targetKey]);
        };

        /** Load a page; the shown page moves only once its rows arrived. */
        const load = async (nextOffset = 0) => {
            const api = targetAPI();

            if (!api?.getMany) {
                return;
            }

            generation += 1;

            const current = generation;

            const search = term.value ?
                buildEntitySearchCondition(
                    props.definition.target,
                    term.value,
                    searchEntityNames(props.definition.target, term.value),
                ) :
                undefined;

            const filters = composeFilters(props.definition.targetFilters, [search]);

            try {
                const response = await api.getMany({
                    filters,
                    sorts: ['name'],
                    pagination: { limit: PAGE_LIMIT, offset: nextOffset },
                });

                const rows = response.data as Option[];
                const ids = await loadAssigned(rows.map((row) => row.id));

                if (current !== generation) {
                    return;
                }

                options.value = rows;
                assigned.value = ids;
                total.value = response.meta.total;
                offset.value = nextOffset;
                selected.value = selected.value.filter((id) => !ids.includes(id));
            } catch (e) {
                if (current !== generation) {
                    return;
                }

                emit('failed', normalizeError(e));
            }
        };

        const close = () => {
            emit('update:open', false);
        };

        watch(() => props.open, (open) => {
            if (!open) {
                return;
            }

            opening += 1;
            busy.value = false;
            term.value = '';
            selected.value = [];
            load();
        }, { immediate: true });

        watch(term, () => load());

        const paginationMeta = computed(() => ({
            total: total.value,
            pagination: { limit: PAGE_LIMIT, offset: offset.value },
        }));

        const loadPage = (data?: { pagination?: { offset?: number } }) => load(data?.pagination?.offset ?? 0);

        const toggle = (id: string, checked: boolean) => {
            selected.value = checked ?
                [...selected.value, id] :
                selected.value.filter((item) => item !== id);
        };

        const confirm = async () => {
            const api = junctionAPI();

            if (!api?.create || busy.value || withBinding.value) {
                return;
            }

            const started = opening;
            const isCurrent = () => started === opening;

            busy.value = true;

            try {
                for (const id of [...selected.value]) {
                    await api.create({
                        [props.definition.ownerKey]: props.ownerId,
                        [props.definition.targetKey]: id,
                    });

                    // A retry replays only the failed and unattempted ids.
                    if (isCurrent()) {
                        selected.value = selected.value.filter((item) => item !== id);
                    }
                }

                emit('assigned');

                if (isCurrent()) {
                    close();
                }
            } catch (e) {
                emit('failed', normalizeError(e));
                emit('assigned');

                if (isCurrent()) {
                    await load();
                }
            } finally {
                if (isCurrent()) {
                    busy.value = false;
                }
            }
        };

        // A permission junction is created WITH its policy and realm scope, so
        // the grant never exists unnarrowed. The binding control is then the
        // only create path: a second, plain create of the same option could
        // race it and leave a grant without its policy.
        const withBinding = computed(() => props.definition.rowAction === 'policyBinding');

        // One template per option id, kept across renders and reloads: the
        // control resets its staged choice on a new template.
        const templateCache = new Map<string, Record<string, string>>();
        const bindingTemplate = (id: string) => {
            let template = templateCache.get(id);

            if (!template) {
                template = {
                    [props.definition.ownerKey]: props.ownerId,
                    [props.definition.targetKey]: id,
                };
                templateCache.set(id, template);
            }

            return template;
        };

        const handleBindingCreated = (id: string) => {
            assigned.value = [...assigned.value, id];
            emit('assigned');
            // Supersedes an assignment read still in flight, which predates
            // the create and would otherwise mark the option unassigned again.
            load();
        };

        const handleBindingFailed = (e: Error) => {
            emit('failed', e);
        };

        // The whole row, `builtIn` included: a built-in row shows its catalog label.
        const optionLabel = (option: Option) => translateEntityName(props.definition.target, option);

        return {
            assigned,
            bindingTemplate,
            busy,
            handleBindingCreated,
            handleBindingFailed,
            canConfirm: computed(() => selected.value.length > 0 && !busy.value),
            close,
            confirm,
            optionLabel,
            options,
            selected,
            term,
            toggle,
            loadPage,
            paginationMeta,
            total,
            PAGE_LIMIT,
            translations,
            withBinding,
        };
    },
});
</script>
<template>
    <VCModal
        :open="open"
        @update:open="$emit('update:open', $event)"
    >
        <VCModalContent>
            <VCModalTitle class="mb-3">
                {{ translations.assign }}
            </VCModalTitle>
            <VCFormInput
                v-model="term"
                type="search"
                class="mb-3"
                :aria-label="translations.search"
                :placeholder="translations.search"
            />
            <ul class="mb-3 max-h-80 overflow-y-auto pe-3">
                <li
                    v-for="option in options"
                    :key="option.id"
                >
                    <div
                        v-if="withBinding"
                        class="flex items-center gap-2 py-1"
                    >
                        <span class="grow">
                            {{ optionLabel(option) }}
                            <small
                                v-if="optionLabel(option) !== option.name"
                                class="block text-fg-muted"
                            >{{ option.name }}</small>
                        </span>
                        <small
                            v-if="assigned.includes(option.id)"
                            data-assign-assigned
                            class="text-fg-muted"
                        >{{ translations.assigned }}</small>
                        <APermissionPolicyBindingButton
                            v-else
                            data-assign-binding
                            :entity-type="definition.junction"
                            :entity="bindingTemplate(option.id)"
                            @created="handleBindingCreated(option.id)"
                            @failed="handleBindingFailed"
                        />
                    </div>
                    <div
                        v-else
                        class="flex items-center gap-2"
                    >
                        <label
                            class="flex grow items-center gap-2 py-1"
                            :class="assigned.includes(option.id) ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'"
                        >
                            <VCFormSwitch
                                :data-assign-option="option.id"
                                :label="false"
                                :disabled="assigned.includes(option.id)"
                                :model-value="assigned.includes(option.id) || selected.includes(option.id)"
                                @update:model-value="toggle(option.id, !!$event)"
                            />
                            <span>
                                {{ optionLabel(option) }}
                                <small
                                    v-if="optionLabel(option) !== option.name"
                                    class="block text-fg-muted"
                                >{{ option.name }}</small>
                            </span>
                        </label>
                    </div>
                </li>
                <li v-if="options.length === 0">
                    {{ translations.noResults }}
                </li>
            </ul>
            <APagination
                v-if="total > PAGE_LIMIT"
                class="mb-3"
                data-assign-pagination
                :meta="paginationMeta"
                :load="loadPage"
            />
            <div class="flex justify-end gap-2">
                <VCButton
                    type="button"
                    size="sm"
                    color="neutral"
                    :label="translations.close"
                    @click="close"
                />
                <VCButton
                    v-if="!withBinding"
                    type="button"
                    data-assign-confirm
                    size="sm"
                    color="primary"
                    :disabled="!canConfirm"
                    :label="translations.assign"
                    @click="confirm"
                />
            </div>
        </VCModalContent>
    </VCModal>
</template>
