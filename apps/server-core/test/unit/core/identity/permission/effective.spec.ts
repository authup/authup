/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PermissionPolicyBinding } from '@authup/access';
import type { Identity, Permission, Role } from '@authup/core-kit';
import { IdentityType, PermissionName } from '@authup/core-kit';
import { EntityNotFoundError } from '@authup/errors';
import { createAllowAllActor, createDenyAllActor } from '@authup/server-test-kit';
import type { ActorContext } from '@authup/server-kit';
import { describe, expect, it } from 'vitest';
import { EffectivePermissionService } from '../../../../../src/core/identity/permission/effective/index.ts';
import type { SourcedPermissionBinding } from '../../../../../src/core/identity/permission/types.ts';
import { FakeIdentityResolver } from '../../helpers/index.ts';

const ACTOR_ID = '245e3c5d-5747-4fbd-8554-c33d34780c58';
const SUBJECT_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';
const REALM_ID = 'c641912c-21e5-4cb4-84b6-169e2b2bb023';

function permission(id: string, name: string) : Permission {
    return { id, name } as Permission;
}

function role(id: string, name: string) : Role {
    return {
        id,
        name,
        displayName: null,
        realmId: REALM_ID,
        clientId: null,
    } as Role;
}

const P = permission('6f0c8a52-3b1e-4c2d-9a7f-1e2d3c4b5a60', 'p_read');
const Q = permission('7a1d9b63-4c2f-4d3e-8b80-2f3e4d5c6b71', 'a_read');
const R1 = role('8b2eac74-5d30-4e4f-9c91-30405e6d7c82', 'r1');
const R2 = role('9c3fbd85-6e41-4f50-8da2-41516f7e8d93', 'r2');

class FakeSourcedProvider {
    public calls = 0;

    constructor(private bindings: SourcedPermissionBinding[]) {}

    async getSourcedFor() : Promise<SourcedPermissionBinding[]> {
        this.calls += 1;

        return this.bindings;
    }
}

function userIdentity(id: string) : Identity {
    return {
        type: IdentityType.USER,
        data: { id, realmId: REALM_ID },
    } as Identity;
}

function actorFor(id: string, grants?: PermissionPolicyBinding[]) : ActorContext {
    return {
        ...createAllowAllActor(),
        identity: userIdentity(id),
        ...(grants ? { grants: async () => grants } : {}),
    };
}

function createService(bindings: SourcedPermissionBinding[], subject: Identity | null = userIdentity(SUBJECT_ID)) {
    const provider = new FakeSourcedProvider(bindings);
    const identityResolver = new FakeIdentityResolver();

    identityResolver.setIdentity(subject);

    return {
        provider,
        service: new EffectivePermissionService({
            identityResolver,
            identityPermissionProvider: provider,
        }),
    };
}

describe('core/identity/permission/effective', () => {
    it('should merge sources of one permission into one row', async () => {
        const { service } = createService([
            { permission: P, realmScope: 'own' },
            {
                permission: P, 
                realmScope: 'ownOrNull', 
                role: R1, 
            },
            {
                permission: P, 
                realmScope: 'any', 
                role: R2, 
            },
        ]);

        const rows = await service.getFor({ type: 'user', id: SUBJECT_ID }, actorFor(ACTOR_ID));

        expect(rows).toHaveLength(1);
        expect(rows[0].permission.id).toEqual(P.id);
        expect(rows[0].sources).toEqual([
            { type: 'direct' },
            {
                type: 'role',
                role: {
                    id: R1.id,
                    name: 'r1',
                    displayName: null,
                    realmId: REALM_ID,
                    clientId: null,
                },
            },
            {
                type: 'role',
                role: {
                    id: R2.id,
                    name: 'r2',
                    displayName: null,
                    realmId: REALM_ID,
                    clientId: null,
                },
            },
        ]);
        expect(rows[0].realmScope).toEqual('any');
    });

    it('should list one source per role when a role grants it twice', async () => {
        const { service } = createService([
            {
                permission: P, 
                realmScope: 'own', 
                role: R1, 
            },
            {
                permission: P, 
                realmScope: 'own', 
                role: R1, 
            },
        ]);

        const rows = await service.getFor({ type: 'user', id: SUBJECT_ID }, actorFor(ACTOR_ID));

        expect(rows[0].sources).toHaveLength(1);
    });

    it('should sort rows by permission name', async () => {
        const { service } = createService([
            { permission: P, realmScope: 'own' },
            { permission: Q, realmScope: 'own' },
        ]);

        const rows = await service.getFor({ type: 'user', id: SUBJECT_ID }, actorFor(ACTOR_ID));

        expect(rows.map((row) => row.permission.name)).toEqual(['a_read', 'p_read']);
    });

    it('should not gate the actor\'s own identity', async () => {
        const { service, provider } = createService([{ permission: P, realmScope: 'own' }]);

        const actor : ActorContext = {
            ...createDenyAllActor(),
            identity: userIdentity(ACTOR_ID),
            grants: async () => [{ permission: P, realmScope: 'own' }],
        };

        const rows = await service.getFor({ type: 'user', id: ACTOR_ID }, actor);

        expect(rows).toHaveLength(1);
        expect(provider.calls).toEqual(1);
    });

    it('should keep only the actor\'s own grants as its request resolved them', async () => {
        const { service } = createService([
            { permission: P, realmScope: 'own' },
            {
                permission: Q, 
                realmScope: 'own', 
                role: R1, 
            },
        ]);

        const none = await service.getFor({ type: 'user', id: ACTOR_ID }, actorFor(ACTOR_ID, []));

        expect(none).toEqual([]);

        const some = await service.getFor({ type: 'user', id: ACTOR_ID }, actorFor(ACTOR_ID, [{ permission: P, realmScope: 'own' }]));

        expect(some.map((row) => row.permission.name)).toEqual(['p_read']);
    });

    it('should show only the sources and reach the actor\'s own token carries', async () => {
        const { service } = createService([
            { permission: P, realmScope: 'own' },
            {
                permission: P, 
                realmScope: 'any', 
                role: R1, 
            },
        ]);

        const rows = await service.getFor({ type: 'user', id: ACTOR_ID }, actorFor(ACTOR_ID, [{ permission: P, realmScope: 'own' }]));

        expect(rows).toHaveLength(1);
        expect(rows[0].sources).toEqual([{ type: 'direct' }]);
        expect(rows[0].realmScope).toEqual('own');
    });

    it('should require PERMISSION_CHECK for another identity', async () => {
        const { service, provider } = createService([{ permission: P, realmScope: 'own' }]);

        const actor = createDenyAllActor(userIdentity(ACTOR_ID));

        await expect(service.getFor({ type: 'user', id: SUBJECT_ID }, actor)).rejects.toThrow();
        expect(actor.permissionEvaluator.preEvaluateCalls.map((call) => call.name)).toContain(PermissionName.PERMISSION_CHECK);
        expect(provider.calls).toEqual(0);
    });

    it('should refuse an unknown subject with not found', async () => {
        const { service } = createService([], null);

        await expect(service.getFor({ type: 'user', id: SUBJECT_ID }, actorFor(ACTOR_ID))).rejects.toBeInstanceOf(EntityNotFoundError);
    });
});
