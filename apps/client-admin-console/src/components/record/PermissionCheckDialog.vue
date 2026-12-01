<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import {
    injectHTTPClient,
    useEntityNameSearch,
    useEntityNameTranslator,
    useTranslations,
} from '@authup/client-web-kit';
import { APagination, buildEntitySearchCondition } from '@authup/client-web-components';
import type { Permission } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { VCButton } from '@vuecs/button';
import { VCFormInput } from '@vuecs/forms';
import { VCIcon } from '@vuecs/icon';
import { VCModal, VCModalContent, VCModalTitle } from '@vuecs/overlays';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    ref,
    watch,
} from 'vue';
import { useErrorToast } from '../../composables/error.ts';

const PAGE_LIMIT = 20;

/**
 * Whether the user or client a record shows holds one permission, answered
 * by `POST /permissions/:id/check` for that identity. The permission is
 * named by id, so a realm- or client-owned row is evaluated as itself.
 */
export default defineComponent({
    components: {
        APagination,
        VCButton,
        VCFormInput,
        VCIcon,
        VCModal,
        VCModalContent,
        VCModalTitle,
    },
    props: {
        open: {
            type: Boolean,
            default: false,
        },
        subject: {
            type: String as PropType<'user' | 'client'>,
            required: true,
        },
        subjectId: {
            type: String,
            required: true,
        },
    },
    emits: ['update:open'],
    setup(props, { emit }) {
        const client = injectHTTPClient();
        const errorToast = useErrorToast();
        const translateEntityName = useEntityNameTranslator();
        const searchEntityNames = useEntityNameSearch();

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PERMISSION_CHECK },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PERMISSION_CHECK_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PERMISSION_CHECK_GRANTED },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PERMISSION_CHECK_DENIED },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.CLOSE },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.SEARCH },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.NO_RESULTS },
        ]);

        const term = ref('');
        const options = ref<Permission[]>([]);
        // The verdict per checked permission id, shown in its row.
        const results = ref<Record<string, boolean>>({});
        const busy = ref(false);
        const total = ref(0);
        const offset = ref(0);

        let generation = 0;

        const label = (permission: Permission) => translateEntityName(EntityType.PERMISSION, permission);

        const load = async () => {
            generation += 1;

            const current = generation;

            try {
                const response = await client.permission.getMany({
                    ...(term.value ?
                        {
                            filters: buildEntitySearchCondition(
                                EntityType.PERMISSION,
                                term.value,
                                searchEntityNames(EntityType.PERMISSION, term.value),
                            ),
                        } :
                        {}),
                    sorts: ['name'],
                    pagination: { limit: PAGE_LIMIT, offset: offset.value },
                });

                if (current === generation) {
                    options.value = response.data;
                    total.value = response.meta.total;
                }
            } catch (e) {
                if (current === generation) {
                    await errorToast.show(e);
                }
            }
        };

        const check = async (permission: Permission) => {
            busy.value = true;

            try {
                const response = await client.permission.check(permission.id, { identity: { type: props.subject, id: props.subjectId } });

                results.value = { ...results.value, [permission.id]: response.status === 'success' };
            } catch (e) {
                await errorToast.show(e);
            } finally {
                busy.value = false;
            }
        };

        watch(() => props.open, (open) => {
            if (!open) {
                return;
            }

            term.value = '';
            offset.value = 0;
            results.value = {};
            load();
        }, { immediate: true });

        watch(term, () => {
            offset.value = 0;

            if (props.open) {
                load();
            }
        });

        const paginationMeta = computed(() => ({
            total: total.value,
            pagination: { limit: PAGE_LIMIT, offset: offset.value },
        }));

        const loadPage = (data?: { pagination?: { offset?: number } }) => {
            offset.value = data?.pagination?.offset ?? 0;
            load();
        };

        return {
            busy,
            check,
            close: () => emit('update:open', false),
            label,
            loadPage,
            options,
            paginationMeta,
            total,
            PAGE_LIMIT,
            results,
            term,
            translations,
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
            <VCModalTitle class="mb-1">
                {{ translations.permissionCheck }}
            </VCModalTitle>
            <p class="mb-3 text-sm text-fg-muted">
                {{ translations.permissionCheckHint }}
            </p>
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
                    <button
                        type="button"
                        class="flex w-full cursor-pointer items-center gap-2 rounded px-2 py-1 text-left hover:bg-bg-muted"
                        :data-check-option="option.id"
                        :disabled="busy"
                        @click="check(option)"
                    >
                        <span class="grow">
                            {{ label(option) }}
                            <small
                                v-if="label(option) !== option.name"
                                class="block text-fg-muted"
                            >{{ option.name }}</small>
                        </span>
                        <VCIcon
                            v-if="option.id in results"
                            :name="results[option.id] ? 'fa6-solid:check' : 'fa6-solid:xmark'"
                            :class="results[option.id] ? 'text-success-600' : 'text-error-600'"
                            :data-check-icon="results[option.id] ? 'granted' : 'denied'"
                            :aria-label="results[option.id] ? translations.permissionCheckGranted : translations.permissionCheckDenied"
                            role="img"
                        />
                    </button>
                </li>
                <li
                    v-if="options.length === 0"
                    class="text-fg-muted"
                >
                    {{ translations.noResults }}
                </li>
            </ul>
            <APagination
                v-if="total > PAGE_LIMIT"
                class="mb-3"
                data-check-pagination
                :meta="paginationMeta"
                :load="loadPage"
            />
            <div class="flex justify-end">
                <VCButton
                    size="sm"
                    color="neutral"
                    variant="outline"
                    :label="translations.close"
                    @click="close"
                />
            </div>
        </VCModalContent>
    </VCModal>
</template>
