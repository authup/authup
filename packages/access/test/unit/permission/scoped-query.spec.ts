/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    Field,
    FieldOperator,
    Fields,
    FilterCompoundOperator,
    Query,
    SchemaRegistry,
    Sort,
    Sorts,
    and,
    defineSchema,
    eq,
    inArray,
    isFilter,
    isFilters,
    or,
} from '@rapiq/core';
import type { ICondition, IQuery } from '@rapiq/core';
import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type {
    IPermissionEvaluator,
    PermissionCompileContext,
    PermissionCompileResult,
    PermissionEvaluationContext,
} from '../../../src/index.ts';
import {
    PermissionError,
    appendQueryConditions,
    createAuthorizationEvaluator,
    narrowScopedQuery,
    readScoped,
    redactGatedFields,
    scopeQuery,
} from '../../../src/index.ts';

class RecordingEvaluator implements IPermissionEvaluator {
    preEvaluateOneOfCalls: PermissionEvaluationContext[] = [];

    compileCalls: PermissionCompileContext[] = [];

    evaluateOneOfCalls: PermissionEvaluationContext[] = [];

    constructor(
        protected result: PermissionCompileResult = { verdict: 'post' },
        protected allow = true,
        protected reaches: (ctx: PermissionEvaluationContext) => boolean = () => true,
    ) {}

    async evaluate(): Promise<void> {
        return Promise.resolve();
    }

    async evaluateOneOf(ctx: PermissionEvaluationContext): Promise<void> {
        this.evaluateOneOfCalls.push(ctx);

        if (!this.reaches(ctx)) {
            throw PermissionError.deniedAll(Array.isArray(ctx.name) ? ctx.name : [ctx.name]);
        }
    }

    async preEvaluate(): Promise<void> {
        return Promise.resolve();
    }

    async preEvaluateOneOf(ctx: PermissionEvaluationContext): Promise<void> {
        this.preEvaluateOneOfCalls.push(ctx);

        if (!this.allow) {
            throw PermissionError.deniedAll(Array.isArray(ctx.name) ? ctx.name : [ctx.name]);
        }
    }

    async compile(ctx: PermissionCompileContext): Promise<PermissionCompileResult> {
        this.compileCalls.push(ctx);

        return this.result;
    }
}

const NAMES = ['post_read', 'post_update'];

const ownership = eq('id', 'u1');

function collect(condition: ICondition): [string, unknown][] {
    if (isFilters(condition)) {
        return condition.value.flatMap((child) => collect(child));
    }

    if (isFilter(condition)) {
        return [[condition.field, condition.value]];
    }

    return [];
}

describe('appendQueryConditions', () => {
    it('ANDs the conditions onto the client filter, never in place', () => {
        const query = new Query({});
        const client = appendQueryConditions(query, eq('name', 'admin'));
        const result = appendQueryConditions(client, eq('realmId', 'r1'));

        expect(isFilters(result.filters, FilterCompoundOperator.AND)).toBe(true);
        expect(collect(result.filters)).toEqual([['name', 'admin'], ['realmId', 'r1']]);
        expect(collect(client.filters)).toEqual([['name', 'admin']]);
        expect(result.fields).toBe(client.fields);
        expect(result.pagination).toBe(client.pagination);
        expect(result.sorts).toBe(client.sorts);
        expect(result.relations).toBe(client.relations);
    });
});

