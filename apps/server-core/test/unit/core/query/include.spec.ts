/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { BuiltInPolicyType, PermissionError } from '@authup/access';
import { IdentityType, PermissionName } from '@authup/core-kit';
import type { Client } from '@authup/core-kit';
import type { ActorContext } from '@authup/server-kit';
import { FakePermissionEvaluator } from '@authup/server-test-kit';
import {
    Field,
    Fields,
    Query,
    Relation,
    Relations,
    defineSchema,
} from '@rapiq/core';
import { describe, expect, it } from 'vitest';
import { redactUnreachedRelations } from '../../../../src/core/query/include.ts';
import { ReachCheckField } from '../../../../src/core/query/projection.ts';
import { consentSchema } from '../../../../src/core/entities/consent/schema.ts';
import { permissionPolicySchema } from '../../../../src/core/entities/permission-policy/schema.ts';
import { policySchema } from '../../../../src/core/entities/policy/schema.ts';
import { sessionSchema } from '../../../../src/core/entities/session/schema.ts';
import { sessionTokenSchema } from '../../../../src/core/entities/session-token/schema.ts';
import { userPermissionSchema } from '../../../../src/core/entities/user-permission/schema.ts';
import { userRoleSchema } from '../../../../src/core/entities/user-role/schema.ts';
import { userSchema } from '../../../../src/core/entities/user/schema.ts';
import { createClientMatchActor } from '../helpers/index.ts';

function include(...names: string[]) {
    return new Query({ relations: new Relations(names.map((name) => new Relation(name))) });
}

function pick(...names: string[]) {
    return new Query({ fields: new Fields(names.map((name) => new Field(name))) });
}

function reachOnly(realmIds: (string | null)[]) {
    return new FakePermissionEvaluator(({ method, ctx }) => {
        if (method !== 'evaluateOneOf') {
            return;
        }

        const realm = ctx.data?.get(BuiltInPolicyType.REALM_MATCH);

        if (!realmIds.includes(realm as string | null)) {
            throw PermissionError.denied('test');
        }
    });
}

