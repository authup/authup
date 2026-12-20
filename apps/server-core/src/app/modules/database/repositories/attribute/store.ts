/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { KeyValueOperand, KeyValueSourceOptions } from '@rapiq/adapter-kit';
import type { TypeormKeyResolver } from '@rapiq/adapter-typeorm';
import { TypeormKeyTableResolver } from '@rapiq/adapter-typeorm';
import type { KeyResolverMap } from '@rapiq/core';
import { defineKeyResolvers, eq, inArray } from '@rapiq/core';
import type {
    EntityManager,
    EntityMetadata,
    EntityTarget,
    ObjectLiteral,
    Repository,
} from 'typeorm';
import { In } from 'typeorm';
import { isDatabaseUniqueViolationError, isRowLockSupported } from 'typeorm-extension';
import { resolveRowWriteLockMode } from '../helpers.ts';
import { EntityConflictError, ValidationError } from '@authup/errors';
import {
    ATTRIBUTE_CUSTOM_KEYS_MAX,
    AttributeKind,
    AttributeValueType,
    EntityType,
    IDENTITY_PROVIDER_PROPERTY_NAMES_ALL,
    RealmAttributeName,
    UserAttributeName,
    decodeAttributeValue,
} from '@authup/core-kit';
import { hasOwnProperty, isObject } from '@authup/kit';
import type { AttributeColumns } from '../../../../../adapters/database/helpers/index.ts';
import { encodeAttributeColumns, hashAttributeValue } from '../../../../../adapters/database/helpers/index.ts';
import { POLICY_OPTION_NAMES } from '../../../../../core/entities/policy/constants.ts';
import { IDENTITY_PROVIDER_SECRET_ATTRIBUTES } from '../../../../../core/identity/provider/constants.ts';
import {
    IdentityProviderAttributeEntity,
    PolicyAttributeEntity,
    RealmAttributeEntity,
    RoleAttributeEntity,
    UserAttributeEntity,
} from '../../../../../adapters/database/domains/index.ts';
import type { AttributeStoreRow } from './types.ts';

/**
 * The wildcard prefix an entity's custom attributes are served under
 * (`fields=+attributes`, `filter[attributes.<key>]`, `attributes` in a
 * write body).
 */
export const ATTRIBUTES_RELATION = 'attributes';

/**
 * The side table holding an entity's attribute rows, and what the entity
 * exposes from it: internal `properties` as top-level fields, custom rows
 * as the `attributes` map. `properties: 'all'` makes every internal row a
 * property, and every key of a write that is no column or relation of the
 * parent.
 */
export type AttributeStore = {
    target: EntityTarget<AttributeStoreRow>,
    foreignKey: string,
    properties?: string[] | 'all',
    attributes?: boolean,
    /**
     * Names stored without a `value_hash`: a secret is never filtered on,
     * and its hash would answer a guess offline.
     */
    unhashed?: readonly string[],
};

export type AttributeStoreParent = {
    id: string,
    realmId: string | null,
};

export type AttributeStoreSaveOptions = {
    /**
     * `true` deletes every internal row whose name the write does not
     * carry; a predicate deletes the internal rows it names. A row the
     * write carries is never deleted.
     */
    replace?: boolean | ((name: string) => boolean),
    /**
     * Answer a unique violation with a conflict of this entity.
     */
    entity?: string,
};

function decode(row: AttributeStoreRow) : unknown {
    return decodeAttributeValue(row.valueType, row.value);
}

/**
 * Whether a stored row already holds the columns a write would store. The
 * hash counts too, so a row written before it existed gets it on its next
 * write even when its value is unchanged.
 */
function isRowCurrent(row: AttributeStoreRow, columns: AttributeColumns, realmId: string | null) : boolean {
    return row.valueType === columns.valueType &&
        row.value === columns.value &&
        (row.valueHash ?? null) === columns.valueHash &&
        row.realmId === realmId;
}

/**
 * A filter compares the operand's text through its hash: the value
 * column has no length bound an index could hold, the `(kind, name,
 * value_hash)` index serves the hash.
 */
function hashOperand(text: string) : string {
    return hashAttributeValue(text) as string;
}

function encodeColumns(store: AttributeStore, name: string, value: unknown) : AttributeColumns {
    return encodeAttributeColumns(value, { hashed: !store.unhashed?.includes(name) });
}

