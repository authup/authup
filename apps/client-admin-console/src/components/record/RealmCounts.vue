<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import type { IClient } from '@authup/core-http-kit';
import { EventName, PermissionName } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    injectHTTPClient,
    injectStore,
    useTranslation,
    useTranslations,
} from '@authup/client-web-kit';
import {
    and,
    eq,
    gte,
    inArray,
} from '@rapiq/core';
import { storeToRefs } from 'pinia';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    reactive,
    ref,
    watch,
} from 'vue';
import { VCStatCard } from '@vuecs/elements';
import { VCLink } from '@vuecs/link';

type Count = {
    total: number,
    /** A second count shown under the total, e.g. the inactive users. */
    detail?: number,
};

type CountDefinition = {
    key: string,
    permission: PermissionName,
    /** The list the count opens, with the filters it counted under. */
    to: () => string,
    load: (client: IClient, realmId: string) => Promise<Count>,
};

/**
 * Local midnight seven days ago, as the events page's date filter reads its
 * `from` input: the count and the list it links to share the boundary.
 */
function weekStart() : { input: string, iso: string } {
    const date = new Date();

    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - 7);

    const pad = (value: number) => String(value).padStart(2, '0');

    return {
        input: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
        iso: date.toISOString(),
    };
}

/** A breakdown is optional: a failed one drops the subtitle, never the total. */
async function optional(load: () => Promise<number>) : Promise<number | undefined> {
    try {
        return await load();
    } catch {
        return undefined;
    }
}

/** A collection's total under a filter: one row is enough, `meta.total` holds the count. */
async function totalOf(
    load: (query: Record<string, unknown>) => Promise<{ meta: { total: number } }>,
    filters: unknown,
) : Promise<number> {
    const response = await load({ filters, pagination: { limit: 1 } });

    return response.meta.total;
}

const DEFINITIONS : CountDefinition[] = [
    {
        key: 'users',
        permission: PermissionName.USER_READ,
        to: () => '/users',
        load: async (client, realmId) => {
            const [total, inactive] = await Promise.all([
                totalOf((q) => client.user.getMany(q), { realmId: [realmId, null] }),
                optional(() => totalOf((q) => client.user.getMany(q), { realmId: [realmId, null], active: false })),
            ]);

            return { total, detail: inactive };
        },
    },
    {
        key: 'clients',
        permission: PermissionName.CLIENT_READ,
        to: () => '/clients',
        load: async (client, realmId) => ({ total: await totalOf((q) => client.client.getMany(q), { realmId: [realmId, null] }) }),
    },
    {
        key: 'roles',
        permission: PermissionName.ROLE_READ,
        to: () => '/roles',
        load: async (client, realmId) => ({ total: await totalOf((q) => client.role.getMany(q), { realmId: [realmId, null] }) }),
    },
    {
        key: 'permissions',
        permission: PermissionName.PERMISSION_READ,
        to: () => '/permissions',
        load: async (client, realmId) => ({ total: await totalOf((q) => client.permission.getMany(q), { realmId: [realmId, null] }) }),
    },
    {
        key: 'identity-providers',
        permission: PermissionName.IDENTITY_PROVIDER_READ,
        to: () => '/identity-providers',
        load: async (client, realmId) => ({ total: await totalOf((q) => client.identityProvider.getMany(q), { realmId: [realmId, null] }) }),
    },
    {
        key: 'sessions',
        permission: PermissionName.SESSION_READ,
        to: () => '/sessions',
        load: async (client, realmId) => ({ total: await totalOf((q) => client.session.getMany(q), { realmId }) }),
    },
    {
        key: 'keys',
        permission: PermissionName.KEY_READ,
        to: () => '/keys',
        load: async (client, realmId) => ({ total: await totalOf((q) => client.key.getMany(q), { realmId: [realmId, null] }) }),
    },
    {
        key: 'sign-ins',
        permission: PermissionName.EVENT_READ,
        to: () => `/events?event=${EventName.LOGIN}&from=${weekStart().input}`,
        load: async (client, realmId) => {
            const since = gte('createdAt', weekStart().iso);
            const [total, failed] = await Promise.all([
                totalOf((q) => client.event.getMany(q), and(inArray('realmId', [realmId, null]), eq('name', EventName.LOGIN), since)),
                optional(() => totalOf((q) => client.event.getMany(q), and(inArray('realmId', [realmId, null]), eq('name', EventName.LOGIN_FAILED), since))),
            ]);

            return { total, detail: failed };
        },
    },
];

/**
 * The read permissions the actor holds in the counted realm, in one batch
 * check. A failed check shows no card, never a count it may not read.
 */
