/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    Aggregate,
    Aggregates,
    Field,
    Fields,
    Group,
    Groups,
    Query,
    isGroupedQuery,
} from '@rapiq/core';
import type { IQuery } from '@rapiq/core';
import { EntityType } from '@authup/core-kit';
import { FakePermissionEvaluator } from '@authup/server-test-kit';
import { describe, expect, it } from 'vitest';
import { clientSchema } from '../../../../src/core/entities/client/schema.ts';
import { eventSchema } from '../../../../src/core/entities/event/schema.ts';
import { roleSchema } from '../../../../src/core/entities/role/schema.ts';
import { userSchema } from '../../../../src/core/entities/user/schema.ts';
import { readRecordAttributeNames, readRequestAttributeNames } from '../../../../src/core/query/names.ts';
import { decodeQuery, schemaRegistry } from '../../../../src/core/query/index.ts';
import {
    RECORD_CHECK_FIELDS,
    ReachCheckField,
    readDefaultFieldNames,
    trimReachCheckFields,
    widenSparseRootProjection,
} from '../../../../src/core/query/projection.ts';

function readFieldNames(query: IQuery): string[] {
    return query.fields.value.map((field) => field.name);
}

function readAddedNames(query: IQuery): string[] {
    return query.fields.value
        .filter((field) => field instanceof ReachCheckField)
        .map((field) => field.name);
}