/**
 * The rows matching `where`, with the `value_hash` no read selects, so
 * `isRowCurrent` can compare it.
 */
function findRows(repository: Repository<AttributeStoreRow>, where: Record<string, unknown>) : Promise<AttributeStoreRow[]> {
    return repository.find({
        where: where as any,
        select: Object.fromEntries(repository.metadata.columns.map((column) => [column.propertyName, true])) as any,
    });
}

/**
 * A filter operand of a property or a custom attribute, as the hash
 * `value_hash` holds, compared without a case fold: the hash is
 * case-insensitive by construction, and the `lower()` a folded
 * comparison renders on postgres would keep the index from serving it.
 * A string matches string rows. A number or boolean the parser may have
 * coerced from text matches rows of its type and string rows of the same
 * text, since the request cannot tell `123` from `"123"`. A JSON value is
 * never matched, and neither is a legacy row: it has no hash until it is
 * typed, at boot (`convertLegacyAttributes`) or by its next write.
 */
function encodeOperand(operand: unknown) : KeyValueOperand | undefined {
    if (typeof operand === 'string') {
        return {
            value: hashOperand(operand),
            condition: eq('valueType', AttributeValueType.STRING),
            fold: false,
        };
    }

    if (typeof operand === 'number' && Number.isFinite(operand)) {
        return {
            value: hashOperand(`${operand}`),
            condition: inArray('valueType', [AttributeValueType.NUMBER, AttributeValueType.STRING]),
            fold: false,
        };
    }

    if (typeof operand === 'boolean') {
        return {
            value: hashOperand(operand ? 'true' : 'false'),
            condition: inArray('valueType', [AttributeValueType.BOOLEAN, AttributeValueType.STRING]),
            fold: false,
        };
    }

    return undefined;
}

/**
 * The key-value sources serving the store on the entity's schema: each
 * property as a flat field, the custom rows as the `attributes.*` map. A
 * store of `properties: 'all'` serves the `keys` named. Backend-neutral,
 * so the in-memory replay of a service spec serves the keys exactly like
 * the SQL read.
 */
export function buildAttributeKeySources(store: AttributeStore, keys?: string[]) : KeyValueSourceOptions<AttributeStoreRow>[] {
    const sources : KeyValueSourceOptions<AttributeStoreRow>[] = [];
    const properties = store.properties === 'all' ? keys : store.properties;

    if (properties && properties.length > 0) {
        sources.push({
            keys: properties,
            condition: eq('kind', AttributeKind.INTERNAL),
            filterColumn: 'valueHash',
            decode,
            encode: encodeOperand,
        });
    }

    if (store.attributes) {
        sources.push({
            prefix: ATTRIBUTES_RELATION,
            condition: eq('kind', AttributeKind.CUSTOM),
            filterColumn: 'valueHash',
            decode,
            encode: encodeOperand,
        });
    }

    return sources;
}

/**
 * The key resolvers serving the store on the entity's schema
 * ({@link buildAttributeKeySources}).
 */
export function buildAttributeKeyResolvers(store: AttributeStore, keys?: string[]) : TypeormKeyResolver[] {
    return buildAttributeKeySources(store, keys).map((source) => new TypeormKeyTableResolver({
        ...source,
        target: store.target,
        foreignKey: store.foreignKey,
    }));
}

/**
 * The metadata of the entity the store's rows belong to: the target of
 * the relation behind `foreignKey`.
 */
function getParentMetadata(
    manager: EntityManager,
    store: Pick<AttributeStore, 'foreignKey'> & { target: EntityTarget<ObjectLiteral> },
) : EntityMetadata {
    const metadata = manager.connection.getMetadata(store.target);
    const column = metadata.findColumnWithPropertyName(store.foreignKey);
    const relation = metadata.manyToOneRelations.find(
        (candidate) => candidate.joinColumns.some((joinColumn) => joinColumn.databaseName === column?.databaseName),
    );

    if (!relation) {
        throw new Error(`The attribute store column ${store.foreignKey} references no entity.`);
    }

    return relation.inverseEntityMetadata;
}

function isParentKey(metadata: EntityMetadata, name: string) : boolean {
    return !!metadata.findColumnWithPropertyName(name) ||
        !!metadata.findRelationWithPropertyPath(name);
}