describe('scopeQuery', () => {
    it('passes the query through on allow', async () => {
        const evaluator = new RecordingEvaluator({ verdict: 'allow' });
        const query = new Query({});

        expect(await scopeQuery(query, evaluator, { names: NAMES, ownership })).toEqual({
            query,
            post: false,
            ownership,
        });
        expect(evaluator.preEvaluateOneOfCalls.map((call) => call.name)).toEqual([NAMES]);
        expect(evaluator.compileCalls.map((call) => call.name)).toEqual([NAMES]);
    });

    it('ORs the ownership term into a conditional reach', async () => {
        const condition = eq('realmId', 'r1');
        const evaluator = new RecordingEvaluator({ verdict: 'conditional', condition });
        const query = new Query({});

        const scope = await scopeQuery(query, evaluator, { names: NAMES, ownership });

        expect(scope.post).toBe(false);
        expect(scope.reach).toBe(condition);
        expect(scope.query).toEqual(appendQueryConditions(query, or(ownership, condition)));
    });

    it('appends the bare reach without an ownership term', async () => {
        const condition = eq('realmId', 'r1');
        const evaluator = new RecordingEvaluator({ verdict: 'conditional', condition });
        const query = new Query({});

        expect((await scopeQuery(query, evaluator, { names: NAMES })).query)
            .toEqual(appendQueryConditions(query, condition));
    });

    it('narrows a deny to the ownership term, or to nothing', async () => {
        const evaluator = new RecordingEvaluator({ verdict: 'deny' });
        const query = new Query({});

        expect((await scopeQuery(query, evaluator, { names: NAMES, ownership })).query)
            .toEqual(appendQueryConditions(query, ownership));
        expect((await scopeQuery(query, evaluator, { names: NAMES })).query)
            .toEqual(appendQueryConditions(query, inArray('id', [])));
    });

    it('hands a post verdict back unlowered', async () => {
        const evaluator = new RecordingEvaluator({ verdict: 'post' });
        const query = new Query({});

        expect(await scopeQuery(query, evaluator, { names: NAMES, ownership })).toEqual({
            query,
            post: true,
            ownership,
        });
    });

    it('widens a post verdict with the realm column and the retained columns', async () => {
        const evaluator = new RecordingEvaluator({ verdict: 'post' });
        const query = new Query({});
        const calls: string[][] = [];
        const widen = (input: IQuery, retain: string[]) => {
            calls.push(retain);

            return new Query({ fields: new Fields([new Field('name')]), filters: input.filters });
        };

        const scope = await scopeQuery(query, evaluator, {
            names: NAMES,
            widen,
            retain: ['id'],
            realmAttributeName: 'userRealmId',
        });

        expect(scope.post).toBe(true);
        expect(scope.query).not.toBe(query);
        expect(calls).toEqual([['userRealmId', 'id']]);

        await scopeQuery(query, evaluator, { names: NAMES, widen });
        await scopeQuery(query, evaluator, {
            names: NAMES,
            widen,
            realm: 'r1',
        });

        expect(calls.slice(1)).toEqual([['realmId'], []]);
    });

    it('rethrows a failed pre-gate', async () => {
        const evaluator = new RecordingEvaluator({ verdict: 'allow' }, false);

        await expect(scopeQuery(new Query({}), evaluator, { names: NAMES, ownership })).rejects.toBeDefined();
        expect(evaluator.compileCalls).toHaveLength(0);
    });

    it('narrows a failed pre-gate to the ownership term in self-service mode', async () => {
        const evaluator = new RecordingEvaluator({ verdict: 'allow' }, false);
        const query = new Query({});

        expect(await scopeQuery(query, evaluator, {
            names: NAMES,
            ownership,
            selfService: true,
        })).toEqual({
            query: appendQueryConditions(query, ownership),
            post: false,
            ownership,
        });
        expect(evaluator.compileCalls).toHaveLength(0);
    });

    it('rethrows a failed pre-gate in self-service mode without an ownership term', async () => {
        const evaluator = new RecordingEvaluator({ verdict: 'allow' }, false);

        await expect(scopeQuery(new Query({}), evaluator, { names: NAMES, selfService: true }))
            .rejects.toBeDefined();
    });

    it('skips the compile when the list only pre-gates', async () => {
        const evaluator = new RecordingEvaluator({ verdict: 'deny' });
        const query = new Query({});

        expect(await scopeQuery(query, evaluator, { names: NAMES, compile: false })).toEqual({
            query,
            post: false,
            ownership: null,
        });
        expect(evaluator.compileCalls).toHaveLength(0);
    });

    it('passes the realm column and a fixed realm on to the compile', async () => {
        const evaluator = new RecordingEvaluator({ verdict: 'allow' });

        await scopeQuery(new Query({}), evaluator, { names: NAMES, realmAttributeName: 'userRealmId' });
        await scopeQuery(new Query({}), evaluator, { names: NAMES, realm: false });
        await scopeQuery(new Query({}), evaluator, { names: NAMES });

        expect(evaluator.compileCalls[0]!.realmAttributeName).toEqual('userRealmId');
        expect(evaluator.compileCalls[1]!.realm).toBe(false);
        expect('realm' in evaluator.compileCalls[2]!).toBe(false);
    });

    it('scopes a realm-less resource by its policies alone', async () => {
        const evaluator = await createAuthorizationEvaluator({
            catalog: {
                policies: {
                    binding: { type: 'permissionBinding' },
                    published: { type: 'attributes', query: { published: { $eq: true } } },
                },
                permissions: [{
                    name: 'post_read',
                    realmId: null,
                    clientId: null,
                    decisionStrategy: null,
                    policies: ['binding'],
                }],
            },
            grants: [{
                name: 'post_read',
                realm_id: null,
                client_id: null,
                realm_scope: 'own',
                policies: ['published'],
            }],
            identity: {
                id: '245e3c5d-5747-4fbd-8554-c33d34780c58',
                type: 'user',
                realmId: 'c641912c-21e5-4cb4-84b6-169e2b2bb023',
                realmName: 'master',
                clientId: null,
            },
        });

        const query = new Query({});
        const scope = await scopeQuery(query, evaluator, { names: ['post_read'], realm: false });

        expect(scope.post).toBe(false);
        expect(collect(scope.query.filters)).toEqual([['published', true]]);
    });

    it('scopes by a permission definition a client owns', async () => {
        const realmId = 'c641912c-21e5-4cb4-84b6-169e2b2bb023';
        const clientId = '7d3f6a1e-9b2c-4f5d-8e1a-2c3b4d5e6f70';

        const evaluator = await createAuthorizationEvaluator({
            catalog: {
                policies: {
                    binding: { type: 'permissionBinding' },
                    published: { type: 'attributes', query: { published: { $eq: true } } },
                },
                permissions: [{
                    name: 'post_read',
                    realmId,
                    clientId,
                    decisionStrategy: null,
                    policies: ['binding'],
                }],
            },
            grants: [{
                name: 'post_read',
                realm_id: realmId,
                client_id: clientId,
                realm_scope: 'own',
                policies: ['published'],
            }],
            identity: {
                id: '245e3c5d-5747-4fbd-8554-c33d34780c58',
                type: 'user',
                realmId,
                realmName: 'master',
                clientId,
            },
        });

        const query = new Query({});
        const scope = await scopeQuery(query, evaluator, {
            names: ['post_read'],
            realmId,
            clientId,
            realm: false,
        });

        expect(scope.post).toBe(false);
        expect(collect(scope.query.filters)).toEqual([['published', true]]);

        // without the owner the gate looks up a global definition there is none of
        await expect(scopeQuery(query, evaluator, { names: ['post_read'], realm: false }))
            .rejects.toThrow();
    });

    describe('a clientMatch grant', () => {
        const realmId = 'c641912c-21e5-4cb4-84b6-169e2b2bb023';
        const clientId = '7d3f6a1e-9b2c-4f5d-8e1a-2c3b4d5e6f70';

        const create = () => createAuthorizationEvaluator({
            catalog: {
                policies: {
                    binding: { type: 'permissionBinding' },
                    owned: { type: 'clientMatch' },
                },
                permissions: [{
                    name: 'permission_read',
                    realmId: null,
                    clientId: null,
                    decisionStrategy: null,
                    policies: ['binding'],
                }],
            },
            grants: [{
                name: 'permission_read',
                realm_id: null,
                client_id: null,
                realm_scope: 'own',
                policies: ['owned'],
            }],
            identity: {
                id: clientId,
                type: 'client',
                realmId,
                realmName: 'master',
                clientId,
            },
        });

        it('lowers onto the named owner column', async () => {
            const evaluator = await create();

            const scope = await scopeQuery(new Query({}), evaluator, {
                names: ['permission_read'],
                realm: false,
                clientAttributeName: 'clientId',
            });

            expect(scope.post).toBe(false);
            expect(collect(scope.query.filters)).toEqual([['clientId', clientId]]);
        });

        it('falls back to a per-row check without an owner column', async () => {
            const evaluator = await create();
            const calls: string[][] = [];

            const scope = await scopeQuery(new Query({}), evaluator, {
                names: ['permission_read'],
                realm: false,
                retain: ['id'],
                widen: (input: IQuery, retain: string[]) => {
                    calls.push(retain);

                    return input;
                },
            });

            expect(scope.post).toBe(true);
            expect(calls).toEqual([['id']]);
        });
    });

    describe('a key an attribute names policy withholds', () => {
        const create = (grants: { realmScope: string, policies: string[] }[]) => createAuthorizationEvaluator({
            catalog: {
                policies: {
                    binding: { type: 'permissionBinding' },
                    withheld: {
                        type: 'attributeNames',
                        names: ['salary'],
                        invert: true,
                    },
                    published: { type: 'attributes', query: { published: { $eq: true } } },
                },
                permissions: [{
                    name: 'post_read',
                    realmId: null,
                    clientId: null,
                    decisionStrategy: null,
                    policies: ['binding'],
                }],
            },
            grants: grants.map((grant) => ({
                name: 'post_read',
                realm_id: null,
                client_id: null,
                realm_scope: grant.realmScope,
                policies: grant.policies,
            })),
            identity: {
                id: '245e3c5d-5747-4fbd-8554-c33d34780c58',
                type: 'user',
                realmId: 'c641912c-21e5-4cb4-84b6-169e2b2bb023',
                realmName: 'master',
                clientId: null,
            },
        });

        const names = ['post_read'];
        const restricted = { realmScope: 'own', policies: ['withheld'] };

        it.each([
            ['filter', new Query({ filters: and(eq('salary', 1)) })],
            ['nested filter', new Query({ filters: or(eq('title', 'a'), eq('salary', 1)) })],
            ['sort', new Query({ sorts: new Sorts([new Sort('salary', 'DESC')]) })],
        ])('reaches no row for a %s by it', async (_name, query) => {
            const scope = await scopeQuery(query, await create([restricted]), { names });

            expect(scope.post).toBe(false);
            expect(collect(scope.query.filters)).toContainEqual(['id', []]);
        });

        it('narrows to the ownership term', async () => {
            const query = new Query({ filters: and(eq('salary', 1)) });

            const scope = await scopeQuery(query, await create([restricted]), { names, ownership });

            expect(scope.post).toBe(false);
            expect(collect(scope.query.filters)).toEqual([['salary', 1], ['id', 'u1']]);
        });

        it('serves any other key', async () => {
            const query = new Query({ filters: and(eq('title', 'a')), sorts: new Sorts([new Sort('title', 'ASC')]) });

            expect((await scopeQuery(query, await create([restricted]), { names })).post).toBe(true);
        });

        it('serves the key when another grant may allow it for some rows', async () => {
            const query = new Query({ filters: and(eq('salary', 1)) });
            const evaluator = await create([restricted, { realmScope: 'own', policies: ['published'] }]);

            expect((await scopeQuery(query, evaluator, { names })).post).toBe(true);
        });

        it('serves the key to an actor without such a policy', async () => {
            const query = new Query({ filters: and(eq('salary', 1)) });
            const evaluator = await create([{ realmScope: 'own', policies: [] }]);

            expect((await scopeQuery(query, evaluator, { names })).post).toBe(false);
        });
    });

    describe('the fields of a query under an attribute names policy', () => {
        const realmId = 'c641912c-21e5-4cb4-84b6-169e2b2bb023';

        const create = (grants: string[][], realmScope = 'own') => createAuthorizationEvaluator({
            catalog: {
                policies: {
                    binding: { type: 'permissionBinding' },
                    withheld: {
                        type: 'attributeNames',
                        names: ['salary', 'attributes.level'],
                        invert: true,
                    },
                    published: { type: 'attributes', query: { published: { $eq: true } } },
                    undecided: {
                        type: 'composite',
                        decisionStrategy: 'consensus',
                        children: [{ type: 'attributes', query: { published: { $eq: true } } }],
                    },
                },
                permissions: [{
                    name: 'post_read',
                    realmId: null,
                    clientId: null,
                    decisionStrategy: null,
                    policies: ['binding'],
                }],
            },
            grants: grants.map((policies) => ({
                name: 'post_read',
                realm_id: null,
                client_id: null,
                realm_scope: realmScope,
                policies,
            })),
            identity: {
                id: '245e3c5d-5747-4fbd-8554-c33d34780c58',
                type: 'user',
                realmId,
                realmName: 'master',
                clientId: null,
            },
        });

        const schema = defineSchema<Record<string, any>>({
            name: 'post',
            fields: { default: ['id', 'title', 'salary'], allowed: ['attributes.*'] },
        });

        const names = ['post_read'];
        const project = (...fields: string[]) => new Query({ fields: new Fields(fields.map((field) => new Field(field))) });
        const read = (query: IQuery) => query.fields.value.map((field) => {
            if (field.internal) {
                return [field.name, 'internal'];
            }

            return [field.name, field.operator === FieldOperator.EXCLUDE ? 'excluded' : collect(field.condition ?? and())];
        });

        it('hides a field every grant withholds and keeps the rows', async () => {
            const query = project('id', 'salary');
            const scope = await scopeQuery(query, await create([['withheld']]), { names, schema });

            expect(scope.post).toBe(false);
            expect(collect(scope.query.filters)).toEqual([['realmId', realmId]]);
            expect(read(scope.query)).toEqual([['id', []], ['salary', 'excluded']]);
            // narrowed in place
            expect(scope.query.fields).toBe(query.fields);
        });

        it('still fetches a withheld column the schema forces, for the server alone', async () => {
            const forced = defineSchema<Record<string, any>>({
                name: 'post',
                fields: { default: ['id', 'salary'], required: ['salary'] },
            });

            const scope = await scopeQuery(project('id', 'salary'), await create([['withheld']]), { names, schema: forced });

            expect(read(scope.query)).toEqual([['id', []], ['salary', 'internal']]);
        });

        it('shows the field on the rows another grant allows it for', async () => {
            const scope = await scopeQuery(project('id', 'salary'), await create([['withheld'], ['published']]), { names, schema });

            expect(scope.post).toBe(false);
            expect(read(scope.query)).toEqual([['id', []], ['salary', [['realmId', realmId], ['published', true]]]]);
        });

        it('shows the field on the own rows', async () => {
            const scope = await scopeQuery(project('id', 'salary'), await create([['withheld']]), {
                names,
                ownership,
                schema,
            });

            expect(read(scope.query)).toEqual([['id', []], ['salary', [['id', 'u1']]]]);
        });

        it('judges a key below a map by its own name', async () => {
            const scope = await scopeQuery(project('id', 'attributes.level', 'attributes.color'), await create([['withheld']]), {
                names,
                schema,
            });

            expect(read(scope.query)).toEqual([['id', []], ['attributes.level', 'excluded'], ['attributes.color', []]]);
        });

        it('reaches no row for a key the query filters by, since a match tells its value', async () => {
            const query = new Query({ fields: new Fields([new Field('id')]), filters: and(eq('salary', 1)) });

            const scope = await scopeQuery(query, await create([['withheld']]), { names, schema });

            expect(scope.post).toBe(false);
            expect(collect(scope.query.filters)).toEqual([['salary', 1], ['id', []]]);
        });

        it.each([
            ['a whole map', project('id', 'attributes')],
            ['no field', new Query({})],
        ])('decides per row when the query projects %s', async (_name, query) => {
            const scope = await scopeQuery(query, await create([['withheld']]), { names, schema });

            expect(scope.post).toBe(true);
            expect(scope.query).toBe(query);
        });

        it('decides per row when a field of a related row is withheld', async () => {
            const related = defineSchema<Record<string, any>>({
                name: 'comment',
                fields: { default: ['id', 'post.id', 'post.salary'] },
                relations: { allowed: ['post'] },
            });
            const evaluator = await create([['withheld']]);

            const query = project('id', 'post.id');

            expect((await scopeQuery(query, evaluator, { names, schema: related })).post).toBe(false);

            // the policy withholds `salary`, and the allowlist names no `post.id`
            const withheld = await createAuthorizationEvaluator({
                catalog: {
                    policies: {
                        binding: { type: 'permissionBinding' },
                        named: { type: 'attributeNames', names: ['id'] },
                    },
                    permissions: [{
                        name: 'post_read',
                        realmId: null,
                        clientId: null,
                        decisionStrategy: null,
                        policies: ['binding'],
                    }],
                },
                grants: [{
                    name: 'post_read',
                    realm_id: null,
                    client_id: null,
                    realm_scope: 'own',
                    policies: ['named'],
                }],
                identity: {
                    id: '245e3c5d-5747-4fbd-8554-c33d34780c58',
                    type: 'user',
                    realmId,
                    realmName: 'master',
                    clientId: null,
                },
            });

            const scope = await scopeQuery(query, withheld, { names, schema: related });

            expect(scope.post).toBe(true);
            expect(scope.query).toBe(query);
        });

        it('decides per row when a field is left undecided, though the rows are not', async () => {
            const query = project('id', 'salary');

            // every row is reached without `salary`; with it only through a
            // grant whose policy does not lower
            const scope = await scopeQuery(query, await create([['withheld'], ['undecided']], 'any'), { names, schema });

            expect(scope.post).toBe(true);
            expect(scope.query).toBe(query);
            // no field was changed on the way
            expect(read(query)).toEqual([['id', []], ['salary', []]]);
        });

        it('recognizes the whole map of a related row with a registry, and reads it as one field without', async () => {
            const comment = defineSchema<Record<string, any>>({
                name: 'comment',
                fields: { default: ['id', 'post.attributes'] },
                relations: { allowed: ['post'] },
            });
            const registry = new SchemaRegistry();

            registry.add(schema);
            registry.add(comment);

            const evaluator = await create([['withheld']]);
            const query = project('id', 'post.attributes');

            expect((await scopeQuery(query, evaluator, {
                names,
                schema: comment,
                registry,
            })).post).toBe(true);
            expect((await scopeQuery(query, evaluator, { names, schema: comment })).post).toBe(false);
        });

        it('settles every field with one compile when the policy withholds none of them', async () => {
            const evaluator = await create([['withheld']]);
            const compile = vi.spyOn(evaluator, 'compile');

            const query = project('id', 'title', 'attributes.color', 'attributes.size', 'attributes.shape');
            const scope = await scopeQuery(query, evaluator, { names, schema });

            expect(scope.post).toBe(false);
            expect(read(scope.query).every(([, verdict]) => Array.isArray(verdict) && verdict.length === 0)).toBe(true);
            // the pending reach, the settled one, the one no name narrows and all fields at once
            expect(compile).toHaveBeenCalledTimes(4);
        });

        it('decides per row without the option', async () => {
            expect((await scopeQuery(project('id', 'salary'), await create([['withheld']]), { names })).post).toBe(true);
        });

        it('leaves the fields of an actor without such a policy as they are', async () => {
            const query = project('id', 'salary');
            const scope = await scopeQuery(query, await create([[]]), { names, schema });

            expect(scope.query.fields).toBe(query.fields);
        });
    });

    it('retains the owner column of a post verdict', async () => {
        const evaluator = new RecordingEvaluator({ verdict: 'post' });
        const calls: string[][] = [];

        await scopeQuery(new Query({}), evaluator, {
            names: NAMES,
            realm: false,
            clientAttributeName: 'clientId',
            widen: (input: IQuery, retain: string[]) => {
                calls.push(retain);

                return input;
            },
        });

        expect(evaluator.compileCalls[0]!.clientAttributeName).toEqual('clientId');
        expect(calls).toEqual([['clientId']]);
    });
});

