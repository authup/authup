/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { KeyValueOperand } from '@rapiq/adapter-kit';
import type { TypeormKeyResolver } from '@rapiq/adapter-typeorm';
import { keyTableResolver } from '@rapiq/adapter-typeorm';
import type { KeyResolverMap } from '@rapiq/core';
import { defineKeyResolvers, eq, inArray } from '@rapiq/core';
import type {
    EntityManager,
    EntityTarget,
    ObjectLiteral,
    Repository,
} from 'typeorm';
import { In } from 'typeorm';
import { isRowLockSupported } from 'typeorm-extension';
import { ValidationError } from '@authup/errors';
import {
    ATTRIBUTE_CUSTOM_KEYS_MAX,
    AttributeKind,
    AttributeValueType,
    EntityType,
    REALM_PROPERTIES,
    UserAttributeName,
    decodeAttributeValue,
    encodeAttributeValue,
    getPropertyNames,
} from '@authup/core-kit';
import { hasOwnProperty, isObject } from '@authup/kit';
import {
    RealmAttributeEntity,
    RoleAttributeEntity,
    UserAttributeEntity,
} from '../../../../../adapters/database/domains/index.ts';

/**
 * The wildcard prefix an entity's custom attributes are served under
 * (`fields=+attributes`, `filter[attributes.<key>]`, `attributes` in a
 * write body).
 */
export const ATTRIBUTES_RELATION = 'attributes';

type AttributeRow = {
    id: string,
    name: string,
    kind: `${AttributeKind}`,
    valueType: `${AttributeValueType}`,
    value: string | null,
    realmId: string | null,
};

/**
 * The side table holding an entity's attribute rows, and what the entity
 * exposes from it: internal `properties` as top-level fields, custom rows
 * as the `attributes` map.
 */
export type AttributeStore = {
    target: EntityTarget<AttributeRow>,
    foreignKey: string,
    properties?: string[],
    attributes?: boolean,
};

export type AttributeStoreParent = {
    id: string,
    realmId: string | null,
};

function decode(row: AttributeRow) : unknown {
    return decodeAttributeValue(row.valueType, row.value);
}

/**
 * A filter operand of a string property: the parser hands a numeric- or
 * boolean-looking operand over coerced, so its text is compared.
 */
function encodeProperty(operand: unknown) : KeyValueOperand | undefined {
    if (operand === null || typeof operand === 'object') {
        return undefined;
    }

    return {
        value: `${operand}`,
        condition: inArray('valueType', [AttributeValueType.STRING, AttributeValueType.LEGACY]),
    };
}

/**
 * A filter operand of a custom attribute. A string matches string rows. A
 * number or boolean the parser may have coerced from text matches rows of
 * its type and string rows of the same text, since the request cannot tell
 * `123` from `"123"`. A JSON value is never matched. A legacy row matches by
 * its text: a bare one like a string, a JSON-quoted string once rewritten.
 */
function encodeAttribute(operand: unknown) : KeyValueOperand | undefined {
    if (typeof operand === 'string') {
        return {
            value: operand,
            condition: inArray('valueType', [AttributeValueType.STRING, AttributeValueType.LEGACY]),
        };
    }

    if (typeof operand === 'number' && Number.isFinite(operand)) {
        return {
            value: `${operand}`,
            condition: inArray('valueType', [AttributeValueType.NUMBER, AttributeValueType.STRING, AttributeValueType.LEGACY]),
        };
    }

    if (typeof operand === 'boolean') {
        return {
            value: operand ? 'true' : 'false',
            condition: inArray('valueType', [AttributeValueType.BOOLEAN, AttributeValueType.STRING, AttributeValueType.LEGACY]),
        };
    }

    return undefined;
}

/**
 * The key resolvers serving the store on the entity's schema: each
 * property as a flat field, the custom rows as the `attributes.*` map.
 */
export function buildAttributeKeyResolvers(store: AttributeStore) : TypeormKeyResolver[] {
    const resolvers : TypeormKeyResolver[] = [];

    if (store.properties && store.properties.length > 0) {
        resolvers.push(keyTableResolver<AttributeRow>({
            target: store.target,
            foreignKey: store.foreignKey,
            keys: store.properties,
            condition: eq('kind', AttributeKind.INTERNAL),
            decode,
            encode: encodeProperty,
        }));
    }

    if (store.attributes) {
        resolvers.push(keyTableResolver<AttributeRow>({
            target: store.target,
            foreignKey: store.foreignKey,
            prefix: ATTRIBUTES_RELATION,
            condition: eq('kind', AttributeKind.CUSTOM),
            decode,
            encode: encodeAttribute,
        }));
    }

    return resolvers;
}

/**
 * The keys of an entity object the store owns: its properties and the
 * `attributes` map.
 */
