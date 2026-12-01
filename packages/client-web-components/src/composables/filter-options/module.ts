/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client, Realm, User } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { injectHTTPClient, injectStore } from '@authup/client-web-kit';
import { defineQuery } from '@rapiq/core';
import type { FormOption } from '@vuecs/forms';
import type { MaybeRefOrGetter, Ref } from 'vue';
import {
    computed,
    onScopeDispose,
    ref,
    toValue,
    watch,
} from 'vue';
import { buildEntitySearchCondition } from '../../components/utility/entity/collection/utils/search.ts';
import type { PerformerSearchContext, PerformerSearchResult, PerformerType } from './types.ts';

/** The client schema's `pagination.maxLimit`: the size of one page. */
export const FILTER_CLIENT_OPTIONS_LIMIT = 50;

/** How many pages the options walk, the folder tree's ceiling: 500 clients. */
export const FILTER_CLIENT_OPTIONS_PAGE_LIMIT = 10;

type FilterOptionsContext = {
    realmId: MaybeRefOrGetter<string | null | undefined>,
    enabled?: MaybeRefOrGetter<boolean>,
};

type FilterOptionsPage = {
    data: FormOption[],
    total?: number,
};

/**
 * Options walked page by page, so an entry past the first page can be
 * picked; reloaded when the realm or `enabled` changes, empty while disabled.
 */
function useFilterOptions(
    context: FilterOptionsContext,
    fetchPage: (realmId: string | null | undefined, offset: number) => Promise<FilterOptionsPage>,
) : Ref<FormOption[]> {
    const options = ref<FormOption[]>([]);

    let generation = 0;

    const load = async () => {
        const current = ++generation;

        if (!toValue(context.enabled ?? true)) {
            options.value = [];

            return;
        }

        try {
            const collected : FormOption[] = [];

            for (let page = 0; page < FILTER_CLIENT_OPTIONS_PAGE_LIMIT; page += 1) {
                const response = await fetchPage(toValue(context.realmId), page * FILTER_CLIENT_OPTIONS_LIMIT);

                if (current !== generation) {
                    return;
                }

                collected.push(...response.data);

                const total = response.total ?? collected.length;

                if (response.data.length === 0 || collected.length >= total) {
                    break;
                }
            }

            options.value = collected;
        } catch {
            if (current === generation) {
                options.value = [];
            }
        }
    };

    watch(
        () => [toValue(context.realmId), toValue(context.enabled ?? true)],
        () => {
            load();
        },
        { immediate: true },
    );

    return options;
}

/**
 * The clients a "client" filter offers: the realm's own and the global
 * ones, by name. `enabled` gates the request on `CLIENT_READ`, without which
 * the list stays empty and the page hides the field.
 */
export function useClientFilterOptions(context: FilterOptionsContext) : Ref<FormOption[]> {
    const httpClient = injectHTTPClient();

    return useFilterOptions(context, async (realmId, offset) => {
        const response = await httpClient.client.getMany(defineQuery<Client>({
            filters: { realmId: [realmId ?? null, null] },
            sorts: { name: 'ASC' },
            pagination: { limit: FILTER_CLIENT_OPTIONS_LIMIT, offset },
        }));

        return {
            data: response.data.map((client) => ({ value: client.id, label: client.displayName || client.name })),
            total: response.meta?.total,
        };
    });
}

/**
 * The users a "performed by" filter offers: the realm's own, by name.
 * `enabled` gates the request on `USER_READ`.
 */
export function useUserFilterOptions(context: FilterOptionsContext) : Ref<FormOption[]> {
    const httpClient = injectHTTPClient();

    return useFilterOptions(context, async (realmId, offset) => {
        const response = await httpClient.user.getMany(defineQuery<User>({
            ...(realmId ? { filters: { realmId } } : {}),
            sorts: { name: 'ASC' },
            pagination: { limit: FILTER_CLIENT_OPTIONS_LIMIT, offset },
        }));

        return {
            data: response.data.map((user) => ({ value: user.id, label: user.displayName || user.name })),
            total: response.meta?.total,
        };
    });
}

/** The matches one performer search offers: the user and client schemas' `pagination.maxLimit`. */
export const PERFORMER_SEARCH_LIMIT = 50;

/** How long a typed performer term settles before it is searched, in ms. */
export const PERFORMER_SEARCH_DEBOUNCE = 250;

type PerformerRow = Pick<User, 'id' | 'name' | 'displayName' | 'realmId'> |
    Pick<Client, 'id' | 'name' | 'displayName' | 'realmId'>;

