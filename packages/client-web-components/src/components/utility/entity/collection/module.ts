/*
 * Copyright (c) 2022-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { hasOwnProperty } from '@authup/kit';
import { buildQueryString, pickEntityAPI } from '@authup/core-http-kit';
import type { EntityTypeMap } from '@authup/core-kit';
import { VCEmptyState } from '@vuecs/elements';
import {
    VCList,
    VCListBody,
    VCListItem,
    VCListLoading,
} from '@vuecs/list';
import type {
    FiltersBuildInput,
    ICondition,
    IFilters,
    IQuery,
    PaginationBuildInput,
} from '@rapiq/core';
import {
    Query,
    defineFilters,
    definePagination,
    isQuery,
    mergeQueries,
} from '@rapiq/core';
import { defineDataCollection } from '@vuecs/data';
import type { DataCollectionLoadResult, DataCollectionSnapshot, DataLoadOutcome } from '@vuecs/data';
import type { EntityListQueryInput, EntityNamed  } from '@authup/client-web-kit';
import type { VNodeChild } from 'vue';
import {
    Fragment,
    computed,
    h,
    isRef,
    onScopeDispose,
    onServerPrefetch,
    unref,
} from 'vue';
import { EntityCollectionSlotName } from './constants.ts';
import { isObject } from 'smob';
import {
    boolableToObject,
    injectHTTPClient,
    injectHydrationStore,
    isCondition,
    isQuerySortedDescByDate,
    normalizeQueryInput,
    useEntityNameSearch,
    useEntityNameTranslator,
} from '@authup/client-web-kit';
import { defineEntitySocketManager } from '../socket/index.ts';
import type { EntitySocketManagerCreateContext } from '../socket/index.ts';
import type {
    EntityCollectionHydrationSnapshot,
    EntityCollectionManager,
    EntityCollectionManagerCreateContext,
    EntityCollectionRenderOptions,
    ListFooterOptions,
    ListHeaderOptions,
    ListItemSlotProps,
    ListLoadingOptions,
    ListMeta,
    ListNoMoreOptions,
    ListSlotProps,
} from './types.ts';
import {
    buildEntitySearchCondition,
    mergeEntityCollectionRenderOptions,
} from './utils/index.ts';
import { matchesQueryFilters } from './utils/matches-query-filters.ts';
import { isError } from '@authup/errors';

type Entity<A> = A extends Record<string, any> ? A : never;

type ComposedQuery = {
    query: Query,
    interactive: Query
};

/**
 * What the data source keeps between loads. `interactive` is the retained
 * interactive query state (search filters, sort changes, ...), so pagination
 * and loadAll continuations keep the current search without round-tripping
 * query state through ListMeta; `query` is the composed query of the last
 * applied load, read by the socket handler's sort check. Both ride the
 * source's meta, which hands every load a draft based on the load still in
 * flight and commits it only when that load applies.
 */
type SourceMeta = ListMeta & Partial<ComposedQuery>;

function stripPagination(input: IQuery) : Query {
    return new Query({
        fields: input.fields,
        filters: input.filters,
        relations: input.relations,
        sorts: input.sorts,
    });
}

function create<
    TYPE extends keyof EntityTypeMap,
    RECORD extends EntityTypeMap[TYPE],