export function getAttributeStoreKeys(store: AttributeStore) : string[] {
    return [
        ...(store.properties ?? []),
        ...(store.attributes ? [ATTRIBUTES_RELATION] : []),
    ];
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
    const existing = await repository.findBy({ ...where, name: In(names) } as any);
    const byName = new Map(existing.map((row) => [row.name, row]));

    const removals : AttributeRow[] = [];
    const writes : Partial<AttributeRow>[] = [];

    for (const name of names) {
        const row = byName.get(name);
        const value = input[name];

        if (value === null) {
            if (row) {
                removals.push(row);
            }

            continue;
        }

        writes.push({
            ...row,
            ...where,
            name,
            realmId: parent.realmId,
            ...encodeAttributeValue(value),
        });
    }

    if (kind === AttributeKind.CUSTOM) {
        await assertCustomAttributeCapacity(manager, store, parent.id, writes.filter((row) => !row.id).length, removals.length);
    }

    if (removals.length > 0) {
        await repository.remove(removals);
    }

    if (writes.length > 0) {
        await repository.save(writes as AttributeRow[]);
    }
}

/**
 * Write the store's keys of an entity write: each property and each
 * `attributes` key holding `null` deletes its row, `undefined` leaves it,
 * any other value sets it. Keys the input does not carry are left alone.
 */
export async function writeAttributeStore(
    manager: EntityManager,
    store: AttributeStore,
    parent: AttributeStoreParent,
    input: Record<string, unknown>,
) : Promise<void> {
    if (store.properties) {
        const properties : Record<string, unknown> = {};

        for (const name of store.properties) {
            if (hasOwnProperty(input, name)) {
                properties[name] = input[name];
            }
        }

        await writeKind(manager, store, parent, AttributeKind.INTERNAL, properties);
    }

    const attributes = store.attributes ? input[ATTRIBUTES_RELATION] : undefined;

    if (isObject(attributes)) {
        await writeKind(manager, store, parent, AttributeKind.CUSTOM, attributes);
    }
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
    const properties = store.properties ?? [];
    const attributes = !!options.attributes && !!store.attributes;
    // a projection may leave the id out: nothing to load for such a row
    const targets = entities.filter((entity) => typeof entity.id === 'string');

    if (targets.length === 0 || (!attributes && properties.length === 0)) {
        return;
    }

    const kinds = [
        ...(properties.length > 0 ? [AttributeKind.INTERNAL] : []),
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
            } else if (properties.includes(row.name)) {
                record[row.name] = decode(row);
                set.add(row.name);
            }
        }

        // an unset property is absent, also on an object a write cleared it on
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
) : Promise<T> {
    const input = { ...entity } as Record<string, unknown>;
    const written = getAttributeStoreKeys(store).some((key) => typeof input[key] !== 'undefined');

    // a write of the store alone changes no column, so typeorm would issue
    // no UPDATE: no domain event, no audit row, no new `updatedAt`. The
    // parent is touched so the change is recorded like any other.
    const { updateDateColumn } = repository.metadata;

    if (written && updateDateColumn && input.id) {
        // later than the stored value, also within one millisecond
        const stored = Date.parse(String(input[updateDateColumn.propertyName] ?? ''));
        const now = Date.now();

        (entity as Record<string, unknown>)[updateDateColumn.propertyName] = new Date(
            Number.isNaN(stored) ? now : Math.max(now, stored + 1),
        ).toISOString();
    }

    const write = async (manager: EntityManager) => {
        if (typeof entity.id === 'string' && store.attributes) {
            await preflightCustomAttributes(manager, store, entity.id, input[ATTRIBUTES_RELATION]);
        }

        const saved = await manager.save(repository.target, entity);

        await writeAttributeStore(manager, store, {
            id: saved.id,
            // a realm is its own parent: its rows carry its id as their realm
            realmId: store.foreignKey === 'realmId' ? saved.id : saved.realmId ?? null,
        }, input);

        return saved;
    };

    const { manager } = repository;

    const saved = manager.queryRunner?.isTransactionActive || !isRowLockSupported(manager) ?
        await write(manager) :
        await manager.transaction(write);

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
    properties: getPropertyNames(REALM_PROPERTIES),
};

export const ROLE_ATTRIBUTE_STORE : AttributeStore = {
    target: RoleAttributeEntity,
    foreignKey: 'roleId',
    attributes: true,
};

/**
 * The key resolvers of every schema an attribute store serves, handed to
 * every query: a resolver serves its schema's records at the root and
 * through each relation reaching them (`include=user`).
 */
export const ATTRIBUTE_KEY_RESOLVERS : KeyResolverMap<TypeormKeyResolver> = defineKeyResolvers({
    [EntityType.USER]: buildAttributeKeyResolvers(USER_ATTRIBUTE_STORE),
    [EntityType.ROLE]: buildAttributeKeyResolvers(ROLE_ATTRIBUTE_STORE),
});
