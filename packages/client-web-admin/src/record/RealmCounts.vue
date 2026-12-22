<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import type { IClient } from '@authup/core-http-kit';
import { PermissionName } from '@authup/core-kit';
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
import { injectAdminContext } from '../context/index.ts';

type Count = {
    total: number,
    /** A second count shown under the total, e.g. the inactive users. */
    detail?: number,
};

type CountDefinition = {
    /** The section whose list the count opens, with the filters it counted under. */
    key: string,
    permission: PermissionName,
    load: (client: IClient, realmId: string) => Promise<Count>,
};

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
        load: async (client, realmId) => ({ total: await totalOf((q) => client.client.getMany(q), { realmId: [realmId, null] }) }),
    },
    {
        key: 'roles',
        permission: PermissionName.ROLE_READ,
        load: async (client, realmId) => ({ total: await totalOf((q) => client.role.getMany(q), { realmId: [realmId, null] }) }),
    },
    {
        key: 'permissions',
        permission: PermissionName.PERMISSION_READ,
        load: async (client, realmId) => ({ total: await totalOf((q) => client.permission.getMany(q), { realmId: [realmId, null] }) }),
    },
    {
        key: 'identity-providers',
        permission: PermissionName.IDENTITY_PROVIDER_READ,
        load: async (client, realmId) => ({ total: await totalOf((q) => client.identityProvider.getMany(q), { realmId: [realmId, null] }) }),
    },
    {
        key: 'sessions',
        permission: PermissionName.SESSION_READ,
        load: async (client, realmId) => ({ total: await totalOf((q) => client.session.getMany(q), { realmId }) }),
    },
    {
        key: 'keys',
        permission: PermissionName.KEY_READ,
        load: async (client, realmId) => ({ total: await totalOf((q) => client.key.getMany(q), { realmId: [realmId, null] }) }),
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
        const context = injectAdminContext();
        const sectionURL = (name: string) => (context.findSection(name) ?
            context.buildSectionURLs(name).overviewUrl :
            undefined);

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
        ]);

        const inactive = useTranslation({
            namespace: TranslatorTranslationNamespace.APP,
            key: TranslatorTranslationAppKey.REALM_COUNT_INACTIVE,
            data: { total: computed(() => counts.users?.detail ?? 0) },
        });

        const labels = computed<Record<string, string>>(() => ({
            users: translations.user,
            clients: translations.client,
            roles: translations.role,
            permissions: translations.permission,
            'identity-providers': translations.identityProvider,
            sessions: translations.session,
            keys: translations.key,
        }));

        const cards = computed(() => visible.value.map((definition) => {
            const count = counts[definition.key];
            let subtitle : string | undefined;

            if (definition.key === 'users' && count?.detail) {
                subtitle = inactive.value;
            }

            return {
                key: definition.key,
                // the lists show the managed realm: link only when it is the counted one
                to: props.realmId === realmManagementId.value ? sectionURL(definition.key) : undefined,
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
            <VCStatCard
                :as="card.to ? VCLink : 'div'"
                :to="card.to"
                class="h-full"
                :label="card.label"
                :value="card.total"
                :subtitle="card.subtitle"
            >
                <template #value="{ value, placeholder }">
                    <span data-count-total>{{ value ?? placeholder }}</span>
                </template>
                <template #subtitle="{ subtitle }">
                    <span
                        v-if="subtitle"
                        data-count-subtitle
                    >{{ subtitle }}</span>
                </template>
            </VCStatCard>
        </div>
    </div>
</template>