>(
    context: EntityCollectionManagerCreateContext<TYPE, RECORD>,
) : EntityCollectionManager<RECORD> {
    const realmId = computed<string | undefined>(
        () => {
            if (context.realmId) {
                return isRef(context.realmId) ? context.realmId.value : context.realmId;
            }

            if (context.props.realmId) {
                return context.props.realmId;
            }

            return undefined;
        },
    );

    const client = injectHTTPClient();
    const hydration = injectHydrationStore();
    const translateEntityName = useEntityNameTranslator();
    const searchEntityNames = useEntityNameSearch();

    const domainAPI = pickEntityAPI<TYPE, Entity<RECORD>>(client, context.type);
    // Captured bound, so the load fn's guard survives the query
    // composition between guard and call (property narrowing does not).
    const getMany = domainAPI?.getMany ?
        domainAPI.getMany.bind(domainAPI) :
        undefined;

    const resolveBaseQuery = () : IQuery => {
        let contextQuery : IQuery | undefined;

        if (context.query) {
            contextQuery = normalizeQueryInput(
                typeof context.query === 'function' ? context.query() : context.query,
            );
        }

        let propsQuery : IQuery | undefined;

        if (context.props.query) {
            propsQuery = normalizeQueryInput(context.props.query);
        }

        if (propsQuery && contextQuery) {
            return mergeQueries(propsQuery, contextQuery);
        }

        return propsQuery || contextQuery || new Query();
    };

    const failed = (error: Error) => {
        if (context.setup && typeof context.setup.emit === 'function') {
            context.setup.emit('failed', error);
        }
    };

    // Compose the query a load will send: input parameters over retained
    // interactive state over pagination state over the injected base scope.
    // Pure: the caller decides what to do with the result, so the initial
    // load's query can also be derived up front for the hydration key.
    /**
     * Compares two filter trees by the wire form rapiq itself emits, so
     * structurally equal conditions compare equal without this module
     * knowing the IR's shape.
     */
    function serializeFilters(source: IQuery) : string {
        return buildQueryString(new Query({ filters: source.filters }));
    }

    function composeQuery(
        input: EntityListQueryInput<Entity<RECORD>>,
        retained: IQuery | undefined,
        pagination: PaginationBuildInput | undefined,
    ) : ComposedQuery {
        let inputQuery : IQuery;
        let interactiveNext : Query;

        if (isQuery(input)) {
            // An assembled query is taken literally — it replaces the
            // whole interactive state (minus pagination).
            inputQuery = input;
            interactiveNext = stripPagination(input);
        } else {
            inputQuery = normalizeQueryInput(input);

            let filtersOverride : IFilters | undefined;

            if (
                input.filters &&
                !isCondition(input.filters) &&
                hasOwnProperty(input.filters, 'name') &&
                typeof input.filters.name === 'string' &&
                input.filters.name.length > 0
            ) {
                // Search input arrives as a bare `name` string. A raw wire
                // marker (`~text`) is NOT interpreted by the rapiq v2 IR
                // builder (it becomes eq('name','~text')), so build the
                // condition explicitly: the queryFilters hook when provided
                // (anything richer), else a substring match over the entity's
                // searchable fields.
                const transformed = context.queryFilters ?
                    context.queryFilters(input.filters.name) :
                    buildEntitySearchCondition(
                        context.type,
                        input.filters.name,
                        searchEntityNames(context.type, input.filters.name),
                    );

                filtersOverride = defineFilters(
                    transformed as FiltersBuildInput | ICondition,
                );
            }

            // Per-parameter replace: a parameter present on the input
            // supersedes the retained interactive value, an absent one
            // keeps it (a pagination-only load keeps the search).
            //
            // Sorts accept both spellings: rapiq 2.1.0 made `sorts` the
            // canonical build-input key and kept `sort` as a deprecated
            // alias, so checking only one silently drops a load carrying
            // the other. They are matched on a DEFINED value rather than
            // key presence (the `in` the siblings use), because rapiq
            // documents the spread migration wrapper
            // `{ sorts: props.sorts, sort: props.sort }` as safe: it
            // carries both keys as `undefined`, which `in` reads as
            // "supplied" and would wipe the retained sorts. Supplying
            // both with values throws KEY_AMBIGUOUS at desugaring above.
            const sortsSupplied = typeof input.sorts !== 'undefined' ||
                typeof input.sort !== 'undefined';

            interactiveNext = new Query({
                fields: 'fields' in input ? inputQuery.fields : retained?.fields,
                filters: filtersOverride ??
                    ('filters' in input ? inputQuery.filters : retained?.filters),
                relations: 'relations' in input ? inputQuery.relations : retained?.relations,
                sorts: sortsSupplied ? inputQuery.sorts : retained?.sorts,
            });
        }

        const base = resolveBaseQuery();

        // A load that CHANGES the filters must not inherit the retained
        // offset. The freshly narrowed set is shorter, so page 2+ asks for
        // rows past its end and renders an empty list (issue #3443). Every
        // narrowing control used to reset the offset itself, which made
        // correctness a matter of caller discipline and left the second one
        // to forget it; the manager owns the retained pagination, so it
        // owns this. The very first load is exempt (nothing changed yet),
        // and an input carrying its own pagination still wins by merge
        // precedence below.
        const filtersChanged = typeof retained !== 'undefined' &&
            serializeFilters(interactiveNext) !== serializeFilters(retained);

        const statePagination : PaginationBuildInput = {};

        if (typeof pagination?.limit === 'number') {
            statePagination.limit = pagination.limit;
        }

        if (typeof pagination?.offset === 'number') {
            statePagination.offset = filtersChanged ? 0 : pagination.offset;
        }

        return {
            query: mergeQueries(
                new Query({
                    fields: interactiveNext.fields,
                    filters: interactiveNext.filters,
                    relations: interactiveNext.relations,
                    sorts: interactiveNext.sorts,
                    pagination: inputQuery.pagination,
                }),
                new Query({ pagination: definePagination(statePagination) }),
                base,
            ),
            interactive: interactiveNext,
        };
    }

    // Pagination state before anything was loaded. Also what the hydration
    // key is derived from, so it must match the source's initial meta.
    const initialPagination : PaginationBuildInput = { limit: 10 };

    // Offset pagination shifts when rows are inserted or reordered between
    // two page requests, so a walk can see one row twice. The first
    // occurrence is kept; a row without an identity is never dropped.
    function dedupeRows(rows: RECORD[]) : RECORD[] {
        const seen = new Set<string | number>();

        return rows.filter((row) => {
            const key = source.getItemKey(row);

            if (typeof key === 'undefined') {
                return true;
            }

            if (seen.has(key)) {
                return false;
            }

            seen.add(key);

            return true;
        });
    }

    // Walks every page when `loadAll` is set: the source replaces its data
    // wholesale, so the concatenation is assembled here rather than appended.
    async function fetchAll(composed: Query) : Promise<DataCollectionLoadResult<RECORD, SourceMeta>> {
        if (!getMany) {
            return { data: [] };
        }

        // A walk always starts at the first row: the retained offset is the
        // LAST page of the previous walk, so starting there would leave every
        // row before it unfetched.
        let response = await getMany(context.loadAll ?
            mergeQueries(
                new Query({ pagination: definePagination({ offset: 0 }) }),
                composed,
            ) :
            composed);
        const first = response.meta;
        const rows = [...response.data] as RECORD[];

        while (
            context.loadAll &&
            response.data.length > 0 &&
            response.meta.total > rows.length
        ) {
            response = await getMany(mergeQueries(
                new Query({
                    pagination: definePagination({
                        limit: response.meta.limit,
                        // Advanced by the rows actually returned, so a short
                        // page can neither skip rows nor repeat the request.
                        offset: (response.meta.offset ?? 0) + response.data.length,
                    }),
                }),
                composed,
            ));

            rows.push(...response.data as RECORD[]);
        }

        return {
            data: context.loadAll ? dedupeRows(rows) : rows,
            total: response.meta.total,
            meta: {
                pagination: {
                    limit: first.limit,
                    offset: context.loadAll ? 0 : first.offset,
                },
            },
        };
    }

    // Socket updates during a load must check its draft, not the last applied query.
    let inFlightQuery : Query | undefined;
    let isReloadQueued = false;

    onScopeDispose(() => {
        isReloadQueued = false;
    });

    function scheduleReload() {
        if (inFlightQuery) {
            isReloadQueued = true;

            return;
        }

        if (context.props.reload) {
            void context.props.reload();
        } else {
            void load();
        }
    }

    async function loadQuery(draft: SourceMeta) : Promise<DataCollectionLoadResult<RECORD, SourceMeta>> {
        if (!draft.query) {
            return { data: [] };
        }

        inFlightQuery = draft.query;
        isReloadQueued = false;

        return fetchAll(draft.query);
    }

    // Snapshot handed over by the server render, adopted at most once.
    let adopted : DataCollectionSnapshot<RECORD, SourceMeta> | undefined;

    const isServer = typeof window === 'undefined';

    let loadOnSetup = true;
    const propLoadOnSetup = unref(context.props.loadOnSetup);

    if (typeof propLoadOnSetup === 'boolean') {
        loadOnSetup = propLoadOnSetup;
    }

    // Identity of the request the initial load will make (entity type plus
    // serialized query), derived the same way on both sides so the server
    // render and the hydrating client agree on it. A key that cannot be
    // derived simply means no handoff, and the client loads as it always did.
    function resolveHandoff() : { key: string, initial: ComposedQuery } | undefined {
        if (!hydration) {
            return undefined;
        }

        try {
            const initial = composeQuery({}, undefined, initialPagination);

            return {
                key: `authup:collection:${context.type}${buildQueryString(initial.query)}`,
                initial,
            };
        } catch {
            return undefined;
        }
    }

    const handoff = loadOnSetup ? resolveHandoff() : undefined;

    // The client consumes the server's snapshot on read: one-shot, so
    // navigating back to this list later fetches again instead of replaying
    // the first render's rows. A server render only ever WRITES. It is the
    // producer, so there is nothing of its own to adopt, and reading here
    // would mean rendering whatever the store happens to hold — which is
    // another request's rows if a host ever backs the store with something
    // outliving one request. Keeping the server path write-only makes that
    // leak impossible from here, independently of how a host wires the store.
    function popSnapshot() : DataCollectionSnapshot<RECORD, SourceMeta> | undefined {
        if (isServer || !hydration || !handoff) {
            return undefined;
        }

        const snapshot = hydration.get<EntityCollectionHydrationSnapshot<RECORD>>(handoff.key);

        if (!snapshot) {
            return undefined;
        }

        hydration.delete(handoff.key);

        adopted = {
            data: snapshot.data,
            total: snapshot.total,
            meta: {
                pagination: snapshot.pagination ?? initialPagination,
                interactive: handoff.initial.interactive,
                query: handoff.initial.query,
            },
        };

        return adopted;
    }

    const source = defineDataCollection<RECORD, SourceMeta>({
        load: loadQuery,
        initialMeta: { pagination: initialPagination },
        autoLoad: false,
        hydrate: popSnapshot,
        deep: true,
        dedupCreated: true,
        mergeOnUpdated: true,
        filterDeleted: true,
        // Evaluated when the insert runs, so a create buffered behind a load
        // sees the sort and page of that load. The newest-first first page
        // takes a new row on top (its tail drops off); any other page holds it
        // only while it has room. A row not held still counts toward `total`.
        insertPosition: (_entity, current) => (
            current.query &&
            isQuerySortedDescByDate(current.query.sorts) &&
            current.pagination?.offset === 0 ?
                'start' :
                'end'
        ),
        capacity: (current) => current.pagination?.limit,
    });

    const {
        data,
        busy,
        loading,
        total,
    } = source;

    // The pagination UI reads total and busy off the meta object, so the
    // exposed meta folds the source's own state into the bag it keeps.
    // Its `busy` is the newest load only: a superseded one is discarded.
    const meta = computed<ListMeta>(() => ({
        pagination: source.meta.pagination,
        total: total.value,
        busy: loading.value,
    }));

    function isQueryFiltered(query: IQuery) : boolean {
        return query.filters.value.length > 0;
    }

    const hasInteractiveFilters = () => {
        const { interactive } = source.meta;

        return !!interactive && isQueryFiltered(interactive);
    };

    // Composes the query against the source's draft (the state of the load
    // still in flight, else the committed one), so a sort or page change
    // issued while a search is loading still carries the search. The draft
    // is committed only when this load applies. A composition that throws
    // issues no request, so it supersedes nothing.
    async function run(input: EntityListQueryInput<Entity<RECORD>>) : Promise<DataLoadOutcome | undefined> {
        if (!getMany) {
            return undefined;
        }

        let outcome : Promise<DataLoadOutcome>;

        try {
            outcome = source.load((current) => ({
                ...current,
                ...composeQuery(input, current.interactive, current.pagination),
            }));
        } catch (e) {
            failed(isError(e) ? e : new Error('The entities could not be loaded.'));

            return undefined;
        }

        const requestedQuery = inFlightQuery;
        const result = await outcome;

        // The loading flag clears before the controller discards its draft.
        // Wait for the outcome so a follow-up uses committed filters and page.
        if (requestedQuery === inFlightQuery && result.status !== 'superseded') {
            inFlightQuery = undefined;

            if (isReloadQueued) {
                isReloadQueued = false;
                scheduleReload();
            }
        }

        if (result.status === 'failed') {
            failed(isError(result.error) ? result.error : new Error('The entities could not be loaded.'));
        }

        return result;
    }

    // Never rejects: callers don't reliably handle rejections — most call
    // sites are fire-and-forget (the setup-time initial load below, template
    // refs, pagination footers) and the awaiting ones don't catch. During SSR
    // an unhandled rejection is fatal to the server process, so a failed load
    // emits `failed` and leaves the list as it was instead of throwing.
    // A load issued while another is in flight supersedes it.
    async function load(input: EntityListQueryInput<Entity<RECORD>> = {}) {
        await run(input);
    }

    // `load`, resolving whether this load's result applied: false when it
    // failed or was superseded, so a caller can tell a total it supplied
    // from a stale one.
    async function loadApplied(input: EntityListQueryInput<Entity<RECORD>> = {}) : Promise<boolean> {
        const outcome = await run(input);

        return !!outcome && outcome.status === 'applied';
    }

    // Three paths for the initial load: adopt a server-rendered snapshot
    // (above, through the source's `hydrate`), load inside
    // `onServerPrefetch` so the renderer awaits the data and can hand it
    // over, or fetch on the next microtask in the browser. Without a
    // hydration store the server render loads nothing at all, because the
    // response would be discarded when the render flushes.
    function setupInitialLoad() {
        if (isServer) {
            const store = hydration;

            if (!store || !handoff) {
                return;
            }

            onServerPrefetch(async () => {
                const outcome = await run({});

                // A failed render load leaves an empty list behind. Handing
                // that over would strand the client on it (an adopted
                // snapshot suppresses the load), so say nothing and let the
                // browser fetch for itself.
                if (outcome && outcome.status === 'failed') {
                    return;
                }

                const snapshot = source.dehydrate();
                const value : EntityCollectionHydrationSnapshot<RECORD> = {
                    data: snapshot.data,
                    total: total.value,
                    pagination: snapshot.meta.pagination,
                };

                store.set(handoff.key, value);
            });

            return;
        }

        // never runs in the browser, but the `useId()` ids below this
        // component depend on the hook being registered on both sides (#4232)
        if (hydration && handoff) {
            onServerPrefetch(() => undefined);
        }

        if (adopted) {
            return;
        }

        Promise.resolve()
            .then(() => load());
    }

    // The mutators apply only what changes the list: a create of a row
    // already present, an update or delete of a row that is not, are
    // no-ops. A mutation arriving while a load is in flight is buffered by
    // the source and replayed once the load settles, so each emit fires from
    // `onSettled`, and only when its mutation applied.
    function created(entity: RECORD) {
        source.create(entity, {
            onSettled: (status) => {
                if (status !== 'applied') {
                    return;
                }

                if (context.onCreated) {
                    context.onCreated(entity, meta.value);
                }

                if (context.setup && typeof context.setup.emit === 'function') {
                    context.setup.emit('created', entity);
                }
            },
        });
    }

    function updated(entity: RECORD) {
        source.update(entity, {
            onSettled: (status) => {
                if (status !== 'applied') {
                    return;
                }

                const next = data.value[source.findIndex(entity)];

                if (next && context.setup && typeof context.setup.emit === 'function') {
                    context.setup.emit('updated', next);
                }
            },
        });
    }

    function deleted(entity: RECORD) {
        // The held row is read up front: once the delete applied it is gone.
        const index = source.findIndex(entity);
        const previous = (index === -1 ? undefined : data.value[index]) ?? entity;

        source.delete(entity, {
            onSettled: (status) => {
                if (status !== 'applied') {
                    return;
                }

                if (context.setup && typeof context.setup.emit === 'function') {
                    context.setup.emit('deleted', previous);
                }
            },
        });
    }

    function render(defaults?: EntityCollectionRenderOptions<RECORD>) : VNodeChild {
        let renderOptions : EntityCollectionRenderOptions<RECORD>;

        if (defaults) {
            renderOptions = mergeEntityCollectionRenderOptions(context.props, defaults);
        } else {
            renderOptions = context.props;
        }

        const headerOpt: ListHeaderOptions<RECORD> | undefined = boolableToObject(renderOptions.header || {});
        const footerOpt: ListFooterOptions<RECORD> | undefined = boolableToObject(renderOptions.footer || {});
        const noMoreOpt: ListNoMoreOptions<RECORD> | undefined = boolableToObject(renderOptions.noMore || {});
        const loadingOpt: ListLoadingOptions<RECORD> | undefined = boolableToObject(renderOptions.loading || {});

        const itemOpt = renderOptions.item ||
            (renderOptions.body && typeof renderOptions.body === 'object' ?
                renderOptions.body.item :
                undefined);

        const slots = context.setup.slots || {};

        // Each callback delegates to the source mutators, which already
        // update total/data and emit the corresponding parent event —
        // adding a parallel `context.setup.emit(...)` here would fire each
        // event twice (silent data-corruption risk on entity mutations).
        const slotProps = (): ListSlotProps<RECORD> => ({
            data: data.value,
            busy: loading.value,
            total: total.value,
            load,
            meta: meta.value,
            created: (value: RECORD) => created(value),
            updated: (value: RECORD) => updated(value),
            deleted: (value: RECORD) => deleted(value),
        });

        const renderChrome = (
            slotName: EntityCollectionSlotName,
            opt: ListHeaderOptions<RECORD> | undefined,
            cssClass: string,
            withSlotProps = true,
        ): VNodeChild | null => {
            const slot = slots[slotName];

            if (slot) {
                return h(
                    opt?.tag ?? 'div',
                    { class: cssClass },
                    withSlotProps ? slot(slotProps()) : slot(undefined),
                );
            }

            if (opt?.content) {
                return h(opt.tag ?? 'div', { class: cssClass }, opt.content);
            }

            return null;
        };

        // <VCList> must receive `:data` / `:busy` / `:total` (or `:state`)
        // — without them, the list context publishes an empty data ref,
        // and child <VCListBody> / <VCListEmpty> short-circuit
        // (return null) regardless of what slot vnodes the renderer
        // emits. Symptom: junction list views (client-roles,
        // client-permissions, …) render the header + footer but the
        // body is silently dropped. See @vuecs/list source —
        // `useList()` reads from the parent VCList's provided state,
        // not from the children passed to VCListBody.
        const listProps = {
            data: data.value,
            busy: loading.value,
            total: total.value,
            meta: meta.value,
        };

        // DEFAULT slot — if provided, takes over the entire list contents
        // (legacy buildList contract). Used as the escape hatch for
        // consumers that want full control over the list body.
        const defaultSlot = slots[EntityCollectionSlotName.DEFAULT];

        if (defaultSlot) {
            return h(VCList, listProps, () => defaultSlot(slotProps()));
        }

        return h(VCList, listProps, () => {
            const children: VNodeChild[] = [];

            const headerVNode = renderOptions.header !== false ?
                renderChrome(EntityCollectionSlotName.HEADER, headerOpt, 'vc-list-header') :
                null;

            if (headerVNode) {
                children.push(headerVNode);
            }

            // BODY slot — if provided, the consumer renders the full body
            // (e.g. a `<VCTable>` with `:columns` driving auto-render) and
            // per-item rendering is skipped. Otherwise fall back to
            // <VCListBody> + per-item <VCListItem>.
            const bodySlot = slots[EntityCollectionSlotName.BODY];

            if (bodySlot) {
                children.push(bodySlot(slotProps()));
            } else {
                children.push(h(VCListBody, {}, () => {
                    const renderLoadingBand = (overlay: boolean) => {
                        if (renderOptions.loading === false) {
                            return null;
                        }

                        const slot = slots[EntityCollectionSlotName.LOADING];

                        if (slot) {
                            return slot(undefined);
                        }

                        if (loadingOpt?.content) {
                            return h(loadingOpt.tag ?? 'div', { class: 'vc-list-loading' }, loadingOpt.content);
                        }

                        return h(VCListLoading, { overlay });
                    };

                    // First-load: data is empty AND loading → show loading in place.
                    if (loading.value && data.value.length === 0) {
                        return renderLoadingBand(false);
                    }

                    // Refresh path: data shown AND loading → overlay loading on top
                    // of existing rows so consumers still see refresh feedback
                    // (the old buildList rendered an overlay here; without it
                    // there's no signal that an in-flight reload is happening).
                    const rows = data.value.map((item, index) => {
                    // Same single-emit contract as `slotProps()`: the mutators
                    // already emits, so we delegate and don't double-fire.
                        const itemSlotProps: ListItemSlotProps<RECORD> = {
                            data: item,
                            index,
                            busy: loading.value,
                            updated: (next: RECORD) => updated(next),
                            deleted: (next: RECORD) => deleted(next),
                        };

                        return h(VCListItem, { key: item.id ?? index }, () => {
                            const itemSlot = slots[EntityCollectionSlotName.ITEM];
                            const itemActionsSlot = slots[EntityCollectionSlotName.ITEM_ACTIONS];
                            const itemActionsExtraSlot = slots[EntityCollectionSlotName.ITEM_ACTIONS_EXTRA];

                            let body: VNodeChild;

                            if (itemSlot) {
                                body = itemSlot(itemSlotProps);
                            } else if (itemOpt?.content) {
                                body = typeof itemOpt.content === 'function' ?
                                    itemOpt.content(item, itemSlotProps) :
                                    itemOpt.content;
                            } else {
                                const name = hasOwnProperty(item, 'name') && typeof item.name === 'string' ?
                                    item.name :
                                    undefined;

                                if (name) {
                                    const label = translateEntityName(context.type, item as EntityNamed);

                                    body = label === name ?
                                        h('span', name) :
                                        h('span', [label, h('small', { class: 'block text-fg-muted' }, name)]);
                                } else {
                                    body = h('span', String(item.id ?? ''));
                                }
                            }

                            if (!itemActionsSlot && !itemActionsExtraSlot) {
                                return body;
                            }

                            // Push actions to the right edge of the row.
                            // The legacy `@vuecs/list-controls` 2.x buildList
                            // styled actions via the bootstrap theme's
                            // `vc-list-item-actions` rule (margin-left auto);
                            // the new `@vuecs/list` 1.x doesn't ship that
                            // CSS. Without `ms-auto`, both body and toggle
                            // stack flush-left inside the flex VCListItem
                            // and the toggle looks like a continuation of
                            // the row label. Bootstrap `ms-auto` keeps the
                            // label left-aligned and floats the actions to
                            // the right — matches every junction picker
                            // (client/user/policy roles) consumer.
                            const actionsNodes: VNodeChild[] = [];

                            if (itemActionsSlot) {
                                actionsNodes.push(itemActionsSlot(itemSlotProps));
                            }

                            if (itemActionsExtraSlot) {
                                actionsNodes.push(itemActionsExtraSlot(itemSlotProps));
                            }

                            return [
                                body,
                                h(
                                    'div',
                                    { class: 'vc-list-item-actions ms-auto d-flex align-items-center gap-1' },
                                    actionsNodes,
                                ),
                            ];
                        });
                    });

                    if (loading.value) {
                        return [rows, renderLoadingBand(true)];
                    }

                    return rows;
                }));
            }

            // "No more" is the list's one empty-state indicator, rendered
            // ONLY when the list is empty (`total === 0`) and not loading.
            // Entity wrappers (AIdentityProviders, AClients, ...) pass
            // `noMore: { content: translation.value }` as its text.
            // <VCListBody> renders nothing for an empty list, so this
            // holds for the default body and a custom #body alike.
            if (
                renderOptions.noMore !== false &&
                !loading.value &&
                total.value === 0
            ) {
                const noResults = context.props.hasAppliedFilters || hasInteractiveFilters();
                const noMoreSlot = slots[EntityCollectionSlotName.NO_MORE];
                const noMoreContent = noMoreSlot ? noMoreSlot(undefined) : noMoreOpt?.content;

                if (noResults || noMoreContent) {
                    // `actionLabel: ''` suppresses the noResults "Reset"
                    // button: the search input owns the term, not this list.
                    children.push(h(VCEmptyState, {
                        as: noMoreOpt?.tag ?? 'div',
                        class: 'vc-list-no-more',
                        variant: noResults ? 'noResults' : 'empty',
                        actionLabel: '',
                    }, noResults && !noMoreSlot ? undefined : { default: () => noMoreContent }));
                }
            }

            const footerVNode = renderOptions.footer !== false ?
                renderChrome(EntityCollectionSlotName.FOOTER, footerOpt, 'vc-list-footer') :
                null;

            if (footerVNode) {
                children.push(footerVNode);
            }

            return h(Fragment, children);
        });
    }

    context.setup.expose({
        handleCreated: (entity: RECORD) => created(entity),
        handleDeleted: (entity: RECORD) => deleted(entity),
        handleUpdated: (entity: RECORD) => updated(entity),
        load,
        loadApplied,
        data,
        // A load issued while another is in flight supersedes it, but a
        // caller that narrows the base query still waits for idle before
        // asking, so it can tell its own load from the one already running.
        busy,
    });

    if (loadOnSetup) {
        setupInitialLoad();
    }

    if (
        context.props.realtime !== false && (
            typeof context.socket !== 'boolean' ||
            typeof context.socket === 'undefined' ||
            context.socket
        )
    ) {
        const socketContext : EntitySocketManagerCreateContext<TYPE, RECORD> = {
            type: context.type,
            ...(isObject(context.socket) ? context.socket : {}),
        };

        // A custom event guard already checks the collection's scope.
        const vouched = typeof socketContext.processEvent === 'function';

        function handleSocketEvent(entity: RECORD, operation: 'created' | 'updated') {
            const query = inFlightQuery ?? source.meta.query;

            // No completed load yet. A view may still be resolving its folder.
            if (!query) {
                if (context.props.reload) {
                    scheduleReload();
                }

                return;
            }

            // The source buffers mutations until even superseded loads settle.
            // A buffered match could then replay into a different search.
            if (inFlightQuery || busy.value) {
                scheduleReload();

                return;
            }

            // A held row can still match but move across a page boundary.
            // Let the server place it when a sort key changed or is unknown.
            if (operation === 'updated' && query.sorts.value.length) {
                const previous = data.value[source.findIndex(entity)];
                const orderChanged = previous && query.sorts.value.some(({ name }) => (
                    !hasOwnProperty(previous, name) ||
                    !hasOwnProperty(entity, name) ||
                    previous[name] !== entity[name]
                ));

                if (orderChanged) {
                    scheduleReload();

                    return;
                }
            }

            if (vouched || !isQueryFiltered(query)) {
                const apply = operation === 'created' ? created : updated;

                apply(entity);

                return;
            }

            const matches = matchesQueryFilters(entity, query.filters);

            if (typeof matches === 'undefined') {
                scheduleReload();

                return;
            }

            if (operation === 'created') {
                if (!matches) {
                    return;
                }

                // A socket payload lacks joined data and its sorted position.
                if (query.relations.value.length || query.sorts.value.length) {
                    scheduleReload();
                } else {
                    created(entity);
                }

                return;
            }

            const held = source.findIndex(entity) !== -1;

            if (held && matches) {
                updated(entity);

                return;
            }

            // An unseen row may have left another page, changing total.
            if (held || matches || data.value.length !== total.value) {
                scheduleReload();
            }
        }

        socketContext.onCreated = (entity) => handleSocketEvent(entity, 'created');
        socketContext.onDeleted = deleted;
        socketContext.onUpdated = (entity: RECORD) => handleSocketEvent(entity, 'updated');
        socketContext.realmId = realmId;

        defineEntitySocketManager(socketContext);
    }

    return {
        data,
        busy,
        loading,
        meta,
        total,

        handleCreated: (entity: RECORD) => {
            created(entity);
        },
        handleDeleted: (entity: RECORD) => {
            deleted(entity);
        },
        handleUpdated: (entity: RECORD) => {
            updated(entity);
        },

        render,
        load,
    };
}

export function defineEntityCollectionManager<
    A extends keyof EntityTypeMap,
>(
    context: EntityCollectionManagerCreateContext<A, EntityTypeMap[A]>,
) : EntityCollectionManager<EntityTypeMap[A]> {
    return create(context);
}