describe('narrowScopedQuery', () => {
    it('returns a lowered scope unchanged', () => {
        const query = new Query({});

        expect(narrowScopedQuery({
            query,
            post: false,
            ownership: null,
        })).toBe(query);
    });

    it('narrows a post scope to its ownership term, or to nothing', () => {
        const query = new Query({});
        const owner = and(eq('sub', 'u1'), eq('subKind', 'user'));

        expect(narrowScopedQuery({
            query,
            post: true,
            ownership: owner,
        }))
            .toEqual(appendQueryConditions(query, owner));
        expect(narrowScopedQuery({
            query,
            post: true,
            ownership: null,
        }))
            .toEqual(appendQueryConditions(query, inArray('id', [])));
    });
});

type Row = {
    id: string,
    realmId: string | null,
};

function createRowEvaluator(result: PermissionCompileResult, allow = true): RecordingEvaluator {
    return new RecordingEvaluator(result, allow, (ctx) => ctx.data?.get('realmMatch') === 'r1');
}

describe('readScoped', () => {
    const rows: Row[] = [
        { id: 'a', realmId: 'r1' },
        { id: 'b', realmId: 'r2' },
        { id: 'c', realmId: 'r1' },
    ];

    function read(
        evaluator: IPermissionEvaluator,
        query: IQuery | (() => Promise<IQuery>) = new Query({}),
        owner: { realmId?: string | null, clientId?: string | null } = {},
    ) {
        const calls = {
            executed: [] as IQuery[],
            prepared: [] as Row[][],
            finished: [] as Row[][],
        };

        const result = readScoped(query, evaluator, {
            names: NAMES,
            ...owner,
            execute: async (scoped) => {
                calls.executed.push(scoped);

                return { data: [...rows], meta: { total: rows.length } };
            },
            prepare: async (page) => {
                calls.prepared.push(page);

                return 'context';
            },
            recordTarget: (row, _scope, context) => ({
                realm: row.realmId,
                data: { attributes: { ...row, context } },
            }),
            finish: (page) => {
                calls.finished.push([...page]);
            },
        });

        return { calls, result };
    }

    it('answers the fetched page unchecked on allow', async () => {
        const evaluator = createRowEvaluator({ verdict: 'allow' });
        const query = new Query({});
        const { calls, result } = read(evaluator, query);

        expect(await result).toEqual({ data: rows, meta: { total: 3 } });
        expect(calls.executed).toEqual([query]);
        expect(calls.prepared).toEqual([]);
        expect(calls.finished).toEqual([rows]);
        expect(evaluator.evaluateOneOfCalls).toEqual([]);
    });

    it('fetches with the lowered reach on a conditional verdict', async () => {
        const condition = eq('realmId', 'r1');
        const evaluator = createRowEvaluator({ verdict: 'conditional', condition });
        const query = new Query({});
        const { calls, result } = read(evaluator, query);

        await result;

        expect(calls.executed).toEqual([appendQueryConditions(query, condition)]);
        expect(evaluator.evaluateOneOfCalls).toEqual([]);
    });

    it('fetches nothing on deny', async () => {
        const evaluator = createRowEvaluator({ verdict: 'deny' });
        const query = new Query({});
        const { calls, result } = read(evaluator, query);

        await result;

        expect(calls.executed).toEqual([appendQueryConditions(query, inArray('id', []))]);
        expect(evaluator.evaluateOneOfCalls).toEqual([]);
    });

    it('keeps the rows a post verdict reaches, each checked as its record', async () => {
        const evaluator = createRowEvaluator({ verdict: 'post' });
        const { calls, result } = read(evaluator);

        expect(await result).toEqual({ data: [rows[0], rows[2]], meta: { total: 3 } });
        expect(calls.prepared).toEqual([rows]);
        expect(evaluator.evaluateOneOfCalls.map((call) => call.name)).toEqual([NAMES, NAMES, NAMES]);
        expect(evaluator.evaluateOneOfCalls[1]!.data?.get('attributes')).toEqual({ ...rows[1], context: 'context' });
    });

    it('finishes only the rows a post verdict reached', async () => {
        const { calls, result } = read(createRowEvaluator({ verdict: 'post' }));

        await result;

        expect(calls.finished).toEqual([[rows[0], rows[2]]]);
    });

    it('checks each row under the owner of the permission definition', async () => {
        const evaluator = createRowEvaluator({ verdict: 'post' });
        const { result } = read(evaluator, new Query({}), { realmId: 'r9', clientId: 'c9' });

        await result;

        expect(evaluator.evaluateOneOfCalls.map((call) => [call.realmId, call.clientId]))
            .toEqual([['r9', 'c9'], ['r9', 'c9'], ['r9', 'c9']]);
    });

    it('refuses before a query given as a function is resolved', async () => {
        const evaluator = createRowEvaluator({ verdict: 'allow' }, false);
        let resolved = false;
        const { calls, result } = read(evaluator, async () => {
            resolved = true;

            return new Query({});
        });

        await expect(result).rejects.toBeInstanceOf(PermissionError);
        expect(resolved).toBe(false);
        expect(calls.executed).toEqual([]);
    });
});

describe('redactGatedFields', () => {
    it('judges a field by the row as it was fetched, then removes what is excluded', () => {
        const rows = [
            {
                id: 'a',
                name: 'A',
                realmId: 'r1',
            },
            {
                id: 'b',
                name: 'B',
                realmId: 'r2',
            },
        ];

        redactGatedFields(new Query({
            fields: new Fields([
                new Field('id'),
                new Field('name', undefined, eq('realmId', 'r1')),
                new Field('realmId', FieldOperator.EXCLUDE),
            ]),
        }), rows);

        expect(rows).toEqual([{ id: 'a', name: 'A' }, { id: 'b' }]);
    });
});