/**
 * The users or clients a "performed by" filter offers, by a name search
 * over every realm the actor may read: the server's read gates decide what
 * is visible, so the query names no realm. A row of another realm than the
 * managed one carries its realm in the label, since names repeat across
 * realms. The `selected` performer is always offered, resolved by id once
 * and labelled by its raw id when it cannot be read.
 */
export function usePerformerSearchOptions(context: PerformerSearchContext) : PerformerSearchResult {
    const httpClient = injectHTTPClient();
    const store = injectStore();

    const matches = ref<FormOption[]>([]);
    const resolved = ref<Record<string, FormOption>>({});
    const busy = ref(false);

    const readRealmNames = async (ids: string[]) : Promise<Map<string, string>> => {
        const names = new Map<string, string>();

        if (ids.length === 0) {
            return names;
        }

        const response = await httpClient.realm.getMany(defineQuery<Realm>({
            filters: { id: ids },
            pagination: { limit: ids.length },
        }));

        for (const realm of response.data) {
            names.set(realm.id, realm.name);
        }

        return names;
    };

    const buildOptions = async (rows: PerformerRow[]) : Promise<FormOption[]> => {
        const managed = store.realmManagementId;
        const foreign = [...new Set(rows
            .map((row) => row.realmId)
            .filter((id): id is string => !!id && id !== managed))];

        const names = await readRealmNames(foreign)
            .catch(() => new Map<string, string>());

        return rows.map((row) => {
            const label = row.displayName || row.name;

            if (!row.realmId || row.realmId === managed) {
                return { value: row.id, label };
            }

            return { value: row.id, label: `${label} (${names.get(row.realmId) ?? row.realmId})` };
        });
    };

    const readMany = async (type: PerformerType, term: string) : Promise<PerformerRow[]> => {
        const filters = term ?
            buildEntitySearchCondition(type === 'user' ? EntityType.USER : EntityType.CLIENT, term) :
            undefined;
        const query = {
            ...(filters ? { filters } : {}),
            sorts: { name: 'ASC' as const },
            pagination: { limit: PERFORMER_SEARCH_LIMIT },
        };

        if (type === 'user') {
            const response = await httpClient.user.getMany(defineQuery<User>(query));

            return response.data;
        }

        const response = await httpClient.client.getMany(defineQuery<Client>(query));

        return response.data;
    };

    const readOne = async (type: PerformerType, id: string) : Promise<PerformerRow> => {
        if (type === 'user') {
            const response = await httpClient.user.getOne(id);

            return response.data;
        }

        const response = await httpClient.client.getOne(id);

        return response.data;
    };

    let generation = 0;
    let timer : ReturnType<typeof setTimeout> | undefined;

    const search = async (current: number, type: PerformerType, term: string) => {
        busy.value = true;

        try {
            const options = await buildOptions(await readMany(type, term));

            if (current === generation) {
                matches.value = options;
            }
        } catch {
            if (current === generation) {
                matches.value = [];
            }
        } finally {
            if (current === generation) {
                busy.value = false;
            }
        }
    };

    watch(
        () => [
            toValue(context.type),
            toValue(context.enabled ?? true),
            toValue(context.term).trim(),
        ] as const,
        (next, previous) => {
            const current = ++generation;
            const [type, enabled, term] = next;

            clearTimeout(timer);

            if (!type || !enabled) {
                matches.value = [];
                busy.value = false;

                return;
            }

            if (previous && previous[0] === type && previous[1] === enabled) {
                timer = setTimeout(() => {
                    search(current, type, term);
                }, PERFORMER_SEARCH_DEBOUNCE);

                return;
            }

            matches.value = [];
            search(current, type, term);
        },
        { immediate: true },
    );

    onScopeDispose(() => {
        clearTimeout(timer);
    });

    watch(
        () => [toValue(context.type), toValue(context.selected)] as const,
        ([type, id]) => {
            if (!type || !id) {
                return;
            }

            const key = `${type}:${id}`;

            if (resolved.value[key]) {
                return;
            }

            resolved.value[key] = { value: id, label: id };

            readOne(type, id)
                .then((row) => buildOptions([row]))
                .then(([option]) => {
                    resolved.value[key] = option;
                })
                .catch(() => undefined);
        },
        { immediate: true },
    );

    const options = computed<FormOption[]>(() => {
        const type = toValue(context.type);
        const id = toValue(context.selected);

        const matched = matches.value.some((option) => option.value === id);

        if (!type || !id || matched) {
            return matches.value;
        }

        return [resolved.value[`${type}:${id}`] ?? { value: id, label: id }, ...matches.value];
    });

    return { options, busy };
}
