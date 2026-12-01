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
import { ErrorCode } from '@authup/errors';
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
 * The codes of an evaluation that ran and refused: a permission the subject
 * does not hold fails its binding policy (`permission_evaluation_failed`).
 */
const DENIAL_CODES : unknown[] = [ErrorCode.PERMISSION_EVALUATION_FAILED, ErrorCode.PERMISSION_DENIED];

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
        // The owning client of a client-owned permission, by name: two
        // clients may each own a permission of the same name.
        const owners = ref<Record<string, string>>({});

        let generation = 0;
        // Bumped per opening, so a check outliving its opening leaves a later one alone.
        let opening = 0;

        const label = (permission: Permission) => translateEntityName(EntityType.PERMISSION, permission);

        const loadOwners = async (rows: Permission[]) => {
            const ids = [...new Set(rows.map((row) => row.clientId).filter((id): id is string => !!id))]
                .filter((id) => !(id in owners.value));

            if (ids.length === 0) {
                return;
            }

            try {
                const response = await client.client.getMany({
                    filters: { id: ids },
                    pagination: { limit: ids.length },
                });

                owners.value = {
                    ...owners.value,
                    ...Object.fromEntries(response.data.map((entry) => [entry.id, entry.displayName || entry.name])),
                };
            } catch {
                // an owner name is a hint: without it the row shows the permission alone
            }
        };

        /** Load a page; the shown page moves only once its rows arrived. */
        const load = async (nextOffset = 0) => {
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
                    pagination: { limit: PAGE_LIMIT, offset: nextOffset },
                });

                if (current === generation) {
                    options.value = response.data;
                    total.value = response.meta.total;
                    offset.value = nextOffset;
                    await loadOwners(response.data);
                }
            } catch (e) {
                if (current === generation) {
                    await errorToast.show(e);
                }
            }
        };

        const check = async (permission: Permission) => {
            const current = opening;

            busy.value = true;

            try {
                const response = await client.permission.check(permission.id, { identity: { type: props.subject, id: props.subjectId } });

                if (current !== opening) {
                    return;
                }

                if (response.status === 'success') {
                    results.value = { ...results.value, [permission.id]: true };
                } else if (DENIAL_CODES.includes(response.data?.code)) {
                    results.value = { ...results.value, [permission.id]: false };
                } else {
                    // the check itself failed (an unknown permission, a refused
                    // subject): no verdict, say why
                    await errorToast.show(response.data);
                }
            } catch (e) {
                if (current === opening) {
                    await errorToast.show(e);
                }
            } finally {
                if (current === opening) {
                    busy.value = false;
                }
            }
        };

        watch(() => props.open, (open) => {
            if (!open) {
                return;
            }

            opening += 1;
            busy.value = false;
            term.value = '';
            results.value = {};
            load();
        }, { immediate: true });

        watch(term, () => {
            if (props.open) {
                load();
            }
        });

        const paginationMeta = computed(() => ({
            total: total.value,
            pagination: { limit: PAGE_LIMIT, offset: offset.value },
        }));

        const loadPage = (data?: { pagination?: { offset?: number } }) => load(data?.pagination?.offset ?? 0);

        return {
            busy,
            check,
            close: () => emit('update:open', false),
            label,
            loadPage,
            options,
            owners,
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
                                v-if="label(option) !== option.name || (option.clientId && owners[option.clientId])"
                                class="block text-fg-muted"
                            >
                                <template v-if="label(option) !== option.name">{{ option.name }}</template>
                                <template v-if="option.clientId && owners[option.clientId]">
                                    · {{ owners[option.clientId] }}
                                </template>
                            </small>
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
