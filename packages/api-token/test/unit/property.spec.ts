/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    ActorIdentity,
    AnyPolicy,
    Grant,
    IPermissionEvaluator,
} from '@authup/access';
import { createAuthorizationSnapshotEvaluator, reachesRecord } from '@authup/access';
import type { DecisionStrategy } from '@authup/kit';
import { compileFilters } from '@rapiq/adapter-memory';
import { expect, it } from 'vitest';
import type { ApiTokenActor, ApiTokenCreator } from '../../src/index.ts';
import { ApiTokenService, StaticApiTokenVerifier } from '../../src/index.ts';
import {
    REALM_ID,
    REALM_ID_OTHER,
    SUBJECT_ID,
    SYSTEM_DEFAULT,
    USER,
} from '../utils/creator.ts';
import { createRepository } from '../utils/repository.ts';

const CLIENT_ID = '0198f0a0-0000-7000-8000-00000000000c';
const ROUNDS = Number(process.env.API_TOKEN_ROUNDS ?? 200);
const SEED = Number(process.env.API_TOKEN_SEED ?? 141);

const SCOPES = ['none', 'own', 'ownOrNull', 'any'] as const;
const STRATEGIES = ['unanimous', 'affirmative', 'consensus'] as const;
const TEAM_A = { type: 'attributes', query: { team: 'a' } };
const LEAVES : AnyPolicy[] = [
    TEAM_A,
    { type: 'attributes', query: { team: 'b' } },
    { type: 'attributes', query: { level: 1 } },
    { type: 'attributes', query: { team: { $in: ['a'] } } },
    { type: 'date', end: 1 },
    { type: 'date', start: 1 },
    { type: 'attributeNames', names: ['team', 'realm'] },
    { type: 'identity' },
    { type: 'identity', types: ['user'] },
    { type: 'identity', types: ['client'] },
    { type: 'identity', types: ['apiToken'] },
    { type: 'clientMatch' },
    { type: 'realmMatch' },
    { type: 'realmMatch', attributeName: 'realm' },
    {
        type: 'realmMatch',
        attributeName: 'realm',
        attributeNullMatchAll: true,
    },
    {
        type: 'realmMatch',
        attributeName: 'real',
        attributeNameStrict: false,
    },
    { type: 'realmMatch', scope: 'own' },
    { type: 'realmMatch', scope: 'ownOrNull' },
    { type: 'realmMatch', scope: 'any' },
    { type: 'permissionBinding' },
    { type: 'composite', children: [] },
].flatMap((policy) => [policy, { ...policy, invert: true }]);

const CLIENT : ActorIdentity = {
    type: 'client',
    id: CLIENT_ID,
    clientId: CLIENT_ID,
    realmId: REALM_ID,
    realmName: 'one',
};
const IDENTITIES : ActorIdentity[] = [
    USER,
    CLIENT,
    { ...USER, clientId: CLIENT_ID },
    { type: 'user', id: SUBJECT_ID },
    {
        type: 'user',
        id: SUBJECT_ID,
        realmId: REALM_ID,
    },
    {
        type: 'user',
        id: SUBJECT_ID,
        realmName: 'one',
    },
];
const PERMISSIONS : Grant['permission'][] = [
    { name: 'post_update' },
    { name: 'post_update', realmId: REALM_ID },
    { name: 'post_update', clientId: CLIENT_ID },
    { name: 'post_read' },
];
const ROWS = [REALM_ID, REALM_ID_OTHER, null].flatMap((realm_id) => ['a', 'b'].flatMap((team) => [1, 2]
    .flatMap((level) => [CLIENT_ID, null].flatMap((client_id) => ['one', 'two', REALM_ID, null].map((realm) => ({
        realm_id,
        client_id,
        team,
        level,
        realm,
        real_x: realm,
    }))))));

