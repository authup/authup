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
import { buildEntitySearchCondition } from '@authup/client-web-components';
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
    defineComponent,
    ref,
    watch,
} from 'vue';
import { useErrorToast } from '../../composables/error.ts';

const PAGE_LIMIT = 20;

type CheckResult = {
    granted: boolean,
};

/**
 * Whether the user or client a record shows holds one permission, answered
 * by `POST /permissions/:id/check` for that identity. The permission is
 * named by id, so a realm- or client-owned row is evaluated as itself.
 */
export default defineComponent({
    components: {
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
        const result = ref<CheckResult>();
        const busy = ref(false);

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
                    pagination: { limit: PAGE_LIMIT },
                });

                if (current === generation) {
                    options.value = response.data;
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

                result.value = { granted: response.status === 'success' };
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
            result.value = undefined;
            load();
        }, { immediate: true });

        watch(term, () => {
            if (props.open) {
                load();
            }
        });

        return {
            busy,
            check,
            close: () => emit('update:open', false),
            label,
            options,
            result,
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
            <ul class="mb-3 max-h-80 overflow-y-auto">
                <li
                    v-for="option in options"
                    :key="option.id"
                >
                    <button
                        type="button"
                        class="w-full cursor-pointer rounded px-2 py-1 text-left hover:bg-bg-muted"
                        :data-check-option="option.id"
                        :disabled="busy"
                        @click="check(option)"
                    >
                        {{ label(option) }}
                        <small
                            v-if="label(option) !== option.name"
                            class="block text-fg-muted"
                        >{{ option.name }}</small>
                    </button>
                </li>
                <li
                    v-if="options.length === 0"
                    class="text-fg-muted"
                >
                    {{ translations.noResults }}
                </li>
            </ul>
            <div
                v-if="result"
                class="mb-3 rounded border px-3 py-2"
                :class="result.granted ? 'border-success-600 text-success-600' : 'border-error-600 text-error-600'"
                data-check-result
                role="status"
            >
                <VCIcon
                    :name="result.granted ? 'fa6-solid:check' : 'fa6-solid:xmark'"
                    :data-check-icon="result.granted ? 'granted' : 'denied'"
                    class="me-1"
                />
                {{ result.granted ? translations.permissionCheckGranted : translations.permissionCheckDenied }}
            </div>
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
