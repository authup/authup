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
import type { IQuery, Schema } from '@rapiq/core';
import { FakePermissionEvaluator } from '@authup/server-test-kit';
import { describe, expect, it } from 'vitest';
import { clientSchema } from '../../../../src/core/entities/client/schema.ts';
import { policySchema } from '../../../../src/core/entities/policy/schema.ts';
import { roleSchema } from '../../../../src/core/entities/role/schema.ts';
import { userSchema } from '../../../../src/core/entities/user/schema.ts';
import { userRoleSchema } from '../../../../src/core/entities/user-role/schema.ts';
import { decodeQuery, schemaRegistry } from '../../../../src/core/query/index.ts';
import {
    RECORD_CHECK_FIELDS,
    ReachCheckField,
    readDefaultFieldNames,
    readQueryAttributeNames,
    readRelationAttributeNames,
    readRequestAttributeNames,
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
            expect(readRequestAttributeNames({ id: 1, email: 'a@example.com' }, widened, userSchema)).not.toContain('email');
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

            expect(readRequestAttributeNames({ id: 1 }, parsed, userSchema)).toEqual(['id', 'realmId', 'displayName', 'name']);
            expect(readRelationAttributeNames({ id: 1 }, parsed, 'user')).toEqual(['id']);
        });

        it('should leave a requested declared column a response column', async () => {
            const parsed = await decodeQuery({ fields: 'id,email' }, { schema: userSchema });
            const widened = widenSparseRootProjection(parsed, userSchema);

            expect(readFieldNames(widened)).toContain('email');
            expect(readAddedNames(widened)).not.toContain('email');
            expect(readRequestAttributeNames({ id: 1, email: 'a@example.com' }, widened, userSchema)).toEqual(['id', 'email', 'realmId']);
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

    describe('readQueryAttributeNames', () => {
        const read = async (schema: Schema<any>, query: Record<string, any>) => readQueryAttributeNames(
            await decodeQuery(query, { schema }),
            schema,
        );

        it('should name the default columns of an unprojected read', async () => {
            expect((await read(userSchema, {}))!.sort()).toEqual([...readDefaultFieldNames(userSchema)!].sort());
        });

        it('should name the projected columns, the forced ones and the query keys', async () => {
            expect(await read(userSchema, {
                fields: 'id,name',
                filter: { displayName: 'a' },
                sort: 'createdAt',
            })).toEqual(['id', 'name', 'realmId', 'displayName', 'createdAt']);
        });

        it('should name a key below a map and the columns of a relation', async () => {
            expect(await read(userSchema, { fields: 'id,attributes.salary' })).toEqual(['id', 'attributes.salary', 'realmId']);
            expect(await read(userRoleSchema, { include: 'role', fields: { role: 'name' } })).toEqual(expect.arrayContaining([
                'roleId',
                'role.name',
                'role.realmId',
            ]));
        });

        it('should not name a column loaded for the check of the row alone', async () => {
            const parsed = await decodeQuery({ fields: 'id' }, { schema: userSchema });

            expect(readQueryAttributeNames(widenSparseRootProjection(parsed, userSchema), userSchema)).toEqual(['id', 'realmId']);
        });

        it('should not know the names of a whole map, whose keys differ by row', async () => {
            expect(await read(userSchema, { fields: 'id,attributes' })).toBeUndefined();
            expect(await read(userRoleSchema, { include: 'user', fields: { user: 'id,attributes' } })).toBeUndefined();
        });

        it('should not know the names of a policy row, which carries the options of its type', async () => {
            expect(await read(policySchema, {})).toBeUndefined();
            expect(await read(clientSchema, { include: 'accessPolicy' })).toBeUndefined();
            expect(await read(clientSchema, { include: 'realm' })).toBeDefined();
        });

        it('should not know the names of a grouped or an undecoded query', () => {
            expect(readQueryAttributeNames(new Query({}), userSchema)).toBeUndefined();
            expect(readQueryAttributeNames(new Query({
                fields: new Fields([new Field('id')]),
                groups: new Groups([new Group({
                    name: 'realmId',
                    lowering: {
                        fn: undefined,
                        field: 'realmId',
                        args: [],
                    },
                })]),
            }), userSchema)).toBeUndefined();
        });
    });

    describe('readRequestAttributeNames', () => {
        it('should name what the query asks for, whatever the row holds', async () => {
            const parsed = await decodeQuery({ include: 'realm', fields: { realm: 'name' } }, { schema: userSchema });
            const names = readRequestAttributeNames({ id: 1, realm: null }, parsed, userSchema);

            expect(names).toContain('realm.name');
            expect(names).not.toContain('realm');
        });

        it('should name the keys of the row when the query does not tell them', async () => {
            const parsed = await decodeQuery({ fields: 'id,attributes', sort: 'name' }, { schema: userSchema });

            expect(readRequestAttributeNames({ id: 1, attributes: { salary: 1 } }, parsed, userSchema))
                .toEqual(['id', 'attributes.salary', 'name']);
        });
    });
});