/**
 * Whether a key of the parent entity is one of the store's properties.
 */
function isPropertyKey(store: AttributeStore, parent: EntityMetadata, name: string) : boolean {
    if (store.properties === 'all') {
        return name !== ATTRIBUTES_RELATION && !isParentKey(parent, name);
    }

    return !!store.properties && store.properties.includes(name);
}

/**
 * The own keys of an entity object the store owns: its properties and
 * the `attributes` map.
 */
export function pickAttributeStoreKeys(
    manager: EntityManager,
    store: AttributeStore,
    input: Record<string, any>,
) : string[] {
    const parent = getParentMetadata(manager, store);

    return Object.keys(input).filter((name) => (name === ATTRIBUTES_RELATION ?
        !!store.attributes :
        isPropertyKey(store, parent, name)));
}

/**
 * typeorm's `create` and `merge` copy columns only: the store's keys of
 * `data` are carried onto `entity` here.
 */
export function carryAttributeStoreKeys<T extends ObjectLiteral>(
    manager: EntityManager,
    store: AttributeStore,
    entity: T,
    data: Partial<T>,
) : T {
    for (const key of pickAttributeStoreKeys(manager, store, data)) {
        (entity as Record<string, unknown>)[key] = (data as Record<string, unknown>)[key];
    }

    return entity;
}

/**
 * Lock the parent row of an attribute write before its custom attributes are
 * counted (#4031): on mysql and postgres concurrent writers then count one
 * after another. A recount after the write would not see a concurrent insert
 * under READ COMMITTED or REPEATABLE READ. better-sqlite3 takes no lock and
 * opens no transaction here: it serializes statements, not the count and the
 * insert, so two writers interleaving between them can both insert at the
 * bound. The bound is racy there (a development database).
 *
 * The lock must be the transaction's first read: on mysql (REPEATABLE READ)
 * the count is a consistent read whose snapshot starts at the first
 * non-locking read, so a plain read before the lock would count from a
 * snapshot older than the lock. A locking count is no way out: postgres
 * refuses FOR SHARE with an aggregate.
 */
export async function lockAttributeParent(
    manager: EntityManager,
    store: Pick<AttributeStore, 'foreignKey'> & { target: EntityTarget<ObjectLiteral> },
    parentId: string,
) : Promise<void> {
    if (!isRowLockSupported(manager)) {
        return;
    }

    const parent = getParentMetadata(manager, store);

    await manager.createQueryBuilder(parent.target, 'parent')
        .select('parent.id')
        .where('parent.id = :id', { id: parentId })
        .setLock(resolveRowWriteLockMode(manager))
        .getRawOne();
}

/**
 * Refuse a write that leaves an entity holding more than
 * `ATTRIBUTE_CUSTOM_KEYS_MAX` custom attributes.
 */
async function assertCustomAttributeCapacity(
    manager: EntityManager,
    store: AttributeStore,
    parentId: string,
    added: number,
    removed: number,
) : Promise<void> {
    if (added === 0) {
        return;
    }

    const count = await manager.getRepository(store.target).countBy({
        [store.foreignKey]: parentId,
        kind: AttributeKind.CUSTOM,
    } as any);

    if (count - removed + added > ATTRIBUTE_CUSTOM_KEYS_MAX) {
        throw new ValidationError(`An entity holds at most ${ATTRIBUTE_CUSTOM_KEYS_MAX} custom attributes.`);
    }
}

/**
 * The capacity check of a custom attributes write, ahead of the parent's
 * save: without a transaction (better-sqlite3) a refusal after it would
 * leave the parent's changes stored.
 */
async function preflightCustomAttributes(
    manager: EntityManager,
    store: AttributeStore,
    parentId: string,
    input: unknown,
) : Promise<void> {
    if (!isObject(input)) {
        return;
    }

    const names = Object.keys(input).filter((name) => typeof input[name] !== 'undefined');

    if (names.length === 0) {
        return;
    }

    // the first read of the write's transaction (see lockAttributeParent)
    await lockAttributeParent(manager, store, parentId);

    const existing = await manager.getRepository(store.target).findBy({
        [store.foreignKey]: parentId,
        kind: AttributeKind.CUSTOM,
        name: In(names),
    } as any);
    const stored = new Set(existing.map((row) => row.name));

    await assertCustomAttributeCapacity(
        manager,
        store,
        parentId,
        names.filter((name) => input[name] !== null && !stored.has(name)).length,
        names.filter((name) => input[name] === null && stored.has(name)).length,
    );
}

