/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createValidator } from '@validup/zod';
import { Container, isValidupError } from 'validup';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type {
    AuthorizationEvaluatorOptions,
    Grant,
    IPermissionEvaluator,
    IPolicyEvaluator,
    IdentityPolicyData,
    PermissionCompileContext,
    PermissionEvaluationContext,
} from '../../../src/index.ts';
import {
    AUTHORIZATION_POLICY_WITHHELD_TYPE,
    AuthorizationCatalogStaleError,
    BuiltInPolicyType,
    PolicyData,
    PolicyDefaultEvaluators,
    PolicyDefaultValidators,
    buildAuthorizationDefinitions,
    buildAuthorizationGrants,
    createAuthorizationEvaluator,
    createAuthorizationEvaluatorFactory,
    isPermissionError,
} from '../../../src/index.ts';

class StampPolicyValidator extends Container<{ at: Date }> {
    override initialize() {
        super.initialize();

        this.mount('at', createValidator(z.date()));
    }
}

function createOpaquePolicyValidator() {
    const validator = new Container<{ value: unknown }>();

    validator.mount('value', createValidator(z.unknown()));

    return validator;
}

const realmA = 'c641912c-21e5-4cb4-84b6-169e2b2bb023';
const realmB = 'c641912c-21e5-4cb4-84b6-169e2b2bb024';

const identity : IdentityPolicyData = {
    id: '245e3c5d-5747-4fbd-8554-c33d34780c58',
    type: 'user',
    realmId: realmA,
    realmName: 'master',
    clientId: null,
};

type Policy = { type: string, [key: string]: unknown };
type Definition = {
    name: string,
    realmId: string | null,
    clientId: string | null,
    decisionStrategy: string | null,
    policies: string[] | null,
};

function definition(name: string, policies: string[] | null, overrides: Partial<Definition> = {}) : Definition {
    return {
        name,
        realmId: null,
        clientId: null,
        decisionStrategy: null,
        policies,
        ...overrides,
    };
}

function grant(name: string, realmScope: string, policies: string[] = []) {
    return {
        name,
        realm_id: null,
        client_id: null,
        realm_scope: realmScope,
        policies,
    };
}

function binding(name: string, policies?: Policy[], extra: Partial<Grant> = {}) : Grant {
    return {
        permission: {
            name,
            realmId: null,
            clientId: null,
        },
        ...(policies ? { policies } : {}),
        ...extra,
    };
}

const passes : Policy = { type: 'identity', types: ['user'] };
const fails : Policy = { type: 'identity', types: ['client'] };

async function createStoredEvaluator(
    stored: { definitions: unknown, grants?: Grant[] },
    holder?: IdentityPolicyData,
    options: AuthorizationEvaluatorOptions = {},
) {
    const factory = await createAuthorizationEvaluatorFactory({ definitions: stored.definitions }, options);

    return factory.create(holder ? { ...holder, grants: stored.grants } : undefined);
}

async function issuesOf(fn: () => Promise<unknown>) {
    try {
        await fn();
    } catch (e) {
        if (isValidupError(e)) {
            return e.issues;
        }

        throw e;
    }

    throw new Error('Expected the input to be refused.');
}

async function allowed(
    evaluator: IPermissionEvaluator,
    ctx: PermissionEvaluationContext,
    method: 'evaluate' | 'preEvaluate' = 'evaluate',
) {
    try {
        await evaluator[method](ctx);

        return true;
    } catch (e) {
        if (isPermissionError(e)) {
            return false;
        }

        throw e;
    }
}

function resource(realmId: string | null, visible: boolean) {
    return new PolicyData({
        [BuiltInPolicyType.REALM_MATCH]: realmId,
        [BuiltInPolicyType.ATTRIBUTES]: { realmId, visible },
    });
}

const parityCatalog = {
    policies: {
        default: {
            type: 'composite',
            decisionStrategy: 'unanimous',
            children: [
                { type: 'permissionBinding' },
                { type: 'identity' },
            ],
        },
        visible: { type: 'attributes', query: { visible: { $eq: true } } },
        user: { type: 'identity', types: ['user'] },
    },
    permissions: [
        definition('event_read', ['default']),
        definition('event_update', ['default']),
        definition('event_delete', ['default'], { realmId: realmA }),
        definition('open', []),
    ],
};

const parityGrants = [
    grant('event_read', 'own'),
    grant('event_read', 'any', ['visible']),
    grant('event_update', 'ownOrNull', ['user']),
    { ...grant('event_delete', 'any'), realm_id: realmA },
];

function parityContexts() : PermissionEvaluationContext[] {
    const contexts : PermissionEvaluationContext[] = [];

    for (const name of ['event_read', 'event_update', 'event_delete', 'open', 'unknown']) {
        for (const realmId of [undefined, realmA]) {
            contexts.push({ name, realmId });

            for (const row of [realmA, realmB, null]) {
                for (const visible of [true, false]) {
                    contexts.push({
                        name,
                        realmId,
                        data: resource(row, visible),
                    });
                }
            }
        }
    }

    return contexts;
}

async function verdicts(evaluator: IPermissionEvaluator, contexts: PermissionEvaluationContext[]) {
    const output : unknown[] = [];

    for (const ctx of contexts) {
        output.push(await allowed(evaluator, ctx));

        if (!ctx.data) {
            output.push(await allowed(evaluator, ctx, 'preEvaluate'));
            output.push(await evaluator.compile(ctx as PermissionCompileContext));
        }
    }

    return output;
}

type Random = () => number;

