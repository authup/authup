<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { BuiltInPolicyType } from '@authup/access';
import {
    injectHTTPClient,
    useEntityNameSearch,
    useEntityNameTranslator,
    useTranslations,
} from '@authup/client-web-kit';
import type { Permission, PermissionPolicy } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { AuthupError, ErrorCode, normalizeError } from '@authup/errors';
import type { AuthupErrorOptions } from '@authup/errors';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { VCButton } from '@vuecs/button';
import { VCFormInput, VCFormTextarea } from '@vuecs/forms';
import { VCIcon } from '@vuecs/icon';
import { VCModal, VCModalContent, VCModalTitle } from '@vuecs/overlays';
import type { ICondition, SchemaDescription } from '@rapiq/core';
import { and, inArray } from '@rapiq/core';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    ref,
    watch,
} from 'vue';
import { buildEntitySearchCondition } from '../../utility/entity/collection/utils/search.ts';
import { usePolicyTypes } from '../policy/composables.ts';
import APolicyDataForm from '../policy/data/APolicyDataForm.vue';
import { buildPolicyDataFields, collectPolicyDataKeys, collectPolicyDataRecordReads } from '../policy/data/helpers.ts';
import type { PolicyDataField, PolicyDataTreeNode } from '../policy/data/types.ts';
import { APagination } from '../../utility/pagination/index.ts';

const PAGE_LIMIT = 20;
// the most bindings one page of the permission-policy route answers
const POLICY_PAGE_LIMIT = 50;

/**
 * The codes of an evaluation that ran and refused: a permission the subject
 * does not hold fails its binding policy (`permission_evaluation_failed`).
 */
const DENIAL_CODES : unknown[] = [ErrorCode.PERMISSION_EVALUATION_FAILED, ErrorCode.PERMISSION_DENIED];

type Verdict = {
    granted: boolean,
    message?: string,
};

/**
 * The error a check answered instead of a verdict, as the server serialized
 * it: the body's own keys stay on the error, so a host translates it with its
 * issues and message placeholders like any refused request.
 */
function toCheckError(body: Record<string, unknown> | undefined) : AuthupError {
    const error = new AuthupError({
        code: typeof body?.code === 'string' ? body.code : undefined,
        message: typeof body?.message === 'string' ? body.message : undefined,
        issues: Array.isArray(body?.issues) ? body.issues as AuthupErrorOptions['issues'] : undefined,
    });

    for (const [key, value] of Object.entries(body ?? {})) {
        if (!(key in error)) {
            (error as AuthupError & Record<string, unknown>)[key] = value;
        }
    }

    return error;
}

/** The typed policy data: an empty field is no data, anything but a JSON object is refused. */
function parsePolicyData(text: string) : Record<string, unknown> | undefined {
    if (!text.trim()) {
        return {};
    }

    try {
        const value : unknown = JSON.parse(text);

        if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
            return value as Record<string, unknown>;
        }
    } catch {
        // not JSON
    }

    return undefined;
}

/**
 * Whether the user or client a record shows holds one permission, answered
 * by `POST /permissions/:id/check` for that identity. The permission is
 * named by id, so a realm- or client-owned row is evaluated as itself. Only
 * the permissions the identity can be granted are listed: its realm's and
 * the global ones, and for a client its own and the unowned ones. The
 * selected permission's own policy trees decide the generated data fields;
 * the raw JSON is merged over them. Typed policy data never names the
 * identity (the record does) nor the binding (the server ignores one).
 */