async function writeKind(
    manager: EntityManager,
    store: AttributeStore,
    parent: AttributeStoreParent,
    kind: `${AttributeKind}`,
    input: Record<string, unknown>,
) : Promise<void> {
    const names = Object.keys(input).filter((name) => typeof input[name] !== 'undefined');

    if (names.length === 0) {
        return;
    }

    const repository = manager.getRepository(store.target);
    const where = { [store.foreignKey]: parent.id, kind } as Record<string, unknown>;
    const existing = await findRows(repository, { ...where, name: In(names) });
    const byName = new Map(existing.map((row) => [row.name, row]));

    const removals : AttributeStoreRow[] = [];
    const writes : Partial<AttributeStoreRow>[] = [];

    for (const name of names) {
        const row = byName.get(name);
        const value = input[name];

        if (value === null) {
            if (row) {
                removals.push(row);
            }

            continue;
        }

        const columns = encodeColumns(store, name, value);

        if (row && isRowCurrent(row, columns, parent.realmId)) {
            continue;
        }

        writes.push({
            ...row,
            ...where,
            name,
            realmId: parent.realmId,
            ...columns,
        });
    }

    if (kind === AttributeKind.CUSTOM) {
        await assertCustomAttributeCapacity(manager, store, parent.id, writes.filter((row) => !row.id).length, removals.length);
    }

    if (removals.length > 0) {
        await repository.remove(removals);
    }

    if (writes.length > 0) {
        await repository.save(writes as AttributeStoreRow[]);
    }
}

async function replaceProperties(
    manager: EntityManager,
    store: AttributeStore,
    parent: AttributeStoreParent,
    carried: Record<string, unknown>,
    replace: true | ((name: string) => boolean),
) : Promise<void> {
    const repository = manager.getRepository(store.target);
    const rows = await repository.findBy({
        [store.foreignKey]: parent.id,
        kind: AttributeKind.INTERNAL,
    } as any);

    const removals = rows.filter((row) => {
        if (typeof carried[row.name] !== 'undefined' && carried[row.name] !== null) {
            return false;
        }

        return replace === true || replace(row.name);
    });

    if (removals.length > 0) {
        await repository.remove(removals);
    }
}

/**
 * Write the store's keys of an entity write: each property and each
 * `attributes` key holding `null` deletes its row, `undefined` leaves it,
 * any other value sets it. Keys the input does not carry are left alone,
 * unless `replace` deletes the internal rows among them.
 */
export async function writeAttributeStore(
    manager: EntityManager,
    store: AttributeStore,
    parent: AttributeStoreParent,
    input: Record<string, unknown>,
    options: Pick<AttributeStoreSaveOptions, 'replace'> = {},
) : Promise<void> {
    const { properties, attributes } = splitAttributeStoreInput(manager, store, input);

    if (properties) {
        await writeKind(manager, store, parent, AttributeKind.INTERNAL, properties);

        if (options.replace) {
            await replaceProperties(manager, store, parent, properties, options.replace);
        }
    }

    if (attributes) {
        await writeKind(manager, store, parent, AttributeKind.CUSTOM, attributes);
    }
}

function splitAttributeStoreInput(
    manager: EntityManager,
    store: AttributeStore,
    input: Record<string, unknown>,
) : { properties?: Record<string, unknown>, attributes?: Record<string, unknown> } {
    let properties : Record<string, unknown> | undefined;

    if (store.properties) {
        const metadata = getParentMetadata(manager, store);

        properties = {};

        for (const [name, value] of Object.entries(input)) {
            if (isPropertyKey(store, metadata, name)) {
                properties[name] = value;
            }
        }
    }

    const attributes = store.attributes ? input[ATTRIBUTES_RELATION] : undefined;

    return {
        properties,
        attributes: isObject(attributes) ? attributes : undefined,
    };
}

/**
 * Whether writing the input would add, change or delete a stored row.
 */