function mulberry32(seed: number) : Random {
    let state = seed;

    return () => {
        state = (state + 0x6D2B79F5) | 0;

        let t = Math.imul(state ^ (state >>> 15), 1 | state);

        t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function pick<T>(random: Random, values: readonly T[]) : T {
    return values[Math.floor(random() * values.length)]!;
}

function randomPolicy(random: Random, depth: number) : Policy {
    const leaves = ['identity', 'realmMatch', 'attributes', 'date', 'permissionBinding', 'unknown'];
    const type = pick(random, depth > 0 ? [...leaves, 'composite', 'composite'] : leaves);
    const invert = random() < 0.25 ? { invert: true } : {};

    switch (type) {
        case 'identity':
            return {
                type,
                types: [pick(random, ['user', 'client'])],
                ...invert,
            };
        case 'realmMatch':
            return random() < 0.5 ?
                {
                    type,
                    attributeName: 'realmId',
                    attributeNullMatchAll: random() < 0.5,
                    ...invert,
                } :
                { type, scope: pick(random, ['own', 'ownOrNull', 'any']) };
        case 'attributes':
            return {
                type,
                query: pick(random, [
                    { visible: { $eq: true } },
                    { visible: false },
                    { realmId: { $in: [realmA] } },
                    { name: { $ne: 'x' } },
                ]),
                ...invert,
            };
        case 'date':
            return {
                type,
                ...pick(random, [
                    { start: '2020-01-01' },
                    { end: '2020-12-31' },
                    { start: '2020-01-01', end: '2030-12-31' },
                ]),
                ...invert,
            };
        case 'permissionBinding':
            return { type, ...invert };
        case 'unknown':
            return { type: 'randomUnknown', value: 1 };
        default:
            return {
                type,
                decisionStrategy: pick(random, ['affirmative', 'unanimous']),
                children: Array.from({ length: 1 + Math.floor(random() * 3) }, () => randomPolicy(random, depth - 1)),
                ...invert,
            };
    }
}

type RandomContext = {
    name: string | string[],
    realmId: string | null | undefined,
    row?: {
        realmId?: string | null,
        visible: boolean,
        date?: string
    },
};

function randomCase(random: Random) {
    const ids = Array.from({ length: 3 + Math.floor(random() * 4) }, (_, i) => `p${i}`);
    const policies : Record<string, Policy> = {};

    for (const id of ids) {
        policies[id] = randomPolicy(random, 2);
    }

    const randomIds = () => Array.from({ length: Math.floor(random() * 3) }, () => pick(random, ids));
    const names = ['a', 'b', 'c'];
    const permissions : Definition[] = [];

    for (const name of names) {
        for (const realmId of [null, realmA]) {
            if (permissions.length > 0 && random() < 0.4) {
                continue;
            }

            permissions.push(definition(name, random() < 0.1 ? null : randomIds(), {
                realmId,
                decisionStrategy: pick(random, [null, 'affirmative', 'unanimous']),
            }));
        }
    }

    const holder : IdentityPolicyData | undefined = random() < 0.2 ?
        undefined :
        {
            id: identity.id,
            type: pick(random, ['user', 'client']),
            realmId: pick(random, [realmA, realmB]),
            realmName: 'master',
            clientId: null,
        };
    const grants = holder ?
        Array.from({ length: Math.floor(random() * 6) }, () => {
            const target = pick(random, permissions);

            return {
                name: target.name,
                realm_id: target.realmId,
                client_id: null,
                realm_scope: pick(random, ['any', 'own', 'ownOrNull', 'none', null]),
                policies: random() < 0.15 ? null : randomIds(),
            };
        }) :
        undefined;
    const contexts = Array.from({ length: 6 }, () : RandomContext => ({
        name: random() < 0.1 ? [pick(random, names), pick(random, names)] : pick(random, [...names, 'unknown']),
        realmId: pick(random, [undefined, null, realmA]),
        ...(random() < 0.7 ?
            {
                row: {
                    ...(random() < 0.8 ? { realmId: pick(random, [realmA, realmB, null]) } : {}),
                    visible: random() < 0.5,
                    ...(random() < 0.5 ? { date: pick(random, ['2019-06-01', '2020-06-01', '2025-06-01']) } : {}),
                },
            } :
            {}),
    }));

    return {
        catalog: { policies, permissions },
        grants,
        holder,
        contexts,
    };
}

async function outcomeOf(fn: () => Promise<unknown>) {
    try {
        return { result: (await fn()) ?? null };
    } catch (e) {
        if (!(e instanceof Error)) {
            throw e;
        }

        return { error: e.constructor.name, code: 'code' in e ? e.code : undefined };
    }
}

async function randomOutcomes(evaluator: IPermissionEvaluator, input: RandomContext) {
    const build = () : PermissionEvaluationContext => {
        if (!input.row) {
            return { name: input.name, realmId: input.realmId };
        }

        const data = new PolicyData({ [BuiltInPolicyType.ATTRIBUTES]: { ...input.row, name: 'row' } });

        if (typeof input.row.realmId !== 'undefined') {
            data.set(BuiltInPolicyType.REALM_MATCH, input.row.realmId);
        }

        if (input.row.date) {
            data.set(BuiltInPolicyType.DATE, input.row.date);
        }

        return {
            name: input.name,
            realmId: input.realmId,
            data,
        };
    };

    return {
        evaluate: await outcomeOf(() => evaluator.evaluate(build())),
        preEvaluate: await outcomeOf(() => evaluator.preEvaluate(build())),
        compile: await outcomeOf(() => evaluator.compile({ name: input.name, realmId: input.realmId })),
    };
}

describe('stored authorization definitions and grants', () => {
    it('answers what the catalog evaluator answers over random catalogs, grants and identities', async () => {
        const random = mulberry32(0x5EED);
        const seen = new Set<string>();

        for (let i = 0; i < 100; i++) {
            const {
                catalog,
                grants,
                holder,
                contexts,
            } = randomCase(random);
            const direct = await createAuthorizationEvaluator({
                catalog,
                grants,
                identity: holder,
            });
            const stored = await createStoredEvaluator(JSON.parse(JSON.stringify({
                definitions: await buildAuthorizationDefinitions(catalog),
                grants: await buildAuthorizationGrants({ catalog, grants }),
            })) as { definitions: Grant[], grants: Grant[] }, holder);

            for (const context of contexts) {
                const expected = await randomOutcomes(direct, context);
                const actual = await randomOutcomes(stored, context);

                expect(actual, `case ${i}: ${JSON.stringify({
                    catalog,
                    grants,
                    holder,
                    context,
                })}`).toEqual(expected);

                seen.add(`evaluate:${'error' in expected.evaluate ? expected.evaluate.error : 'pass'}`);
                seen.add(`preEvaluate:${'error' in expected.preEvaluate ? expected.preEvaluate.error : 'pass'}`);
                seen.add(`compile:${(expected.compile.result as { verdict?: string } | undefined)?.verdict}`);
            }
        }

        // every outcome occurs, so the comparison is not won by catalogs that
        // only ever deny
        expect([...seen].sort()).toEqual([
            'compile:allow',
            'compile:conditional',
            'compile:deny',
            'compile:post',
            'evaluate:PermissionError',
            'evaluate:pass',
            'preEvaluate:PermissionError',
            'preEvaluate:pass',
        ]);
    });

    it('answers exactly what the catalog evaluator answers', async () => {
        const contexts = parityContexts();

        for (const input of [
            {
                catalog: parityCatalog,
                grants: parityGrants,
                identity,
            },
            {
                catalog: parityCatalog,
                grants: [],
                identity,
            },
            { catalog: parityCatalog },
        ]) {
            const expected = await verdicts(await createAuthorizationEvaluator(input), contexts);
            const definitions = await buildAuthorizationDefinitions(input.catalog);
            const grants = await buildAuthorizationGrants({ catalog: input.catalog, grants: input.grants });
            const actual = await verdicts(await createStoredEvaluator({ definitions, grants }, input.identity), contexts);

            expect(actual).toEqual(expected);
            expect(expected).toContain(true);
            expect(expected).toContain(false);
        }
    });

    it('evaluates identically after a JSON round trip, every built-in policy type included', async () => {
        const catalog = {
            policies: {
                attributes: { type: 'attributes', query: { visible: { $eq: true } } },
                attributeNames: { type: 'attributeNames', names: ['name', 'visible', 'realmId'] },
                binding: { type: 'permissionBinding' },
                composite: {
                    type: 'composite',
                    decisionStrategy: 'affirmative',
                    children: [fails, { type: 'date', end: '2020-12-31' }],
                },
                date: {
                    type: 'date',
                    start: new Date(2020, 0, 1),
                    end: new Date(2020, 11, 31),
                },
                identity: passes,
                realmMatch: { type: 'realmMatch', attributeName: 'realmId' },
                regex: { type: 'attributes', query: { name: { $regex: /^adm\/in/i } } },
                time: {
                    type: 'time',
                    start: new Date(2020, 0, 1, 9, 0),
                    end: new Date(2020, 0, 1, 17, 0),
                },
            },
            permissions: [
                'attributes',
                'attributeNames',
                'binding',
                'composite',
                'date',
                'identity',
                'realmMatch',
                'regex',
                'time',
            ].map((name) => definition(name, [name])),
        };
        const grants = [grant('binding', 'any')];
        const rows = [
            {
                [BuiltInPolicyType.ATTRIBUTES]: {
                    name: 'ADM/in',
                    visible: true,
                    realmId: realmA,
                },
                [BuiltInPolicyType.DATE]: '2020-06-01',
                [BuiltInPolicyType.TIME]: new Date(2020, 5, 1, 12, 0),
            },
            {
                [BuiltInPolicyType.ATTRIBUTES]: {
                    name: 'adm-in',
                    secret: 'x',
                    visible: false,
                    realmId: realmB,
                },
                [BuiltInPolicyType.DATE]: '2021-06-01',
                [BuiltInPolicyType.TIME]: new Date(2020, 5, 1, 20, 0),
            },
        ];
        const contexts = catalog.permissions.flatMap((entry) => rows.map((row) => ({
            name: entry.name,
            data: new PolicyData(row),
        })));
        const outcomes = async (evaluator: IPermissionEvaluator) => {
            const output : boolean[] = [];

            for (const ctx of contexts) {
                output.push(await allowed(evaluator, ctx));
            }

            return output;
        };

        const built = {
            definitions: await buildAuthorizationDefinitions(catalog),
            grants: await buildAuthorizationGrants({ catalog, grants }),
        };
        const stored = JSON.parse(JSON.stringify(built)) as typeof built;

        expect(stored).toStrictEqual(built);

        const expected = await outcomes(await createAuthorizationEvaluator({
            catalog,
            grants,
            identity,
        }));

        expect(await outcomes(await createStoredEvaluator(built, identity))).toEqual(expected);
        expect(await outcomes(await createStoredEvaluator(stored, identity))).toEqual(expected);

        // every type both passes and denies on these rows, so the comparison
        // cannot be won by a definition that silently dropped out
        expect(expected).toEqual([
            true,
            false,
            true,
            false,
            true,
            true,
            true,
            false,
            true,
            false,
            true,
            true,
            true,
            false,
            true,
            false,
            true,
            false,
        ]);
        expect(built.definitions.find((entry) => entry.permission.name === 'regex')!.policies)
            .toStrictEqual([{ type: 'attributes', query: { name: { $regex: '/^adm\\/in/i' } } }]);
    });

    it('leaves out a tree the stored lists cannot carry, and keeps the rest', async () => {
        const options = {
            validators: { ...PolicyDefaultValidators, opaque: createOpaquePolicyValidator() },
            evaluators: { ...PolicyDefaultEvaluators, opaque: { evaluate: async () => ({ success: true }) } },
        };
        const cyclic : Record<string, unknown> = { depth: 1 };

        cyclic.self = cyclic;

        const cyclicList : unknown[] = [1];

        cyclicList.push({ list: cyclicList });

        const catalog = {
            policies: {
                cyclic: { type: 'opaque', value: cyclic },
                cyclicList: { type: 'opaque', value: cyclicList },
                date: { type: 'opaque', value: { at: new Date(2020, 0, 1) } },
                bigint: { type: 'opaque', value: 10n },
                regex: { type: 'opaque', value: [/^adm/i] },
                list: { type: 'opaque', value: [1, undefined] },
                infinite: { type: 'opaque', value: Infinity },
                ok: { type: 'opaque', value: { at: '2020-01-01', list: [1, null] } },
                binding: { type: 'permissionBinding' },
            },
            permissions: [
                ...['cyclic', 'cyclicList', 'date', 'bigint', 'regex', 'list', 'infinite', 'ok'].map((name) => definition(name, [name])),
                definition('granted', ['binding']),
            ],
        };
        const grants = [grant('granted', 'any', ['bigint'])];

        const direct = await createAuthorizationEvaluator({
            catalog,
            grants,
            identity,
        }, options);

        expect(await allowed(direct, { name: 'bigint' })).toBe(true);

        const built = {
            definitions: await buildAuthorizationDefinitions(catalog, options),
            grants: await buildAuthorizationGrants({ catalog, grants }, options),
        };

        expect(() => JSON.stringify(built)).not.toThrow();
        expect(built.definitions.map((entry) => entry.permission.name)).toEqual(['ok', 'granted']);
        expect(built.grants.map((entry) => entry.policies))
            .toEqual([[{ type: AUTHORIZATION_POLICY_WITHHELD_TYPE }]]);

        const stored = JSON.parse(JSON.stringify(built)) as typeof built;

        for (const input of [built, stored]) {
            const evaluator = await createStoredEvaluator(input, identity, options);

            for (const name of ['cyclic', 'cyclicList', 'date', 'bigint', 'regex', 'list', 'infinite', 'granted']) {
                expect(await allowed(evaluator, { name })).toBe(false);
            }

            expect(await allowed(evaluator, { name: 'ok' })).toBe(true);
        }
    });

    it('drops grants per definition, never a single grant of a stored one', async () => {
        const options = {
            validators: { ...PolicyDefaultValidators, opaque: createOpaquePolicyValidator() },
            evaluators: { ...PolicyDefaultEvaluators, opaque: { evaluate: async () => ({ success: true }) } },
        };
        const catalog = {
            policies: {
                binding: { type: 'permissionBinding' },
                big: { type: 'opaque', value: 10n },
                unknown: { type: 'nope' },
            },
            permissions: [
                definition('first', ['binding']),
                definition('broken', ['binding', 'unknown']),
                definition('last', ['binding']),
            ],
        };
        const grants = await buildAuthorizationGrants({
            catalog,
            grants: [
                grant('first', 'any'),
                grant('broken', 'any'),
                grant('first', 'own', ['big']),
                grant('broken', 'own'),
                grant('last', 'any'),
            ],
        }, options);

        expect(grants.map((entry) => [entry.permission.name, entry.realmScope])).toEqual([
            ['first', 'any'],
            ['first', 'own'],
            ['last', 'any'],
        ]);
        expect(grants[1]!.policies).toEqual([{ type: AUTHORIZATION_POLICY_WITHHELD_TYPE }]);
    });

    it('hands a custom evaluator the validator output on the catalog path, and stores a Date as a number', async () => {
        const at = new Date(2000, 0, 1);
        const received : unknown[] = [];
        const options = {
            validators: { ...PolicyDefaultValidators, stamp: new StampPolicyValidator() },
            evaluators: {
                ...PolicyDefaultEvaluators,
                stamp: {
                    async evaluate(value: Record<string, unknown>) {
                        received.push(value.at);

                        return { success: (value.at as Date).getTime() < Date.now() };
                    },
                } satisfies IPolicyEvaluator,
            },
        };
        const catalog = {
            policies: { stamp: { type: 'stamp', at } },
            permissions: [definition('stamped', ['stamp'])],
        };

        const direct = await createAuthorizationEvaluator({ catalog }, options);

        expect(await allowed(direct, { name: 'stamped' })).toBe(true);
        expect(received).toHaveLength(1);
        expect(received[0]).toBeInstanceOf(Date);
        expect((received[0] as Date).getTime()).toBe(at.getTime());

        // the documented limit: the stored definition holds the number, which
        // a validator accepting only a Date refuses, so the definition drops
        const definitions = await buildAuthorizationDefinitions(catalog, options);

        expect(definitions[0]!.policies).toStrictEqual([{ type: 'stamp', at: at.getTime() }]);

        received.length = 0;

        const stored = await createStoredEvaluator({ definitions }, undefined, options);

        expect(await allowed(stored, { name: 'stamped' })).toBe(false);
        expect(received).toHaveLength(0);
    });

    it('decides by the input as it was handed over, whatever the caller changes meanwhile', async () => {
        const catalog = structuredClone(parityCatalog);
        const grants = structuredClone(parityGrants);
        const expected = await buildAuthorizationGrants({ catalog: parityCatalog, grants: parityGrants });

        const direct = createAuthorizationEvaluator({
            catalog,
            grants,
            identity,
        });
        const built = buildAuthorizationGrants({ catalog, grants });

        grants.length = 0;
        catalog.permissions.length = 0;

        expect(await built).toEqual(expected);
        expect(await allowed(await direct, { name: 'event_read', data: resource(realmB, true) })).toBe(true);
    });

    it('shares no object with the catalog it was built from', async () => {
        const catalog = structuredClone(parityCatalog);
        const built = {
            definitions: await buildAuthorizationDefinitions(catalog),
            grants: await buildAuthorizationGrants({ catalog, grants: parityGrants }),
        };
        const copy = structuredClone(built);

        catalog.policies.visible.query.visible.$eq = false;
        (catalog.policies.default.children as Policy[]).length = 0;
        catalog.permissions[0]!.name = 'renamed';
        catalog.permissions[0]!.decisionStrategy = 'affirmative';

        expect(built).toEqual(copy);

        const evaluator = await createStoredEvaluator(built, identity);

        expect(await allowed(evaluator, { name: 'event_read', data: resource(realmB, true) })).toBe(true);
        expect(await allowed(evaluator, { name: 'event_read', data: resource(realmB, false) })).toBe(false);
    });

    describe('builders', () => {
        it('emit each layer as plain data, an empty list for none', async () => {
            const catalog = {
                policies: { binding: { type: 'permissionBinding', invert: null } },
                permissions: [definition('event_read', ['binding']), definition('open', [])],
            };

            expect({
                definitions: await buildAuthorizationDefinitions(catalog),
                grants: await buildAuthorizationGrants({ catalog, grants: [{ name: 'event_read', realm_scope: null }] }),
            }).toStrictEqual({
                definitions: [
                    {
                        permission: {
                            name: 'event_read',
                            realmId: null,
                            clientId: null,
                        },
                        policies: [{ type: 'permissionBinding' }],
                    },
                    {
                        permission: {
                            name: 'open',
                            realmId: null,
                            clientId: null,
                        },
                    },
                ],
                grants: [
                    {
                        permission: {
                            name: 'event_read',
                            realmId: null,
                            clientId: null,
                        },
                        realmScope: 'own',
                    },
                ],
            });

            const empty = { policies: {}, permissions: [] };

            expect(await buildAuthorizationDefinitions(empty)).toStrictEqual([]);
            expect(await buildAuthorizationGrants({ catalog: empty })).toStrictEqual([]);
        });

        it('report a grant naming a missing definition or policy stale', async () => {
            const catalog = { policies: { binding: { type: 'permissionBinding' } }, permissions: [definition('event_read', ['binding'])] };

            await expect(buildAuthorizationGrants({ catalog, grants: [grant('event_delete', 'any')] }))
                .rejects.toThrow(AuthorizationCatalogStaleError);
            await expect(buildAuthorizationGrants({ catalog, grants: [grant('event_read', 'any', ['missing'])] }))
                .rejects.toThrow(AuthorizationCatalogStaleError);
        });

        it('leave out an unresolved or unprojectable definition and drop its grants, keeping an unprojectable junction as the marker', async () => {
            const catalog = {
                policies: {
                    binding: { type: 'permissionBinding' },
                    future: { type: 'plan109future' },
                },
                permissions: [
                    definition('event_read', ['binding']),
                    definition('event_update', null),
                    definition('event_delete', ['future']),
                ],
            };
            const definitions = await buildAuthorizationDefinitions(catalog);
            const grants = await buildAuthorizationGrants({
                catalog,
                grants: [
                    grant('event_read', 'any'),
                    grant('event_read', 'own', ['future']),
                    grant('event_update', 'any'),
                    grant('event_delete', 'any'),
                ],
            });

            expect(definitions.map((entry) => entry.permission.name)).toEqual(['event_read']);
            expect(grants).toEqual([
                {
                    permission: {
                        name: 'event_read',
                        realmId: null,
                        clientId: null,
                    },
                    realmScope: 'any',
                },
                {
                    permission: {
                        name: 'event_read',
                        realmId: null,
                        clientId: null,
                    },
                    realmScope: 'own',
                    policies: [{ type: AUTHORIZATION_POLICY_WITHHELD_TYPE }],
                },
            ]);
        });

        it('refuse a duplicate namespace, naming the entry at fault', async () => {
            const catalog = {
                policies: {},
                permissions: [definition('event_read', []), definition('event_read', null)],
            };

            for (const build of [
                () => buildAuthorizationDefinitions(catalog),
                () => buildAuthorizationGrants({ catalog }),
            ]) {
                expect(await issuesOf(build)).toEqual([expect.objectContaining({ path: ['catalog', 'permissions', 1] })]);
            }
        });

        it('refuse a malformed catalog or grant list', async () => {
            const dangling = { policies: {}, permissions: [definition('event_read', ['missing'])] };

            for (const build of [
                (catalog: unknown) => buildAuthorizationDefinitions(catalog),
                (catalog: unknown) => buildAuthorizationGrants({ catalog }),
            ]) {
                expect((await issuesOf(() => build({ policies: {} })))[0]!.path)
                    .toEqual(['catalog', 'permissions']);
                expect((await issuesOf(() => build(dangling)))[0]!.path)
                    .toEqual(['catalog', 'permissions', 0, 'policies', 0]);
            }

            expect((await issuesOf(() => buildAuthorizationGrants({
                catalog: { policies: {}, permissions: [] },
                grants: [{ realm_scope: 'any' }],
            })))[0]!.path).toEqual(['grants', 0, 'name']);
        });
    });

    describe('evaluator over stored data', () => {
        it('refuses malformed definitions or grants with the path of the member at fault', async () => {
            const paths = async (fn: () => Promise<unknown>) => (await issuesOf(fn)).map((issue) => issue.path);
            const factory = await createAuthorizationEvaluatorFactory({ definitions: [] });

            expect(await paths(() => createAuthorizationEvaluatorFactory({ definitions: 'x' })))
                .toEqual([['definitions']]);
            expect(await paths(() => createAuthorizationEvaluatorFactory({ definitions: [binding('a'), { permission: {} }] })))
                .toEqual([['definitions', 1]]);
            expect(await paths(() => factory.create({
                ...identity,
                grants: [binding('a'), binding('a', undefined, { realmScope: 'everywhere' as Grant['realmScope'] })],
            }))).toEqual([['identity', 'grants', 1]]);
        });

        it('refuses a realm reach on a definition', async () => {
            const issues = await issuesOf(() => createAuthorizationEvaluatorFactory({ definitions: [binding('a'), binding('b', undefined, { realmScope: 'any' })] }));

            expect(issues).toEqual([expect.objectContaining({ path: ['definitions', 1, 'realmScope'] })]);
        });

        it('drops a definition whose tree does not project', async () => {
            const evaluator = await createStoredEvaluator({
                definitions: [
                    binding('a', [{ type: 'plan109future' }]),
                    binding('b', [{ type: 'attributes', query: 'broken' }]),
                    binding('c', [passes]),
                ],
            }, identity);

            expect(await allowed(evaluator, { name: 'a' })).toBe(false);
            expect(await allowed(evaluator, { name: 'b' })).toBe(false);
            expect(await allowed(evaluator, { name: 'c' })).toBe(true);
        });

        it('drops a grant with a binding check, an unprojectable tree or no definition', async () => {
            const evaluator = await createStoredEvaluator({
                definitions: [binding('a', [{ type: 'permissionBinding' }])],
                grants: [
                    binding('a', [{ type: 'permissionBinding' }], { realmScope: 'any' }),
                    binding('a', [{ type: 'composite', children: [passes, { type: 'permissionBinding' }] }], { realmScope: 'any' }),
                    binding('a', [{ type: 'plan109future' }], { realmScope: 'any' }),
                    binding('a', undefined, { realmScope: 'own' }),
                    binding('b', undefined, { realmScope: 'any' }),
                ],
            }, identity);

            expect(await allowed(evaluator, { name: 'a', data: resource(realmA, true) })).toBe(true);
            expect(await allowed(evaluator, { name: 'a', data: resource(realmB, true) })).toBe(false);
            expect(await allowed(evaluator, { name: 'b', data: resource(realmA, true) })).toBe(false);
        });

        it('evaluates a grant under its definition\'s decision strategy, not its own', async () => {
            const build = (definitionStrategy: 'affirmative' | 'unanimous', grantStrategy: 'affirmative' | 'unanimous') => {
                const permission = {
                    name: 'a',
                    realmId: null,
                    clientId: null,
                };

                return createStoredEvaluator({
                    definitions: [{
                        permission: { ...permission, decisionStrategy: definitionStrategy },
                        policies: [{ type: 'permissionBinding' }],
                    }],
                    grants: [{
                        permission: { ...permission, decisionStrategy: grantStrategy },
                        realmScope: 'any',
                        policies: [passes, fails],
                    }],
                }, identity);
            };

            expect(await allowed(await build('affirmative', 'unanimous'), { name: 'a' })).toBe(true);
            expect(await allowed(await build('unanimous', 'affirmative'), { name: 'a' })).toBe(false);
        });

        it('refuses the policy bypass options', async () => {
            const evaluator = await createStoredEvaluator({ definitions: [binding('a')] });

            await expect(evaluator.evaluate({ name: 'a', options: { policiesIncluded: ['x'] } }))
                .rejects.toThrow('The authorization evaluator does not accept policy bypass options.');
            await expect(evaluator.evaluate({ name: 'a', options: { policiesExcluded: ['x'] } }))
                .rejects.toThrow('The authorization evaluator does not accept policy bypass options.');
            await expect(evaluator.preEvaluate({ name: 'a', options: { pendingPolicies: 'permit' } }))
                .rejects.toThrow('The authorization evaluator does not accept policy bypass options.');
        });
    });

    describe('identity', () => {
        it('removes an identity the caller supplied for an anonymous evaluator', async () => {
            const evaluator = await createStoredEvaluator({ definitions: [binding('a', [passes])] });
            const data = new PolicyData();

            data.set(BuiltInPolicyType.IDENTITY, {
                id: identity.id,
                type: 'user',
                realmId: realmA,
            });
            data.setValidated(BuiltInPolicyType.IDENTITY);

            expect(await allowed(evaluator, { name: 'a', data })).toBe(false);
        });

        it('hands an identity a known, empty grant list when it carries none', async () => {
            // an inverted binding check passes on a known empty list and
            // denies on a missing one, so this tells the two apart
            const stored = { definitions: [binding('a', [{ type: 'permissionBinding', invert: true }])] };

            expect(await allowed(await createStoredEvaluator(stored, identity), { name: 'a' })).toBe(true);
            expect(await allowed(await createStoredEvaluator(stored), { name: 'a' })).toBe(false);
        });
    });

    describe('a grant tree that projects in part', () => {
        const client : Policy = { type: 'identity', types: ['client'] };
        const user : Policy = { type: 'identity', types: ['user'] };
        const unsupported : Policy = { type: 'unsupported' };
        const composite = (decisionStrategy: string, children: Policy[]) : Policy => ({
            type: 'composite',
            decisionStrategy,
            children,
        });

        async function verdicts(definitionPolicy: Policy, junction: Policy) {
            const catalog = {
                policies: { definition: definitionPolicy, junction },
                permissions: [definition('d', ['definition'])],
            };
            const grants = [grant('d', 'any', ['junction'])];
            const built = {
                definitions: await buildAuthorizationDefinitions(catalog),
                grants: await buildAuthorizationGrants({ catalog, grants }),
            };
            const stored = JSON.parse(JSON.stringify(built)) as typeof built;
            const output : boolean[] = [];

            for (const evaluator of [
                await createAuthorizationEvaluator({
                    catalog,
                    grants,
                    identity,
                }),
                await createStoredEvaluator(built, identity),
                await createStoredEvaluator(stored, identity),
            ]) {
                output.push(await allowed(evaluator, { name: 'd', data: resource(realmA, true) }));
                output.push(await allowed(evaluator, { name: 'd' }, 'preEvaluate'));
            }

            return output;
        }

        const inverted : Policy = { type: 'permissionBinding', invert: true };
        const plain : Policy = { type: 'permissionBinding' };
        const cases : [string, Policy, boolean | undefined][] = [
            ['unanimous over a decisive false sibling', composite('unanimous', [unsupported, client]), false],
            ['unanimous over a passing sibling', composite('unanimous', [unsupported, user]), undefined],
            ['affirmative over a passing sibling', composite('affirmative', [unsupported, user]), true],
            ['affirmative over a failing sibling', composite('affirmative', [unsupported, client]), undefined],
            ['an unsupported leaf alone', unsupported, undefined],
            [
                'a catalog tree already carrying a withheld child',
                composite('unanimous', [{ type: AUTHORIZATION_POLICY_WITHHELD_TYPE }, client]),
                false,
            ],
        ];

        // the last member is the grant term on the server: true, false, or
        // undefined for a term that cannot be evaluated, which no binding
        // check passes over
        it.each(cases)('decides an inverted binding check as the server does: %s', async (_, junction, grantTerm) => {
            const expected = grantTerm === false;

            expect(await verdicts(inverted, junction)).toEqual(Array(6).fill(expected));
        });

        it.each(cases)('decides a plain binding check as the server does: %s', async (_, junction, grantTerm) => {
            const expected = grantTerm === true;

            expect(await verdicts(plain, junction)).toEqual(Array(6).fill(expected));
        });

        it('stores the partial tree, which survives JSON and projects again as it is', async () => {
            const junction = composite('unanimous', [unsupported, client]);
            const grants = await buildAuthorizationGrants({
                catalog: { policies: { plain, junction }, permissions: [definition('d', ['plain'])] },
                grants: [grant('d', 'any', ['junction'])],
            });

            expect(grants[0]!.policies).toEqual([
                composite('unanimous', [{ type: AUTHORIZATION_POLICY_WITHHELD_TYPE }, client]),
            ]);
        });
    });

    describe('a grant that cannot be evaluated', () => {
        const policies = {
            inverted: { type: 'permissionBinding', invert: true },
            plain: { type: 'permissionBinding' },
            binding: { type: 'permissionBinding' },
            nested: { type: 'composite', children: [passes, { type: 'permissionBinding' }] },
            future: { type: 'plan109future' },
            withheld: { type: AUTHORIZATION_POLICY_WITHHELD_TYPE },
        };
        const junctions = ['binding', 'nested', 'future', 'withheld'];

        async function paths(definitionPolicy: string, grants: ReturnType<typeof grant>[]) {
            const catalog = {
                policies,
                permissions: [definition('d', [definitionPolicy])],
            };
            const built = {
                definitions: await buildAuthorizationDefinitions(catalog),
                grants: await buildAuthorizationGrants({ catalog, grants }),
            };
            const stored = JSON.parse(JSON.stringify(built)) as typeof built;

            return [
                await createAuthorizationEvaluator({
                    catalog,
                    grants,
                    identity,
                }),
                await createStoredEvaluator(built, identity),
                await createStoredEvaluator(stored, identity),
            ];
        }

        async function verdictsOf(evaluators: IPermissionEvaluator[]) {
            const output : boolean[] = [];

            for (const evaluator of evaluators) {
                output.push(await allowed(evaluator, { name: 'd', data: resource(realmA, true) }));
                output.push(await allowed(evaluator, { name: 'd' }, 'preEvaluate'));
            }

            return output;
        }

        it.each(junctions)('keeps it as a term an inverted binding check cannot pass over (%s)', async (junction) => {
            expect(await verdictsOf(await paths('inverted', [grant('d', 'any', [junction])])))
                .toEqual([false, false, false, false, false, false]);
        });

        it('lets an inverted binding check pass over no grant at all', async () => {
            expect(await verdictsOf(await paths('inverted', [])))
                .toEqual([true, true, true, true, true, true]);
        });

        it.each(junctions)('denies through a plain binding check unless another grant passes (%s)', async (junction) => {
            expect(await verdictsOf(await paths('plain', [grant('d', 'any', [junction])])))
                .toEqual([false, false, false, false, false, false]);
            expect(await verdictsOf(await paths('plain', [grant('d', 'any', [junction]), grant('d', 'any')])))
                .toEqual([true, true, true, true, true, true]);
        });

        it('stores the grant with the tree it cannot evaluate, or the withheld marker', async () => {
            const grants = await buildAuthorizationGrants({
                catalog: { policies, permissions: [definition('d', ['plain'])] },
                grants: junctions.map((junction) => grant('d', 'any', [junction])),
            });

            expect(grants.map((entry) => entry.policies)).toEqual([
                [{ type: 'permissionBinding' }],
                [{ type: 'composite', children: [passes, { type: 'permissionBinding' }] }],
                [{ type: AUTHORIZATION_POLICY_WITHHELD_TYPE }],
                [{ type: AUTHORIZATION_POLICY_WITHHELD_TYPE }],
            ]);
        });

        it('never evaluates the withheld marker with a caller-supplied evaluator', async () => {
            const evaluators = {
                ...PolicyDefaultEvaluators,
                [AUTHORIZATION_POLICY_WITHHELD_TYPE]: { evaluate: async () => ({ success: true }) },
            };
            const catalog = { policies, permissions: [definition('d', ['plain'])] };
            const grants = [grant('d', 'any', ['future'])];
            const stored = {
                definitions: await buildAuthorizationDefinitions(catalog),
                grants: await buildAuthorizationGrants({ catalog, grants }),
            };

            expect(await allowed(await createAuthorizationEvaluator({
                catalog,
                grants,
                identity,
            }, { evaluators }), { name: 'd' })).toBe(false);
            expect(await allowed(await createStoredEvaluator(stored, identity, { evaluators }), { name: 'd' })).toBe(false);
        });
    });

    describe('definitions and grants of different catalog reads', () => {
        const older = {
            policies: {
                binding: { type: 'permissionBinding' },
                visible: { type: 'attributes', query: { visible: { $eq: true } } },
            },
            permissions: [definition('d', ['binding'])],
        };

        it('applies a restriction the definition gained after the grants were built', async () => {
            const newer = { ...older, permissions: [definition('d', ['binding', 'visible'])] };
            const grants = await buildAuthorizationGrants({ catalog: older, grants: [grant('d', 'any')] });

            const before = await createStoredEvaluator({ definitions: await buildAuthorizationDefinitions(older), grants }, identity);
            const after = await createStoredEvaluator({ definitions: await buildAuthorizationDefinitions(newer), grants }, identity);

            expect(await allowed(before, { name: 'd', data: resource(realmA, false) })).toBe(true);
            expect(await allowed(after, { name: 'd', data: resource(realmA, false) })).toBe(false);
            expect(await allowed(after, { name: 'd', data: resource(realmA, true) })).toBe(true);
        });

        it('drops the grant of a definition removed since, which then denies', async () => {
            const newer = { ...older, permissions: [definition('other', [])] };
            const grants = await buildAuthorizationGrants({ catalog: older, grants: [grant('d', 'any')] });
            const evaluator = await createStoredEvaluator({ definitions: await buildAuthorizationDefinitions(newer), grants }, identity);

            expect(await allowed(evaluator, { name: 'd', data: resource(realmA, true) })).toBe(false);
            expect(await allowed(evaluator, { name: 'd' }, 'preEvaluate')).toBe(false);
            expect(await allowed(evaluator, { name: 'other' })).toBe(true);
        });

        it('keeps the junction restrictions a grant was built with', async () => {
            const newer = {
                ...older,
                policies: { ...older.policies, visible: { type: 'attributes', query: { visible: { $eq: false } } } },
            };
            const grants = await buildAuthorizationGrants({ catalog: older, grants: [grant('d', 'any', ['visible'])] });
            const evaluator = await createStoredEvaluator({ definitions: await buildAuthorizationDefinitions(newer), grants }, identity);

            expect(await allowed(evaluator, { name: 'd', data: resource(realmA, true) })).toBe(true);
            expect(await allowed(evaluator, { name: 'd', data: resource(realmA, false) })).toBe(false);
        });
    });

    describe('one factory for several identities', () => {
        it('projects the definitions once and keeps the grants of each identity apart', async () => {
            let projections = 0;
            const validator = new Container<{ value: number }>();

            validator.mount('value', createValidator(z.number().refine(() => {
                projections++;

                return true;
            })));

            const options = {
                validators: { ...PolicyDefaultValidators, counted: validator },
                evaluators: { ...PolicyDefaultEvaluators, counted: { evaluate: async () => ({ success: true }) } },
            };
            const catalog = {
                policies: { binding: { type: 'permissionBinding' }, counted: { type: 'counted', value: 1 } },
                permissions: [definition('a', ['binding', 'counted']), definition('b', ['binding'])],
            };
            const definitions = await buildAuthorizationDefinitions(catalog, options);
            const grantsOf = (name: string) => buildAuthorizationGrants({ catalog, grants: [grant(name, 'any')] }, options);
            const first = { ...identity, grants: await grantsOf('a') };
            const second = {
                ...identity,
                id: '245e3c5d-5747-4fbd-8554-c33d34780c59',
                grants: await grantsOf('b'),
            };

            projections = 0;

            const factory = await createAuthorizationEvaluatorFactory({ definitions }, options);

            expect(projections).toBe(1);

            const evaluators = [await factory.create(first), await factory.create(second), await factory.create()];

            expect(projections).toBe(1);
            expect(await Promise.all(evaluators.map((evaluator) => allowed(evaluator, { name: 'a' }))))
                .toEqual([true, false, false]);
            expect(await Promise.all(evaluators.map((evaluator) => allowed(evaluator, { name: 'b' }))))
                .toEqual([false, true, false]);
            expect(projections).toBe(1);
        });
    });

    describe('definitions without grants', () => {
        const flat = {
            definitions: [
                binding('a', [fails]),
                binding('a', [passes]),
                binding('denied', [fails]),
                binding('denied', [fails]),
                { permission: { name: 'any', decisionStrategy: 'affirmative' as const }, policies: [passes, fails] },
                { permission: { name: 'all', decisionStrategy: 'unanimous' as const }, policies: [passes, fails] },
                binding('free'),
                binding('bound', [{ type: 'permissionBinding' }]),
            ],
        };

        it('ORs the bindings of a name and combines one binding\'s policies under its strategy', async () => {
            const evaluator = await createStoredEvaluator(flat, identity);

            expect(await allowed(evaluator, { name: 'a' })).toBe(true);
            expect(await allowed(evaluator, { name: 'denied' })).toBe(false);
            expect(await allowed(evaluator, { name: 'any' })).toBe(true);
            expect(await allowed(evaluator, { name: 'all' })).toBe(false);
            expect(await allowed(evaluator, { name: 'free' })).toBe(true);
            expect(await allowed(evaluator, { name: 'unknown' })).toBe(false);
        });

        it('denies a binding check without and with an identity', async () => {
            const anonymous = await createStoredEvaluator(flat);
            const identified = await createStoredEvaluator(flat, identity);

            expect(await allowed(anonymous, { name: 'bound' })).toBe(false);
            expect(await allowed(identified, { name: 'bound' })).toBe(false);
            expect(await allowed(anonymous, { name: 'free' })).toBe(true);
        });
    });
});
