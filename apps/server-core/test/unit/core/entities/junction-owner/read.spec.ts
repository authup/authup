/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { BuiltInPolicyType } from '@authup/access';
import { PermissionName } from '@authup/core-kit';
import type { UserRole } from '@authup/core-kit';
import { ErrorCode } from '@authup/errors';
import { createAllowAllActor, createDenyAllActor } from '@authup/server-test-kit';
import type { FakeActorContext } from '@authup/server-test-kit';
import { MemoryEntityRepository } from '@repoly/memory';
import {
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { readJunctionCollection } from '../../../../../src/core/entities/junction-owner/index.ts';
import type { OwnedDefinition } from '../../../../../src/core/entities/junction-owner/index.ts';
import { userRoleSchema } from '../../../../../src/core/entities/user-role/schema.ts';

const NAMES = [PermissionName.USER_ROLE_READ];

describe('core/entities/junction-owner/read', () => {
    let repository: MemoryEntityRepository<UserRole>;
    let lookups: string[][];
    let clientId: string;
    let roleId: string;

    beforeEach(() => {
        repository = new MemoryEntityRepository<UserRole>({ defaults: { userRealmId: null } });
        lookups = [];
        clientId = randomUUID();
        roleId = randomUUID();
    });

    function read(query: Record<string, any>, actor: FakeActorContext, owned = true) {
        return readJunctionCollection<UserRole>(query, actor, {
            names: NAMES,
            schema: userRoleSchema,
            repository,
            ownerRealmKey: 'userRealmId',
            ...(owned ? {
                definition: {
                    key: 'roleId',
                    relation: 'role',
                    repository: {
                        findManyBy: async (where: Record<string, any>): Promise<OwnedDefinition[]> => {
                            lookups.push(where.id);

                            return [{ id: roleId, clientId }];
                        },
                    },
                },
            } : {}),
            realm: (row) => row.userRealmId,
            attributes: (row) => ({ ...row }),
        });
    }

    it('refuses an actor without a grant', async () => {
        const actor = createDenyAllActor();

        await expect(read({}, actor)).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        expect(actor.permissionEvaluator.compileCalls).toEqual([]);
    });

    it('lowers the reach onto the owner realm key', async () => {
        const actor = createAllowAllActor();

        actor.permissionEvaluator.setCompileResult({ verdict: 'allow' });
        repository.seed({ roleId });

        const { data } = await read({}, actor);

        expect(data).toHaveLength(1);
        expect(actor.permissionEvaluator.compileCalls).toEqual([expect.objectContaining({ name: NAMES, realmAttributeName: 'userRealmId' })]);
        expect(actor.permissionEvaluator.evaluateOneOfCalls).toEqual([]);
        expect(lookups).toEqual([]);
    });

    it('checks each row of a post verdict against the owner of its definition, looked up once', async () => {
        const actor = createAllowAllActor();

        repository.seed({ roleId });
        repository.seed({ roleId });

        const { data } = await read({}, actor);

        expect(data).toHaveLength(2);
        expect(lookups).toEqual([[roleId]]);
        expect(actor.permissionEvaluator.evaluateOneOfCalls.map((call) => call.data?.get(BuiltInPolicyType.CLIENT_MATCH)))
            .toEqual([clientId, clientId]);
    });

    it('names no client for a junction that binds no owned definition', async () => {
        const actor = createAllowAllActor();

        repository.seed({ roleId });

        await read({}, actor, false);

        expect(actor.permissionEvaluator.evaluateOneOfCalls).toHaveLength(1);
        expect(actor.permissionEvaluator.evaluateOneOfCalls[0]!.data?.has(BuiltInPolicyType.CLIENT_MATCH)).toBe(false);
    });
});