describe('core/query/include', () => {
    it('should strip a joined row outside the target reach and keep the parent', async () => {
        const evaluator = reachOnly(['r1', null]);
        const actor: ActorContext = { permissionEvaluator: evaluator };

        const rows = [
            {
                id: 'a', 
                roleId: 'own', 
                role: { id: 'own', realmId: 'r1' }, 
            },
            {
                id: 'b', 
                roleId: 'foreign', 
                role: { id: 'foreign', realmId: 'r2' }, 
            },
            {
                id: 'c', 
                roleId: 'global', 
                role: { id: 'global', realmId: null }, 
            },
        ];

        const output = await redactUnreachedRelations(rows, include('role'), userRoleSchema, actor);

        expect(output).toHaveLength(3);
        expect(output[0].role).toBeDefined();
        expect(output[1].role).toBeUndefined();
        expect(output[1].roleId).toEqual('foreign');
        expect(output[2].role).toBeDefined();

        expect(evaluator.compileCalls).toHaveLength(1);
        expect(evaluator.compileCalls[0].name).toEqual([
            PermissionName.ROLE_READ,
            PermissionName.ROLE_UPDATE,
            PermissionName.ROLE_DELETE,
        ]);
    });

    it('should evaluate a joined row shared by several parents once', async () => {
        const evaluator = reachOnly(['r1']);
        const actor: ActorContext = { permissionEvaluator: evaluator };

        const rows = [
            { id: 'a', role: { id: 'shared', realmId: 'r1' } },
            { id: 'b', role: { id: 'shared', realmId: 'r1' } },
        ];

        await redactUnreachedRelations(rows, include('role'), userRoleSchema, actor);

        expect(evaluator.evaluateOneOfCalls).toHaveLength(1);
    });

    it('should check a joined row on its loaded columns and name the ones the response carries', async () => {
        // read while the check runs: the row is trimmed afterwards
        const checked: { email: unknown, names: unknown }[] = [];
        const evaluator = new FakePermissionEvaluator(({ method, ctx }) => {
            const row = ctx.data?.get<Record<string, unknown> | undefined>(BuiltInPolicyType.ATTRIBUTES);

            if (method === 'evaluateOneOf' && row?.id === 'user') {
                checked.push({ email: row.email, names: ctx.data?.get(BuiltInPolicyType.ATTRIBUTE_NAMES) });
            }
        });
        const actor: ActorContext = { permissionEvaluator: evaluator };

        const rows: Record<string, any>[] = [
            {
                id: 'token',
                session: {
                    id: 'session',
                    realmId: 'r1',
                    user: {
                        id: 'user',
                        realmId: 'r1',
                        name: 'jane',
                        email: 'jane@example.com',
                    },
                },
            },
        ];

        const query = new Query({
            fields: new Fields([
                new Field('id'),
                new Field('session.id'),
                new Field('session.realmId'),
                new Field('session.user.id'),
                new Field('session.user.realmId'),
                new Field('session.user.name'),
                new ReachCheckField('session.user.email'),
            ]),
            relations: new Relations([new Relation('session'), new Relation('session.user')]),
        });

        await redactUnreachedRelations(rows, query, sessionTokenSchema, actor);

        expect(checked).toEqual([{ email: 'jane@example.com', names: ['id', 'realmId', 'name'] }]);

        expect(rows[0].session.user).toEqual({
            id: 'user',
            realmId: 'r1',
            name: 'jane',
        });
    });

    it('should keep every joined row on an unbounded reach without evaluating rows', async () => {
        const evaluator = reachOnly([]);

        evaluator.setCompileResult({ verdict: 'allow' });

        const rows = [{ id: 'a', role: { id: 'foreign', realmId: 'r2' } }];

        await redactUnreachedRelations(rows, include('role'), userRoleSchema, { permissionEvaluator: evaluator });

        expect(rows[0].role).toBeDefined();
        expect(evaluator.evaluateOneOfCalls).toHaveLength(0);
    });

    it('should strip a joined row whose realm was not projected', async () => {
        const evaluator = reachOnly([null]);

        const rows: Record<string, any>[] = [{ id: 'a', role: { id: 'r', name: 'x' } }];

        await redactUnreachedRelations(rows, include('role'), userRoleSchema, { permissionEvaluator: evaluator });

        expect(rows[0].role).toBeUndefined();
    });

    it('should keep the actor\'s own identity joined without a read grant', async () => {
        const evaluator = new FakePermissionEvaluator();

        evaluator.setCompileResult({ verdict: 'deny' });

        const actor: ActorContext = {
            permissionEvaluator: evaluator,
            identity: { type: IdentityType.CLIENT, data: { id: 'self', realmId: 'r1' } as Client },
        };

        const rows = [
            { id: 's1', client: { id: 'self', realmId: 'r1' } },
            { id: 's2', client: { id: 'other', realmId: 'r1' } },
        ];

        await redactUnreachedRelations(rows, include('client'), sessionSchema, actor);

        expect(rows[0].client).toBeDefined();
        expect(rows[1].client).toBeUndefined();
    });

    it('should leave an ungated target untouched', async () => {
        const evaluator = new FakePermissionEvaluator();

        evaluator.denyAll();

        const rows = [{ id: 's1', realm: { id: 'r2' } }];

        await redactUnreachedRelations(rows, include('realm'), sessionSchema, { permissionEvaluator: evaluator });

        expect(rows[0].realm).toBeDefined();
        expect(evaluator.compileCalls).toHaveLength(0);
    });

    describe('owning client (clientMatch)', () => {
        const realmId = randomUUID();
        const clientId = randomUUID();
        const otherClientId = randomUUID();

        it('should keep a joined role the actor owns and strip a foreign one', async () => {
            const actor = await createClientMatchActor({
                clientId, 
                realmId, 
                names: [PermissionName.ROLE_READ], 
            });

            const rows: Record<string, any>[] = [
                {
                    id: randomUUID(),
                    role: {
                        id: randomUUID(), 
                        realmId, 
                        clientId, 
                    }, 
                },
                {
                    id: randomUUID(),
                    role: {
                        id: randomUUID(), 
                        realmId, 
                        clientId: otherClientId, 
                    }, 
                },
                { id: randomUUID(), role: { id: randomUUID(), realmId } },
            ];

            await redactUnreachedRelations(rows, include('role'), userRoleSchema, actor);

            expect(rows[0].role).toBeDefined();
            expect(rows[1].role).toBeUndefined();
            expect(rows[2].role).toBeUndefined();
        });

        it('should keep a joined permission the actor owns and strip a foreign one', async () => {
            const actor = await createClientMatchActor({
                clientId, 
                realmId, 
                names: [PermissionName.PERMISSION_READ], 
            });

            const rows: Record<string, any>[] = [
                {
                    id: randomUUID(),
                    permission: {
                        id: randomUUID(), 
                        realmId, 
                        clientId, 
                    }, 
                },
                {
                    id: randomUUID(),
                    permission: {
                        id: randomUUID(), 
                        realmId, 
                        clientId: otherClientId, 
                    }, 
                },
            ];

            await redactUnreachedRelations(rows, include('permission'), userPermissionSchema, actor);

            expect(rows[0].permission).toBeDefined();
            expect(rows[1].permission).toBeUndefined();
        });

        it('should keep a joined policy the actor owns and strip a foreign one', async () => {
            const actor = await createClientMatchActor({
                clientId,
                realmId,
                names: [PermissionName.PERMISSION_READ],
            });

            const rows: Record<string, any>[] = [
                {
                    id: randomUUID(),
                    policy: {
                        id: randomUUID(),
                        realmId,
                        clientId,
                    },
                },
                {
                    id: randomUUID(),
                    policy: {
                        id: randomUUID(),
                        realmId,
                        clientId: otherClientId,
                    },
                },
            ];

            await redactUnreachedRelations(rows, include('policy'), permissionPolicySchema, actor);

            expect(rows[0].policy).toBeDefined();
            expect(rows[1].policy).toBeUndefined();
        });

        it('should keep the joined children of a policy the actor owns', async () => {
            const actor = await createClientMatchActor({
                clientId,
                realmId,
                names: [PermissionName.PERMISSION_READ],
            });

            const rows: Record<string, any>[] = [
                {
                    id: randomUUID(),
                    realmId,
                    clientId,
                    children: [
                        {
                            id: randomUUID(),
                            realmId,
                            clientId,
                        },
                    ],
                },
            ];

            await redactUnreachedRelations(rows, include('children'), policySchema, actor);

            expect(rows[0].children).toHaveLength(1);
        });
    });

    describe('relation declarations', () => {
        it('should strip an explicit whole-relation pick outside the target reach', async () => {
            const evaluator = reachOnly(['r1']);

            const rows: Record<string, any>[] = [
                { id: 'a', role: { id: 'own', realmId: 'r1' } },
                { id: 'b', role: { id: 'foreign', realmId: 'r2' } },
            ];

            await redactUnreachedRelations(rows, pick('id', 'role'), userRoleSchema, { permissionEvaluator: evaluator });

            expect(rows[0].role).toBeDefined();
            expect(rows[1].role).toBeUndefined();
        });

        it('should strip a nested whole-relation pick outside the target reach', async () => {
            const evaluator = reachOnly(['r1']);

            const rows: Record<string, any>[] = [
                {
                    id: 'a',
                    user: {
                        id: 'u', 
                        realmId: 'r1', 
                        realm: { id: 'r1' }, 
                    }, 
                },
                {
                    id: 'b',
                    user: {
                        id: 'v', 
                        realmId: 'r2', 
                        realm: { id: 'r2' }, 
                    }, 
                },
            ];

            await redactUnreachedRelations(rows, pick('user.realm'), userRoleSchema, { permissionEvaluator: evaluator });

            expect(rows[0].user.realm).toBeDefined();
            expect(rows[1].user).toBeUndefined();
        });

        it('should keep a dotted attribute pick untouched', async () => {
            const evaluator = new FakePermissionEvaluator();

            evaluator.setCompileResult({ verdict: 'deny' });

            const rows: Record<string, any>[] = [{ id: 'a', attributes: { 'app.theme': 'dark' } }];

            await redactUnreachedRelations(rows, pick('attributes.app.theme'), userSchema, { permissionEvaluator: evaluator });

            expect(rows[0].attributes).toEqual({ 'app.theme': 'dark' });
            expect(evaluator.compileCalls).toHaveLength(0);
        });

        it('should keep a key namespace named like a gated entity type', async () => {
            const evaluator = new FakePermissionEvaluator();

            evaluator.setCompileResult({ verdict: 'deny' });

            const schema = defineSchema({ name: 'probe', fields: { allowed: ['client.*'] } });
            const rows: Record<string, any>[] = [{ id: 'a', client: { theme: 'dark' } }];

            await redactUnreachedRelations(rows, pick('client.theme'), schema, { permissionEvaluator: evaluator });

            expect(rows[0].client).toEqual({ theme: 'dark' });
            expect(evaluator.compileCalls).toHaveLength(0);
        });

        it('should keep a scalar column named like a gated entity type', async () => {
            const evaluator = new FakePermissionEvaluator();

            evaluator.setCompileResult({ verdict: 'deny' });

            const rows: Record<string, any>[] = [{ id: 'a', scope: 'openid' }];

            await redactUnreachedRelations(rows, pick('id', 'scope'), consentSchema, { permissionEvaluator: evaluator });

            expect(rows[0].scope).toEqual('openid');
            expect(evaluator.compileCalls).toHaveLength(0);
        });
    });
});
