/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { Realm } from '@authup/core-kit';
import { AttributeKind, REALM_MASTER_NAME } from '@authup/core-kit';
import { isEntityConflictError } from '@authup/errors';
import type { Repository } from 'typeorm';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { RealmAttributeEntity, RealmEntity } from '../../../../../src/adapters/database/domains/index.ts';
import type { AttributeStore } from '../../../../../src/app/modules/database/index.ts';
import {
    hydrateAttributeStore,
    pickAttributeStoreKeys,
    saveWithAttributeStore,
} from '../../../../../src/app/modules/database/index.ts';
import { createTestDatabaseApplication } from '../../../../app/index.ts';

const STORE : AttributeStore = {
    target: RealmAttributeEntity,
    foreignKey: 'realmId',
    properties: 'all',
};

describe('app/modules/database/repositories/attribute/store', () => {
    const suite = createTestDatabaseApplication();

    let realms : Repository<Realm>;

    beforeAll(async () => {
        await suite.setup();

        realms = suite.dataSource.getRepository(RealmEntity);
    });

    afterAll(async () => {
        await suite.teardown();
    });

    async function createRealm(properties: Record<string, unknown> = {}) : Promise<Realm> {
        const entity = realms.create({ name: `store-${randomUUID().slice(0, 8)}` });

        Object.assign(entity, properties);

        return saveWithAttributeStore(realms, STORE, entity);
    }

    async function readInternalRows(realmId: string) : Promise<Record<string, string | null>> {
        const rows = await suite.dataSource.getRepository(RealmAttributeEntity).findBy({
            realmId,
            kind: AttributeKind.INTERNAL,
        });

        return Object.fromEntries(rows.map((row) => [row.name, row.value]));
    }

    async function load(id: string) : Promise<Record<string, unknown>> {
        const entity = await realms.findOneByOrFail({ id });

        await hydrateAttributeStore(suite.dataSource.manager, STORE, [entity]);

        return entity as unknown as Record<string, unknown>;
    }

    it('should hydrate every internal row with properties: all, never over a column', async () => {
        const realm = await createRealm();
        const attributes = suite.dataSource.getRepository(RealmAttributeEntity);

        await attributes.save(attributes.create({
            name: 'foo',
            value: 'bar',
            kind: AttributeKind.INTERNAL,
            realmId: realm.id,
        }));
        await attributes.save(attributes.create({
            name: 'name',
            value: 'shadowed',
            kind: AttributeKind.INTERNAL,
            realmId: realm.id,
        }));

        const entity = await load(realm.id);

        expect(entity.foo).toEqual('bar');
        expect(entity.name).toEqual(realm.name);
    });

    it('should pick every non-column key of a write with properties: all', () => {
        const keys = pickAttributeStoreKeys(suite.dataSource.manager, STORE, {
            id: randomUUID(),
            name: 'foo',
            displayName: null,
            foo: 1,
            bar: undefined,
        });

        expect(keys.sort()).toEqual(['bar', 'foo']);
    });

    it('should replace the internal rows the input does not carry', async () => {
        const realm = await createRealm({ a: 0, b: 2 });

        expect(await readInternalRows(realm.id)).toEqual({ a: '0', b: '2' });

        const entity = await realms.findOneByOrFail({ id: realm.id });

        Object.assign(entity, { a: 1 });

        const saved = await saveWithAttributeStore(realms, STORE, entity, { replace: true }) as Realm & Record<string, unknown>;

        expect(await readInternalRows(realm.id)).toEqual({ a: '1' });
        expect(saved.a).toEqual(1);
        expect(saved).not.toHaveProperty('b');
    });

    it('should keep the internal rows the input does not carry by default', async () => {
        const realm = await createRealm({ a: 0, b: 2 });

        const entity = await realms.findOneByOrFail({ id: realm.id });

        Object.assign(entity, { a: 1 });

        await saveWithAttributeStore(realms, STORE, entity);

        expect(await readInternalRows(realm.id)).toEqual({ a: '1', b: '2' });
    });

    it('should replace only the internal rows a predicate names', async () => {
        const realm = await createRealm({
            a: 0,
            b: 2,
            c: 3,
        });

        const entity = await realms.findOneByOrFail({ id: realm.id });

        Object.assign(entity, { d: 4 });

        await saveWithAttributeStore(realms, STORE, entity, { replace: (name) => name === 'b' || name === 'd' });

        expect(await readInternalRows(realm.id)).toEqual({
            a: '0',
            c: '3',
            d: '4',
        });
    });

    it('should answer a unique violation with a conflict of the named entity', async () => {
        const entity = realms.create({ name: REALM_MASTER_NAME });

        Object.assign(entity, { a: 1 });

        await expect(saveWithAttributeStore(realms, STORE, entity, { entity: 'realm' }))
            .rejects
            .toSatisfy((e: unknown) => isEntityConflictError(e));
    });
});