export default defineComponent({
    components: {
        APagination,
        APolicyDataForm,
        VCButton,
        VCFormInput,
        VCFormTextarea,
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
        subjectRealmId: {
            type: String as PropType<string | null>,
            default: null,
        },
    },
    emits: ['update:open', 'failed'],
    setup(props, { emit }) {
        const client = injectHTTPClient();
        const translateEntityName = useEntityNameTranslator();
        const searchEntityNames = useEntityNameSearch();

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PERMISSION_CHECK },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PERMISSION_CHECK_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PERMISSION_CHECK_GRANTED },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PERMISSION_CHECK_DENIED },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PERMISSION_CHECK_DATA },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PERMISSION_CHECK_DATA_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PERMISSION_CHECK_DATA_FIELDS_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PERMISSION_CHECK_DATA_INVALID },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.CLOSE },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.SEARCH },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.NO_RESULTS },
        ]);

        const term = ref('');
        // The term the last load asked for, so resetting it on reopen loads once.
        let queried : string | undefined;
        const options = ref<Permission[]>([]);
        const selected = ref<Permission | undefined>();
        const data = ref('');
        // the generated fields' data, `null` while one does not parse
        const generated = ref<Record<string, unknown> | null>({});
        const fields = ref<PolicyDataField[]>([]);
        const policyTypes = usePolicyTypes();
        const parsed = computed(() => {
            const raw = parsePolicyData(data.value);

            return raw && generated.value ? { ...generated.value, ...raw } : undefined;
        });
        // The verdict per checked permission id, shown in its row.
        const results = ref<Record<string, Verdict>>({});
        const busy = ref(false);
        const total = ref(0);
        const offset = ref(0);
        // The owning client of a client-owned permission, by name: two
        // clients may each own a permission of the same name.
        const owners = ref<Record<string, string>>({});

        // the schema descriptions, read once per dialog for the record's field types
        let schemas : Promise<SchemaDescription[]> | undefined;

        let generation = 0;
        let selecting = 0;

        /** The data fields of the permission's own policy trees; none when they cannot be read. */
        const loadFields = async (permission: Permission) => {
            selecting += 1;

            const current = selecting;

            fields.value = [];
            generated.value = {};

            try {
                const readJunctions = async () => {
                    const output : PermissionPolicy[] = [];

                    for (;;) {
                        const response = await client.permissionPolicy.getMany({
                            filters: { permissionId: permission.id },
                            sorts: ['id'],
                            pagination: { limit: POLICY_PAGE_LIMIT, offset: output.length },
                        });

                        output.push(...response.data);

                        if (response.data.length === 0 || output.length >= response.meta.total) {
                            return output;
                        }
                    }
                };

                const [junctions] = await Promise.all([
                    readJunctions(),
                    policyTypes.load(),
                ]);

                const trees = await Promise.all(junctions.map(
                    (junction) => client.policy.getOneExpanded(junction.policyId).then((response) => response.data),
                ));

                const reads = collectPolicyDataRecordReads(trees as PolicyDataTreeNode[]);

                let types : SchemaDescription['types'] = null;

                if (reads.resource) {
                    try {
                        schemas ??= client.schema.getMany().then((response) => response.data);

                        const schema = (await schemas).find((entry) => entry.name === reads.resource);

                        types = schema ? schema.types : null;
                    } catch {
                        // an untyped record key is entered as JSON
                        schemas = undefined;
                    }
                }

                if (current === selecting) {
                    fields.value = buildPolicyDataFields(collectPolicyDataKeys(
                        trees as PolicyDataTreeNode[],
                        policyTypes.data.value ?? [],
                    ), { record: { keys: reads.keys, types } });
                }
            } catch {
                // the fields are a help: without them the JSON field remains
            }
        };
        // Bumped per opening and per policy-data edit, so a check outliving its input leaves a later one alone.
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

        /** The permissions the subject can be granted, narrowed by the search term. */
        const buildFilters = () : ICondition => {
            const conditions : ICondition[] = [inArray('realmId', [props.subjectRealmId, null])];

            if (props.subject === 'client') {
                conditions.push(inArray('clientId', [props.subjectId, null]));
            }

            if (term.value) {
                conditions.push(buildEntitySearchCondition(
                    EntityType.PERMISSION,
                    term.value,
                    searchEntityNames(EntityType.PERMISSION, term.value),
                ));
            }

            return and(...conditions);
        };

        /** Load a page; the shown page moves only once its rows arrived. */
        const load = async (nextOffset = 0) => {
            generation += 1;
            queried = term.value;

            const current = generation;

            try {
                const response = await client.permission.getMany({
                    filters: buildFilters(),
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
                    emit('failed', normalizeError(e));
                }
            }
        };

        const canCheck = computed(() => !!selected.value && !!parsed.value && !busy.value);

        const check = async () => {
            const permission = selected.value;
            const payload = parsed.value;

            if (!permission || !payload || busy.value) {
                return;
            }

            const current = opening;

            busy.value = true;

            const body : Record<string, unknown> = { ...payload };

            delete body[BuiltInPolicyType.PERMISSION_BINDING];
            body[BuiltInPolicyType.IDENTITY] = { type: props.subject, id: props.subjectId };

            try {
                const response = await client.permission.check(permission.id, body);

                if (current !== opening) {
                    return;
                }

                if (response.status === 'success') {
                    results.value = { ...results.value, [permission.id]: { granted: true } };
                } else if (DENIAL_CODES.includes(response.data?.code)) {
                    results.value = {
                        ...results.value,
                        [permission.id]: { granted: false, message: response.data?.message },
                    };
                } else {
                    // the check itself failed (an unknown permission, a refused
                    // subject): no verdict, say why
                    emit('failed', toCheckError(response.data));
                }
            } catch (e) {
                if (current === opening) {
                    emit('failed', normalizeError(e));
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
            selected.value = undefined;
            data.value = '';
            selecting += 1;
            fields.value = [];
            generated.value = {};
            results.value = {};
            load();
        }, { immediate: true });

        // a verdict belongs to the data it was checked with
        watch(() => `${data.value}\0${JSON.stringify(generated.value)}`, () => {
            opening += 1;
            busy.value = false;
            results.value = {};
        });

        watch(term, (value) => {
            if (value !== queried && props.open) {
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
            canCheck,
            fields,
            setGenerated: (value: Record<string, unknown> | null) => {
                generated.value = value;
            },
            check,
            data,
            dataInvalid: computed(() => !parsePolicyData(data.value)),
            close: () => emit('update:open', false),
            label,
            loadPage,
            options,
            owners,
            paginationMeta,
            total,
            PAGE_LIMIT,
            results,
            select: (permission: Permission) => {
                if (!(selected.value?.id !== permission.id)) {
                    return;
                }

                selected.value = permission;
                loadFields(permission);
            },
            selected,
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
                        class="flex w-full cursor-pointer items-center gap-2 rounded px-2 py-1 text-left hover:bg-bg-muted aria-pressed:bg-bg-muted"
                        :data-check-option="option.id"
                        :aria-pressed="selected?.id === option.id"
                        @click="select(option)"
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
                            <small
                                v-if="results[option.id]?.message"
                                class="block text-error-600"
                            >{{ results[option.id].message }}</small>
                        </span>
                        <VCIcon
                            v-if="option.id in results"
                            :name="results[option.id].granted ? 'fa6-solid:check' : 'fa6-solid:xmark'"
                            :class="results[option.id].granted ? 'text-success-600' : 'text-error-600'"
                            :data-check-icon="results[option.id].granted ? 'granted' : 'denied'"
                            :aria-label="results[option.id].granted ? translations.permissionCheckGranted : translations.permissionCheckDenied"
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
            <div
                v-if="fields.length > 0"
                class="mb-3"
                data-check-data-fields
            >
                <APolicyDataForm
                    :key="selected?.id"
                    :fields="fields"
                    @changed="setGenerated"
                />
                <p class="mt-1 text-sm text-fg-muted">
                    {{ translations.permissionCheckDataFieldsHint }}
                </p>
            </div>
            <details class="mb-3">
                <summary class="cursor-pointer text-sm">
                    {{ translations.permissionCheckData }}
                </summary>
                <VCFormTextarea
                    v-model="data"
                    class="mt-2 font-mono text-sm"
                    data-check-data-input
                    :rows="5"
                    :aria-label="translations.permissionCheckData"
                    :aria-invalid="dataInvalid"
                />
                <p
                    v-if="dataInvalid"
                    class="mt-1 text-sm text-error-600"
                    data-check-data-error
                >
                    {{ translations.permissionCheckDataInvalid }}
                </p>
                <p class="mt-1 text-sm text-fg-muted">
                    {{ translations.permissionCheckDataHint }}
                </p>
            </details>
            <div class="flex justify-end gap-2">
                <VCButton
                    size="sm"
                    color="neutral"
                    variant="outline"
                    :label="translations.close"
                    @click="close"
                />
                <VCButton
                    size="sm"
                    color="primary"
                    data-check-run
                    :disabled="!canCheck"
                    :label="translations.permissionCheck"
                    @click="check"
                />
            </div>
        </VCModalContent>
    </VCModal>
</template>