async function isAttributeStoreChanged(
    manager: EntityManager,
    store: AttributeStore,
    parent: AttributeStoreParent,
    input: Record<string, unknown>,
    options: Pick<AttributeStoreSaveOptions, 'replace'>,
) : Promise<boolean> {
    const { properties, attributes } = splitAttributeStoreInput(manager, store, input);
    const repository = manager.getRepository(store.target);

    const isKindChanged = (rows: AttributeStoreRow[], values: Record<string, unknown>) => {
        const byName = new Map(rows.map((row) => [row.name, row]));

        return Object.keys(values).some((name) => {
            const value = values[name];
            const row = byName.get(name);

            if (typeof value === 'undefined') {
                return false;
            }

            if (value === null) {
                return !!row;
            }

            return !row || !isRowCurrent(row, encodeColumns(store, name, value), parent.realmId);
        });
    };

    if (properties) {
        const rows = await findRows(repository, {
            [store.foreignKey]: parent.id,
            kind: AttributeKind.INTERNAL,
        });

        if (isKindChanged(rows, properties)) {
            return true;
        }

        const { replace } = options;
        const replaced = !!replace && rows.some((row) => {
            if (typeof properties[row.name] !== 'undefined' && properties[row.name] !== null) {
                return false;
            }

            return replace === true || replace(row.name);
        });

        if (replaced) {
            return true;
        }
    }

    if (attributes) {
        const names = Object.keys(attributes);
        const rows = names.length > 0 ?
            await findRows(repository, {
                [store.foreignKey]: parent.id,
                kind: AttributeKind.CUSTOM,
                name: In(names),
            }) :
            [];

        if (isKindChanged(rows, attributes)) {
            return true;
        }
    }

    return false;
}

/**
 * Load the store onto rows read outside a query (a read by id or name, the
 * saved row): every property set, the whole `attributes` map when asked
 * for. An unset property is absent.
 */
export async function hydrateAttributeStore<T extends ObjectLiteral>(
    manager: EntityManager,
    store: AttributeStore,
    entities: T[],
    options: { attributes?: boolean } = {},
) : Promise<void> {
    const hasProperties = store.properties === 'all' || (!!store.properties && store.properties.length > 0);
    const attributes = !!options.attributes && !!store.attributes;
    // a projection may leave the id out: nothing to load for such a row
    const targets = entities.filter((entity) => typeof entity.id === 'string');

    if (targets.length === 0 || (!attributes && !hasProperties)) {
        return;
    }

    const parent = getParentMetadata(manager, store);

    const kinds = [
        ...(hasProperties ? [AttributeKind.INTERNAL] : []),
        ...(attributes ? [AttributeKind.CUSTOM] : []),
    ];

    const rows = await manager.getRepository(store.target).findBy({
        [store.foreignKey]: In(targets.map((entity) => entity.id)),
        kind: In(kinds),
    } as any);

    const byParent = Map.groupBy(rows, (row) => (row as Record<string, unknown>)[store.foreignKey] as string);

    for (const entity of targets) {
        const record = entity as Record<string, unknown>;
        const map : Record<string, unknown> = {};
        const set = new Set<string>();

        for (const row of byParent.get(record.id as string) ?? []) {
            if (row.kind === AttributeKind.CUSTOM) {
                map[row.name] = decode(row);
            } else if (isPropertyKey(store, parent, row.name)) {
                record[row.name] = decode(row);
                set.add(row.name);
            }
        }

        // an unset property is absent, also on an object a write cleared it on
        const properties = store.properties === 'all' ?
            Object.keys(record).filter((name) => isPropertyKey(store, parent, name)) :
            store.properties ?? [];

        for (const name of properties) {
            if (!set.has(name)) {
                delete record[name];
            }
        }

        if (attributes) {
            record[ATTRIBUTES_RELATION] = map;
        }
    }
}

/**
 * Save an entity row and the store's keys it carries in one transaction:
 * joined when one is open on the manager, none on better-sqlite3, whose
 * one shared query runner would nest it (the `isRowLockSupported` rule).
 * Afterwards the entity carries its stored properties, and its
 * `attributes` when the write named them.
 */