describe('core/query/projection', () => {
    describe('readDefaultFieldNames', () => {
        // a schema enumerating no column would skip the widening unnoticed
        it.each(schemaRegistry.getAll().map((schema) => [schema.name, schema] as const))(
            'should enumerate the columns of the %s schema',
            (_name, schema) => {
                const names = readDefaultFieldNames(schema);

                expect(names).toBeDefined();
                expect(names!.length).toBeGreaterThan(0);
            },
        );
    });

    describe('RECORD_CHECK_FIELDS', () => {
        // columns no check may load, whatever a schema allows
        const NEVER_LOADED = ['secret', 'encryptionKey', 'certificate'];

        it('should name registered schemas only', () => {
            const names = schemaRegistry.getAll().map((schema) => schema.name);

            expect(Object.keys(RECORD_CHECK_FIELDS).filter((name) => !names.includes(name))).toEqual([]);
        });

        it.each(schemaRegistry.getAll().map((schema) => [schema.name, schema] as const))(
            'should declare loadable columns for the %s schema',
            async (name, schema) => {
                const declared = RECORD_CHECK_FIELDS[name as keyof typeof RECORD_CHECK_FIELDS] ?? [];

                if (declared.length === 0) {
                    return;
                }

                expect(schema.fields.hasDefaults()).toBe(true);

                for (const column of declared) {
                    expect(schema.fields.allowed).toContain(column);
                    expect(schema.fields.default).not.toContain(column);
                    expect(NEVER_LOADED).not.toContain(column);
                }

                // a gated column takes a verdict from the schema's hook; an
                // actor without a grant is refused it or handed a condition
                const evaluator = new FakePermissionEvaluator();

                evaluator.setCompileResult({ verdict: 'deny' });

                const parsed = await decodeQuery(
                    { fields: declared.map((column) => `+${column}`).join(',') },
                    { schema, actor: { permissionEvaluator: evaluator } },
                );

                for (const column of declared) {
                    const field = parsed.fields.value.find((item) => item.name === column);

                    expect(field).toBeDefined();
                    expect(field!.condition).toBeUndefined();
                }
            },
        );

        it('should treat the client secret as a gated column', async () => {
            const evaluator = new FakePermissionEvaluator();

            evaluator.setCompileResult({ verdict: 'deny' });

            const parsed = await decodeQuery(
                { fields: '+secret' },
                { schema: clientSchema, actor: { permissionEvaluator: evaluator } },
            );
            const field = parsed.fields.value.find((item) => item.name === 'secret');

            expect(!field || !!field.condition).toBe(true);
        });
    });

    describe('widenSparseRootProjection', () => {
        it('should load a declared column on an unprojected read', async () => {
            const parsed = await decodeQuery({}, { schema: userSchema });
            const widened = widenSparseRootProjection(parsed, userSchema);

            expect(readAddedNames(widened)).toEqual(['email']);
            expect(readFieldNames(widened).filter((name) => name !== 'email')).toEqual(readFieldNames(parsed));
            expect(readRequestAttributeNames({ id: 1, email: 'a@example.com' }, userSchema, widened)).toEqual(['id']);
        });

        it('should load a declared column next to the defaults on a projected read', async () => {
            const parsed = await decodeQuery({ fields: 'id' }, { schema: userSchema });
            const added = readAddedNames(widenSparseRootProjection(parsed, userSchema));

            expect(added).toContain('email');
            expect(added).toContain('name');
        });

        it('should name the keys the query filters and sorts by', async () => {
            const parsed = await decodeQuery(
                {
                    fields: 'id',
                    filter: { displayName: 'a' },
                    sort: 'name',
                },
                { schema: userSchema },
            );

            expect(readRequestAttributeNames({ id: 1 }, userSchema, parsed)).toEqual(['id', 'displayName', 'name']);
            expect(readRecordAttributeNames({ id: 1 }, roleSchema, parsed, 'user')).toEqual(['id']);
        });

        it('should leave a requested declared column a response column', async () => {
            const parsed = await decodeQuery({ fields: 'id,email' }, { schema: userSchema });
            const widened = widenSparseRootProjection(parsed, userSchema);

            expect(readFieldNames(widened)).toContain('email');
            expect(readAddedNames(widened)).not.toContain('email');
            expect(readRequestAttributeNames({ id: 1, email: 'a@example.com' }, userSchema, widened)).toEqual(['id', 'email']);
        });

        it('should load no declared column on a grouped query', () => {
            const grouped = new Query({
                fields: new Fields([new Field('id')]),
                groups: new Groups([new Group({
                    name: 'realmId',
                    lowering: {
                        fn: undefined,
                        field: 'realmId',
                        args: [],
                    },
                })]),
            });

            expect(isGroupedQuery(grouped)).toBe(true);
            expect(widenSparseRootProjection(grouped, userSchema)).toBe(grouped);
        });

        it('should load every default column the projection left out', async () => {
            const parsed = await decodeQuery({ fields: 'id' }, { schema: roleSchema });
            const widened = widenSparseRootProjection(parsed, roleSchema);

            expect(widened).not.toBe(parsed);
            expect([...readFieldNames(widened)].sort()).toEqual([...readDefaultFieldNames(roleSchema)!].sort());

            const added = readAddedNames(widened);

            // the columns the schema requires are requested ones already
            expect(added).not.toContain('id');
            expect([...added].sort()).toEqual(
                readDefaultFieldNames(roleSchema)!.filter((name) => name !== 'id' && !roleSchema.fields.required.includes(name)).sort(),
            );

            const requested = widened.fields.value.find((field) => field.name === 'id');

            expect(requested).toBeInstanceOf(Field);
            expect(requested).not.toBeInstanceOf(ReachCheckField);
        });

        it('should leave the input query untouched', async () => {
            const parsed = await decodeQuery({ fields: 'id' }, { schema: roleSchema });

            widenSparseRootProjection(parsed, roleSchema);

            expect(readFieldNames(parsed)).toEqual(['id', 'realmId', 'clientId']);
        });

        it('should return a query without a projection as is', async () => {
            const parsed = await decodeQuery({}, { schema: clientSchema });

            expect(widenSparseRootProjection(parsed, clientSchema)).toBe(parsed);
        });

        it('should return a projection naming every default column as is', async () => {
            const parsed = await decodeQuery(
                { fields: readDefaultFieldNames(roleSchema)!.join(',') },
                { schema: roleSchema },
            );

            expect(widenSparseRootProjection(parsed, roleSchema)).toBe(parsed);
        });

        it('should return a grouped query as is', () => {
            const grouped = new Query({
                fields: new Fields([new Field('id')]),
                groups: new Groups([new Group({
                    name: 'bucket',
                    params: ['createdAt', 'day'],
                    lowering: {
                        fn: 'bucket',
                        field: 'createdAt',
                        args: ['day'],
                    },
                })]),
                aggregates: new Aggregates([new Aggregate({
                    name: 'count',
                    lowering: {
                        fn: 'count',
                        field: undefined,
                        args: [],
                    },
                })]),
            });

            expect(isGroupedQuery(grouped)).toBe(true);
            expect(widenSparseRootProjection(grouped, roleSchema)).toBe(grouped);
        });

        it('should never add an undeclared column the schema does not default', async () => {
            const parsed = await decodeQuery({ fields: 'id' }, { schema: clientSchema });
            const widened = widenSparseRootProjection(parsed, clientSchema);
            const names = readFieldNames(widened);

            expect(names).toContain('name');
            expect(names).toContain('realmId');
            expect(names).not.toContain('secret');
        });

        it('should only add root columns', async () => {
            const parsed = await decodeQuery({ fields: 'id', include: 'realm' }, { schema: roleSchema });
            const widened = widenSparseRootProjection(parsed, roleSchema);

            expect(readAddedNames(widened).every((name) => !name.includes('.'))).toBe(true);
        });

        it('should add a retained column as a response column', async () => {
            const parsed = await decodeQuery({ fields: 'id' }, { schema: roleSchema });
            const widened = widenSparseRootProjection(parsed, roleSchema, ['realmId']);

            expect(readFieldNames(widened)).toContain('realmId');
            expect(readAddedNames(widened)).not.toContain('realmId');
            expect(readAddedNames(widened)).toContain('name');
        });
    });

    describe('readRequestAttributeNames', () => {
        it('should answer the keys the response keeps', async () => {
            const parsed = await decodeQuery({ fields: 'id' }, { schema: roleSchema });
            const widened = widenSparseRootProjection(parsed, roleSchema);
            const row = { id: 1, name: 'a' };

            expect(readRequestAttributeNames(row, roleSchema, widened)).toEqual(['id']);
            expect(row).toEqual({ id: 1, name: 'a' });
        });

        it('should keep a column the query did not add', async () => {
            const parsed = await decodeQuery({ fields: 'id' }, { schema: roleSchema });
            const widened = widenSparseRootProjection(parsed, roleSchema, ['realmId']);

            expect(readRequestAttributeNames({
                id: 1,
                name: 'a',
                realmId: null,
            }, roleSchema, widened)).toEqual(['id', 'realmId']);
        });

        it('should answer every key of an unprojected row', async () => {
            const parsed = await decodeQuery({}, { schema: roleSchema });

            expect(readRequestAttributeNames({
                id: 1,
                name: 'a',
                realm: { id: 2, name: 'b' },
            }, roleSchema, parsed)).toEqual(['id', 'name', 'realm.id', 'realm.name']);
        });

        it('should name a document column by the column and a map by its keys', async () => {
            const parsed = await decodeQuery({}, { schema: eventSchema });

            expect(readRequestAttributeNames({ id: 1, data: { a: { b: 1 } } }, eventSchema, parsed)).toEqual(['id', 'data']);
            expect(readRequestAttributeNames({
                id: 1,
                user: { attributes: { salary: 1 } },
            }, schemaRegistry.get(EntityType.USER_ROLE)!, parsed)).toEqual(['id', 'user.attributes.salary']);
        });
    });

    describe('the client summary of a row', () => {
        it.each([EntityType.SESSION_TOKEN, EntityType.CONSENT])('should name its fields on a %s', async (type) => {
            const schema = schemaRegistry.get(type)!;
            const row = { id: 1, client: { id: 2, name: 'a' } };
            const names = ['id', 'client.id', 'client.name'];

            expect(readRecordAttributeNames(row, schema)).toEqual(names);
            expect(readRequestAttributeNames(row, schema, await decodeQuery({}, { schema }))).toEqual(names);
        });
    });

    describe('trimReachCheckFields', () => {
        it('should remove the root columns the widening added, not the required ones', async () => {
            const parsed = await decodeQuery({ fields: 'id' }, { schema: roleSchema });
            const widened = widenSparseRootProjection(parsed, roleSchema);
            const rows = [
                {
                    id: 1,
                    name: 'a',
                    realmId: null,
                },
                {
                    id: 2,
                    name: 'b',
                    realmId: 'x',
                },
            ];

            trimReachCheckFields(rows, widened);

            expect(rows).toEqual([{ id: 1, realmId: null }, { id: 2, realmId: 'x' }]);
        });
    });

    describe('readRecordAttributeNames', () => {
        it('should name a column by its name, a stored document included', () => {
            expect(readRecordAttributeNames({
                id: 1,
                name: 'a',
                data: { reason: 'x', nested: { deep: 1 } },
            }, eventSchema)).toEqual(['id', 'name', 'data']);
        });

        it('should name the keys of a map and the columns of a relation', () => {
            expect(readRecordAttributeNames({
                id: 1,
                attributes: { salary: 1, profile: { note: 'x' } },
                realm: { id: 2, name: 'master' },
            }, userSchema)).toEqual(['id', 'attributes.salary', 'attributes.profile', 'realm.id', 'realm.name']);
        });

        it('should name an absent relation by its own name', () => {
            expect(readRecordAttributeNames({ id: 1, realm: null }, userSchema)).toEqual(['id', 'realm']);
        });

        it('should leave out the columns a query loaded for the check alone', async () => {
            const parsed = widenSparseRootProjection(await decodeQuery({ fields: 'id' }, { schema: userSchema }), userSchema);

            expect(readRecordAttributeNames({
                id: 1,
                name: 'a',
                email: 'a@example.com',
            }, userSchema, parsed)).toEqual(['id']);
        });
    });
});