/** mulberry32: the same cases on every run. */
function createRandom(seed: number) : () => number {
    let state = seed;

    return () => {
        state = (state + 0x6D2B79F5) | 0;

        let t = Math.imul(state ^ (state >>> 15), 1 | state);

        t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

it('no token passes a check its creator fails', async () => {
    const random = createRandom(SEED);
    const pick = <T>(list: readonly T[]) : T => list[Math.floor(random() * list.length)]!;
    const times = <T>(count: number, fn: () => T) : T[] => Array.from({ length: count }, () => fn());
    const tree = (depth: number) : AnyPolicy => (depth === 0 || random() < 0.65 ?
        structuredClone(pick(LEAVES)) :
        {
            type: 'composite',
            decisionStrategy: pick([undefined, ...STRATEGIES]),
            invert: random() < 0.25,
            children: times(1 + Math.floor(random() * 2), () => tree(depth - 1)),
        });
    const some = (max: number) => (random() < 0.5 ? [] : times(Math.floor(random() * (max + 1)), () => tree(2)));
    const withStrategy = (permission: Grant['permission']) => ({
        ...permission,
        ...(random() < 0.6 ? {} : { decisionStrategy: pick(STRATEGIES) }),
    });
    const mutate = (grant: Grant) : Grant => {
        const {
            permission,
            policies = [],
            realmScope,
        } = structuredClone(grant);
        const build = (change: Partial<Grant>) => ({
            permission,
            policies,
            realmScope,
            ...change,
        });

        return pick([
            () => build({ realmScope: pick(SCOPES) }),
            () => build({ policies: policies.toSpliced(Math.floor(random() * policies.length), 1) }),
            () => build({ permission: { ...permission, decisionStrategy: pick(STRATEGIES) } }),
            () => build({
                policies: [{
                    type: 'composite',
                    decisionStrategy: pick(STRATEGIES),
                    invert: random() < 0.2,
                    children: policies,
                }],
            }),
            () => build({ policies: [...policies, tree(1)] }),
            () => build({ permission: pick(PERMISSIONS) }),
            () => build({ policies: policies.map((policy) => (random() < 0.5 ? { ...policy, invert: !policy.invert } : policy)) }),
        ])();
    };

    const accepted = {
        own: 0,
        asCreator: 0,
        fromStatic: 0,
    };
    let passed = 0;

    /** Asks both the same and expects the creator to pass wherever the token does. */
    const compare = async (token: IPermissionEvaluator, creator: IPermissionEvaluator, used: Grant['permission'][], state: () => string) => {
        const passes = (fn: () => Promise<void>) => fn().then(() => true, (e: unknown) => {
            expect(e, state()).toHaveProperty('code', expect.stringContaining('permission'));

            return false;
        });
        const expectBoth = async (check: unknown, ask: (evaluator: IPermissionEvaluator) => Promise<boolean>) => {
            if (!await ask(token)) {
                return;
            }

            passed++;
            expect(await ask(creator), `${JSON.stringify(check)} ${state()}`).toBe(true);
        };

        for (const {
            name,
            realmId,
            clientId,
        } of used) {
            const owner = { realmId, clientId };

            for (let i = 0; i < 12; i++) {
                const row = pick(ROWS);
                const check = {
                    name,
                    ...owner,
                    realm: pick([row.realm_id, row.realm_id, false, [REALM_ID, null], [REALM_ID], 'one', []] as const) as string | null | false,
                    ...(random() < 0.7 ? { client: row.client_id } : {}),
                    ...(random() < 0.85 ? { data: { attributes: row } } : {}),
                };

                await expectBoth(check, (evaluator) => reachesRecord(evaluator, check));
            }

            for (const method of ['evaluate', 'preEvaluate', 'evaluateOneOf', 'preEvaluateOneOf'] as const) {
                for (const names of [name, ['post_update', 'post_read'], [name, 'unknown'], ['post_read', name, 'unknown']]) {
                    for (const decisionStrategy of STRATEGIES) {
                        const check = {
                            ...owner,
                            name: names,
                            options: { decisionStrategy: decisionStrategy as DecisionStrategy },
                        };

                        await expectBoth({ method, ...check }, (evaluator) => passes(() => evaluator[method](check)));
                    }
                }
            }

            for (const context of [
                { realmAttributeName: 'realm_id', clientAttributeName: 'client_id' },
                {},
                { realm: false as const },
                { realm: REALM_ID },
                { realm: null },
                { realm: REALM_ID_OTHER, clientAttributeName: 'client_id' },
            ]) {
                const check = {
                    name,
                    ...owner,
                    ...context,
                };
                const [mine, theirs] = await Promise.all([token.compile(check), creator.compile(check)]);
                const message = `${JSON.stringify(check)} ${state()}`;

                if (mine.verdict === 'allow') {
                    expect(theirs.verdict, message).toBe('allow');
                }

                // `post` asks per record, which is compared above
                if (mine.verdict !== 'conditional' || theirs.verdict === 'allow' || theirs.verdict === 'post') {
                    continue;
                }

                const rows = ROWS.filter((row) => compileFilters(mine.condition, { caseSensitive: true })(row));
                const isWithin = rows.every((row) => theirs.verdict === 'conditional' &&
                    compileFilters(theirs.condition, { caseSensitive: true })(row));

                expect(isWithin, message).toBe(true);
            }
        }
    };

    for (let round = 0; round < ROUNDS; round++) {
        const used = PERMISSIONS.filter(() => random() < 0.5);

        if (used.length === 0) {
            used.push(PERMISSIONS[0]!);
        }

        const definitions = used.flatMap((permission) => times(random() < 0.85 ? 1 : pick([0, 2]), () => ({
            permission: withStrategy(permission),
            policies: [
                ...pick([[SYSTEM_DEFAULT], [SYSTEM_DEFAULT], [{ type: 'identity' }, { type: 'permissionBinding' }], [{ type: 'permissionBinding' }], []]),
                ...some(1),
            ].toSorted(() => random() - 0.5),
        })));
        const grants = times(1 + Math.floor(random() * 3), () => ({
            permission: withStrategy(pick(used)),
            realmScope: pick(SCOPES),
            policies: some(2),
        }));
        let creator : ApiTokenCreator = {
            identity: pick(IDENTITIES),
            snapshot: { definitions, grants },
            token: null,
        };
        const kind = pick(['own', 'own', 'asCreator', 'asCreator', 'fromStatic'] as const);
        const actsAsCreator = kind === 'asCreator';

        if (kind === 'fromStatic') {
            const value = 'a-value-of-the-configuration';
            const statics = await StaticApiTokenVerifier.create([{
                value,
                name: 'ci',
                grants,
                realmId: creator.identity.realmId ?? undefined,
                realmName: creator.identity.realmName ?? undefined,
            }]);

            creator = (await statics.verify(value))!;
        }

        const service = new ApiTokenService({
            repository: createRepository(),
            prefix: 'app',
            resolveCreatorSnapshot: () => creator.snapshot,
        });
        const evaluator = await createAuthorizationSnapshotEvaluator({ identity: creator.identity, snapshot: creator.snapshot });
        const delegable = await service.getDelegableGrants(creator, { actsAsCreator });
        const pool = [...definitions, ...grants].flatMap((entry) => entry.policies);

        for (const asked of [
            // what the creator is told it may pass on, what it holds, both changed, and any mix
            delegable,
            grants,
            ...[...delegable, ...grants].map((grant) => [mutate(grant)]),
            [{
                permission: withStrategy(pick(used)),
                realmScope: pick(SCOPES),
                policies: pool.filter(() => random() < 0.6),
            }],
            [{ permission: pick(used), realmScope: 'any' as const }],
        ]) {
            let token : ApiTokenActor;

            try {
                const { value } = await service.create({
                    name: 'ci',
                    grants: asked,
                    actsAsCreator,
                }, creator);

                token = (await service.verify(value))!;
            } catch {
                expect(asked === delegable && delegable.length > 0, 'what is offered is accepted').toBe(false);

                continue;
            }

            expect(await token.grants(), 'a creator who lost nothing leaves the token whole').toHaveLength(asked.length);
            accepted[kind]++;
            await compare(token.permissionEvaluator, evaluator, used, () => JSON.stringify({
                creator,
                actsAsCreator,
                asked,
            }));
        }
    }

    // the rule must accept enough for the test to say anything
    expect(accepted.own).toBeGreaterThan(ROUNDS / 4);
    expect(accepted.asCreator).toBeGreaterThan(ROUNDS / 4);
    expect(accepted.fromStatic).toBeGreaterThan(ROUNDS / 8);
    expect(passed).toBeGreaterThan(ROUNDS * 10);
}, 600_000);