export async function saveWithAttributeStore<T extends ObjectLiteral>(
    repository: Repository<T>,
    store: AttributeStore,
    entity: T,
    options: AttributeStoreSaveOptions = {},
) : Promise<T> {
    const input = { ...entity } as Record<string, unknown>;

    // a realm is its own parent: its rows carry its id as their realm
    const parentOf = (row: Record<string, any>) : AttributeStoreParent => ({
        id: row.id,
        realmId: store.foreignKey === 'realmId' ? row.id : row.realmId ?? null,
    });

    const write = async (manager: EntityManager) => {
        if (typeof entity.id === 'string' && store.attributes) {
            await preflightCustomAttributes(manager, store, entity.id, input[ATTRIBUTES_RELATION]);
        }

        // a write of the store alone changes no column, so typeorm would
        // issue no UPDATE: no domain event, no audit row, no new
        // `updatedAt`. The parent is touched so the change is recorded like
        // any other; a write changing no row touches nothing.
        const { updateDateColumn } = repository.metadata;

        if (
            updateDateColumn &&
            typeof entity.id === 'string' &&
            await isAttributeStoreChanged(manager, store, parentOf(input), input, options)
        ) {
            // later than the stored value, also within one millisecond
            const stored = Date.parse(String(input[updateDateColumn.propertyName] ?? ''));
            const now = Date.now();

            (entity as Record<string, unknown>)[updateDateColumn.propertyName] = new Date(
                Number.isNaN(stored) ? now : Math.max(now, stored + 1),
            ).toISOString();
        }

        const saved = await manager.save(repository.target, entity);

        await writeAttributeStore(manager, store, parentOf(saved), input, options);

        return saved;
    };

    const { manager } = repository;

    let saved : T;

    try {
        saved = manager.queryRunner?.isTransactionActive || !isRowLockSupported(manager) ?
            await write(manager) :
            await manager.transaction(write);
    } catch (e) {
        if (options.entity && isDatabaseUniqueViolationError(e)) {
            throw new EntityConflictError({ entity: options.entity });
        }

        throw e;
    }

    // the saved row carries its stored properties whatever the write
    // named; the `attributes` map when the write named it
    await hydrateAttributeStore(repository.manager, store, [saved], { attributes: hasOwnProperty(input, ATTRIBUTES_RELATION) });

    return saved;
}

export const USER_ATTRIBUTE_STORE : AttributeStore = {
    target: UserAttributeEntity,
    foreignKey: 'userId',
    properties: Object.values(UserAttributeName),
    attributes: true,
};

export const REALM_ATTRIBUTE_STORE : AttributeStore = {
    target: RealmAttributeEntity,
    foreignKey: 'realmId',
    properties: Object.values(RealmAttributeName),
};

export const ROLE_ATTRIBUTE_STORE : AttributeStore = {
    target: RoleAttributeEntity,
    foreignKey: 'roleId',
    attributes: true,
};

export const POLICY_ATTRIBUTE_STORE : AttributeStore = {
    target: PolicyAttributeEntity,
    foreignKey: 'policyId',
    properties: 'all',
};

export const IDENTITY_PROVIDER_ATTRIBUTE_STORE : AttributeStore = {
    target: IdentityProviderAttributeEntity,
    foreignKey: 'providerId',
    properties: IDENTITY_PROVIDER_PROPERTY_NAMES_ALL,
    unhashed: IDENTITY_PROVIDER_SECRET_ATTRIBUTES,
};

/**
 * The key resolvers of every schema an attribute store serves, handed to
 * every query: a resolver serves its schema's records at the root and
 * through each relation reaching them (`include=user`).
 */
export const ATTRIBUTE_KEY_RESOLVERS : KeyResolverMap<TypeormKeyResolver> = defineKeyResolvers({
    [EntityType.USER]: buildAttributeKeyResolvers(USER_ATTRIBUTE_STORE),
    [EntityType.ROLE]: buildAttributeKeyResolvers(ROLE_ATTRIBUTE_STORE),
    [EntityType.REALM]: buildAttributeKeyResolvers(REALM_ATTRIBUTE_STORE),
    [EntityType.IDENTITY_PROVIDER]: buildAttributeKeyResolvers(IDENTITY_PROVIDER_ATTRIBUTE_STORE),
    [EntityType.POLICY]: buildAttributeKeyResolvers(POLICY_ATTRIBUTE_STORE, [...POLICY_OPTION_NAMES]),
});