async function checkReadable(client: IClient, realmId: string) : Promise<Set<string>> {
    try {
        const entries = await client.authorization.check({
            names: DEFINITIONS.map((definition) => definition.permission),
            targetRealms: [realmId],
        });

        if (!Array.isArray(entries)) {
            return new Set();
        }

        return new Set(entries
            .filter((entry) => entry.targetRealms.includes(realmId))
            .map((entry) => entry.name));
    } catch {
        return new Set();
    }
}

/**
 * The counts of a realm's Overview: how much the realm holds, each card
 * shown only when the actor may read that collection.
 */
export default defineComponent({
    components: { VCStatCard },
    props: {
        realmId: {
            type: String as PropType<string>,
            required: true,
        },
    },
    setup(props) {
        const client = injectHTTPClient();

        const store = injectStore();
        const { realmManagementId } = storeToRefs(store);

        const readable = ref<Set<string>>(new Set());
        const counts = reactive<Record<string, Count | undefined>>({});
        // at most one request per count while it is unset, per counted realm
        let loading = new Set<string>();
        // bumped per realm change: a realm visited again must not take a
        // response from its earlier visit
        let generation = 0;

        watch(() => props.realmId, (realmId) => {
            generation += 1;

            const current = generation;

            readable.value = new Set();
            loading = new Set();

            for (const key of Object.keys(counts)) {
                delete counts[key];
            }

            checkReadable(client, realmId).then((names) => {
                if (current === generation) {
                    readable.value = names;
                }
            });
        }, { immediate: true });

        const visible = computed(() => DEFINITIONS.filter((definition) => readable.value.has(definition.permission)));

        watch(visible, (definitions) => {
            const { realmId } = props;
            const current = generation;
            const pending = loading;

            for (const definition of definitions) {
                if (counts[definition.key] || pending.has(definition.key)) {
                    continue;
                }

                pending.add(definition.key);

                definition.load(client, realmId)
                    .then((count) => {
                        if (current === generation) {
                            counts[definition.key] = count;
                        }
                    })
                    .catch(() => {
                        // a count is decoration: a failed one stays a dash
                    })
                    .finally(() => {
                        pending.delete(definition.key);
                    });
            }
        }, { immediate: true });

        const translations = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.USER,
                count: 2,
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.CLIENT,
                count: 2,
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.ROLE,
                count: 2,
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.PERMISSION,
                count: 2,
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.IDENTITY_PROVIDER,
                count: 2,
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.KEY,
                count: 2,
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.SESSION,
                count: 2,
            },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.REALM_COUNT_SIGN_INS },
        ]);

        const inactive = useTranslation({
            namespace: TranslatorTranslationNamespace.APP,
            key: TranslatorTranslationAppKey.REALM_COUNT_INACTIVE,
            data: { total: computed(() => counts.users?.detail ?? 0) },
        });

        const failed = useTranslation({
            namespace: TranslatorTranslationNamespace.APP,
            key: TranslatorTranslationAppKey.REALM_COUNT_FAILED,
            data: { total: computed(() => counts['sign-ins']?.detail ?? 0) },
        });

        const labels = computed<Record<string, string>>(() => ({
            users: translations.user,
            clients: translations.client,
            roles: translations.role,
            permissions: translations.permission,
            'identity-providers': translations.identityProvider,
            sessions: translations.session,
            keys: translations.key,
            'sign-ins': translations.realmCountSignIns,
        }));

        const cards = computed(() => visible.value.map((definition) => {
            const count = counts[definition.key];
            let subtitle : string | undefined;

            if (definition.key === 'users' && count?.detail) {
                subtitle = inactive.value;
            }

            if (definition.key === 'sign-ins' && count?.detail) {
                subtitle = failed.value;
            }

            return {
                key: definition.key,
                // the lists show the managed realm: link only when it is the counted one
                to: props.realmId === realmManagementId.value ? definition.to() : undefined,
                label: labels.value[definition.key] ?? definition.key,
                total: count?.total,
                subtitle,
            };
        }));

        return { cards, VCLink };
    },
});
</script>
<template>
    <div
        class="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-4"
        data-realm-counts
    >
        <div
            v-for="card in cards"
            :key="card.key"
            :data-realm-count="card.key"
            class="min-w-0"
        >
            <!-- Upstream: tada5hi/vuecs#1837 (slot props read with optional chaining until they are typed as passed) -->
            <VCStatCard
                :as="card.to ? VCLink : 'div'"
                :to="card.to"
                class="h-full"
                :label="card.label"
                :value="card.total"
                :subtitle="card.subtitle"
            >
                <template #value="slotProps">
                    <span data-count-total>{{ slotProps?.value ?? slotProps?.placeholder }}</span>
                </template>
                <template #subtitle="slotProps">
                    <span
                        v-if="slotProps?.subtitle"
                        data-count-subtitle
                    >{{ slotProps.subtitle }}</span>
                </template>
            </VCStatCard>
        </div>
    </div>
</template>
