/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { defineEntityQuery } from 'repoly';
import { eq, isQuery } from '@rapiq/core';
import { applyQuery } from '@rapiq/adapter-memory';
import {
    CLIENT_ADMIN_CONSOLE_NAME,
    CLIENT_RESERVED_NAMES,
    ClientSecretMode,
    EventName,
    IdentityType,
    PermissionName,
} from '@authup/core-kit';
import { isBCryptHash } from '@authup/kit';
import { hash } from '@authup/server-kit';
import type { Client, Realm } from '@authup/core-kit';
import { BuiltInPolicyType, PermissionError } from '@authup/access';
import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { ErrorCode, ValidationError } from '@authup/errors';
import { clientSchema } from '../../../../../src/core/entities/client/schema.ts';
import { ClientService } from '../../../../../src/core/entities/client/service.ts';
import { readDefaultFieldNames } from '../../../../../src/core/query/index.ts';
import {
    FakePermissionEvaluator,
    createAllowAllActor,
    createDenyAllActor,
    createNonMasterRealmActor,
} from '@authup/server-test-kit';
import type { FakeActorContext } from '@authup/server-test-kit';
import { FakeRealmRepository } from '../realm/fake-repository.ts';
import { FakePathRepository } from '../path/fake-repository.ts';
import { FakePermissionRepository } from '../permission/fake-repository.ts';
import { FakePolicyRepository } from '../policy/fake-repository.ts';
import { FakeClientRepository } from './fake-repository.ts';
import { FakeClientTokenExchangeCapabilityRepository } from '../client-token-exchange-capability/fake-repository.ts';
import { FakeEventService } from '../../helpers/fake-event-service.ts';
import { FakeSessionManager } from '../../helpers/fake-session-manager.ts';
import { createFakeRealmCipher } from '../../helpers/realm-cipher.ts';
import { isRealmCipherBlob } from '../../../../../src/core/key/index.ts';
import { createFakeClient, createFakePath } from '../../../../utils/domains/index.ts';

describe('core/entities/client/service', () => {
    let repository: FakeClientRepository;
    let realmRepository: FakeRealmRepository;
    let service: ClientService;
    let capabilityRepository: FakeClientTokenExchangeCapabilityRepository;

    // one realm enc key; encrypted fixtures must live in this realm
    const cipherRealmId = randomUUID();
    const cipher = createFakeRealmCipher(cipherRealmId);

    beforeEach(() => {
        repository = new FakeClientRepository();
        realmRepository = new FakeRealmRepository();
        capabilityRepository = new FakeClientTokenExchangeCapabilityRepository();
        service = new ClientService({
            tokenExchangeCapabilityRepository: capabilityRepository,
            repository,
            realmRepository,
            cipher,
        });
    });

    describe('CLIENT_UPDATE grant with a policy withholding the secret', () => {
        const createActor = () => {
            const actor = createAllowAllActor();

            actor.permissionEvaluator.setBehavior((call) => {
                const names = call.ctx.data?.get<string[]>(BuiltInPolicyType.ATTRIBUTE_NAMES);

                if (call.method === 'evaluate' && names?.includes('secret')) {
                    throw PermissionError.denied('secret');
                }
            });

            return actor;
        };

        const seed = (data: Partial<Client>) => repository.seed(createFakeClient({
            realmId: randomUUID(),
            secretHashed: false,
            secretEncrypted: false,
            ...data,
        }));

        it('should refuse an update that generates a secret', async () => {
            const { id } = seed({ authMethod: 'none', secret: null });

            await expect(service.update(id, { authMethod: 'secret' }, createActor())).rejects.toBeInstanceOf(PermissionError);
            expect((await repository.findOneBy({ id }))!.secret).toBeNull();
        });

        it('should refuse an update that clears the secret', async () => {
            const { id } = seed({ authMethod: 'secret', secret: 'stored' });

            await expect(service.update(id, { authMethod: 'none' }, createActor())).rejects.toBeInstanceOf(PermissionError);
            expect((await repository.findOneBy({ id }))!.secret).toEqual('stored');
        });

        it('should allow an update that leaves the secret alone', async () => {
            const { id } = seed({ authMethod: 'secret', secret: 'stored' });

            await expect(service.update(id, { displayName: 'New' }, createActor())).resolves.toMatchObject({ displayName: 'New' });
        });
    });

    const buildSelfActor = (clientId: string): FakeActorContext => {
        const realmId = randomUUID();

        return {
            permissionEvaluator: new FakePermissionEvaluator(),
            identity: {
                type: IdentityType.CLIENT,
                data: {
                    id: clientId,
                    realmId,
                    realm: {
                        id: realmId,
                        name: 'test',
                    } as Realm,
                } as Client,
            },
        };
    };

    describe('getMany', () => {
        it('should return entities when actor has permission', async () => {
            repository.seed([createFakeClient()]);

            const result = await service.getMany({}, createAllowAllActor());

            expect(result.data).toHaveLength(1);
        });

        it('should list rows without per-record evaluation on an allow verdict (secret gate lives on the schema)', async () => {
            repository.seed([
                createFakeClient({
                    name: 'safe',
                    secret: null,
                }),
                createFakeClient({
                    name: 'secret-plain',
                    secret: 'mysecret',
                    secretEncrypted: false,
                    secretHashed: false,
                }),
            ]);

            const actor = createAllowAllActor();

            actor.permissionEvaluator.setCompileResult({ verdict: 'allow' });
            actor.permissionEvaluator.deny('evaluateOneOf');

            const result = await service.getMany({}, actor);

            expect(result.data).toHaveLength(2);
            expect(result.meta.total).toBe(2);
            expect(actor.permissionEvaluator.evaluateOneOfCalls).toHaveLength(0);
        });

        it('should drop rows outside the realm reach on a post verdict', async () => {
            const realmA = randomUUID();

            repository.seed([
                createFakeClient({ name: 'own', realmId: realmA }),
                createFakeClient({ name: 'foreign', realmId: randomUUID() }),
            ]);

            const actor = createAllowAllActor();

            actor.permissionEvaluator.setBehavior((call) => {
                if (call.method !== 'evaluateOneOf') {
                    return;
                }

                const attributes = call.ctx.data?.get<Record<string, any>>(BuiltInPolicyType.ATTRIBUTES);

                if (!attributes || attributes.realmId !== realmA) {
                    throw new PermissionError({ message: 'denied' });
                }
            });

            const result = await service.getMany({}, actor);

            expect(result.data.map((row) => row.name)).toEqual(['own']);
            expect(result.meta.total).toBe(2);
        });

        it('does not evaluate the secret gate for the default projection (secret unselected)', async () => {
            const rows = repository.seed([
                createFakeClient({ name: 'safe', secret: null }),
                createFakeClient({
                    name: 'secret-plain',
                    secret: 'mysecret',
                    secretEncrypted: false,
                    secretHashed: false,
                }),
            ]);

            const actor = createAllowAllActor();

            actor.permissionEvaluator.setCompileResult({ verdict: 'allow' });

            const spy = vi.spyOn(repository, 'findMany');

            await service.getMany({}, actor);

            // secret is not part of the default projection, so the schema gate
            // never fires: the one compile is the row reach, both rows list
            const query = defineEntityQuery(spy.mock.calls[0]![0]);
            const applied = applyQuery(query, rows);

            expect(applied.data).toHaveLength(2);
            expect(actor.permissionEvaluator.compileCalls).toHaveLength(1);
            expect(actor.permissionEvaluator.evaluateOneOfCalls).toHaveLength(0);
        });

        it('narrows rows to the realm reach and keeps a covered secret when the projection selects secret', async () => {
            const realmA = randomUUID();
            const realmB = randomUUID();
            const rows = repository.seed([
                createFakeClient({
                    name: 'safe',
                    secret: null,
                    realmId: realmA,
                }),
                createFakeClient({
                    name: 'plain-covered',
                    secret: 'mysecret',
                    secretEncrypted: false,
                    secretHashed: false,
                    realmId: realmA,
                }),
                createFakeClient({
                    name: 'plain-foreign',
                    secret: 'mysecret',
                    secretEncrypted: false,
                    secretHashed: false,
                    realmId: realmB,
                }),
                createFakeClient({
                    name: 'hashed-foreign',
                    secret: '$2b$10$hash',
                    secretHashed: true,
                    secretEncrypted: false,
                    realmId: realmB,
                }),
            ]);

            const actor = createAllowAllActor();

            actor.permissionEvaluator.setCompileResult({
                verdict: 'conditional',
                condition: eq('realmId', realmA),
            });

            const spy = vi.spyOn(repository, 'findMany');

            await service.getMany({ fields: '+secret' }, actor);

            // the reach rides the decoded query as a row condition, so the
            // foreign rows are not listed at all; the schema's secret gate
            // keeps a covered value and a secret-less row keeps its null
            const query = defineEntityQuery(spy.mock.calls[0]![0]);
            const applied = applyQuery(query, rows);

            expect(applied.data.map((row) => row.name).sort())
                .toEqual(['plain-covered', 'safe']);

            const byName = new Map(applied.data.map((row) => [row.name, row]));

            expect(byName.get('safe')).toHaveProperty('secret', null);
            expect(byName.get('plain-covered')).toHaveProperty('secret', 'mysecret');
            expect(actor.permissionEvaluator.evaluateOneOfCalls).toHaveLength(0);
        });

        it('should evaluate the whole row of a projected read without loading the secret', async () => {
            const [client] = repository.seed([
                createFakeClient({
                    name: 'projected',
                    secret: 'mysecret',
                    secretEncrypted: false,
                    secretHashed: false,
                    realmId: randomUUID(),
                }),
            ]);

            const actor = createAllowAllActor();
            const evaluated: Record<string, any>[] = [];

            actor.permissionEvaluator.setBehavior(({ method, ctx }) => {
                if (method === 'evaluateOneOf') {
                    evaluated.push({ ...ctx.data!.get<Record<string, any>>(BuiltInPolicyType.ATTRIBUTES) });
                }
            });

            const spy = vi.spyOn(repository, 'findMany');

            const result = await service.getMany({ fields: 'id' }, actor);

            const loaded = defineEntityQuery(spy.mock.calls[0]![0]).fields.value.map((field) => field.name);

            expect([...loaded].sort()).toEqual([...readDefaultFieldNames(clientSchema)!].sort());
            expect(loaded).not.toContain('secret');

            const data = actor.permissionEvaluator.evaluateOneOfCalls[0]!.data!;

            expect(evaluated).toHaveLength(1);
            expect(evaluated[0]).toHaveProperty('name', 'projected');

            // the fake repository answers a row with every seeded property;
            // of the columns a read loads, only the requested ones are named
            const defaults = readDefaultFieldNames(clientSchema)!;
            const names = data.get<string[]>(BuiltInPolicyType.ATTRIBUTE_NAMES);

            expect(names.filter((name) => defaults.includes(name)).sort())
                .toEqual(['id', 'realmId']);

            expect(result.data).toHaveLength(1);
            expect(result.data[0]).not.toHaveProperty('name');
            expect(result.data[0]).toHaveProperty('id', client.id);
            expect(result.data[0]).toHaveProperty('realmId', client.realmId);
        });

        it('should decrypt encrypted secrets that survived the projection gate', async () => {
            repository.seed([
                createFakeClient({
                    name: 'encrypted-client',
                    secret: await cipher.encrypt('plain-secret', cipherRealmId),
                    secretEncrypted: true,
                    secretHashed: false,
                    realmId: cipherRealmId,
                }),
            ]);

            const result = await service.getMany({ fields: '+secret' }, createAllowAllActor());

            expect(result.data).toHaveLength(1);
            expect(result.data[0].secret).toEqual('plain-secret');
        });

        it('should decrypt encrypted secrets requested on their own', async () => {
            repository.seed([
                createFakeClient({
                    name: 'encrypted-client',
                    secret: await cipher.encrypt('plain-secret', cipherRealmId),
                    secretEncrypted: true,
                    secretHashed: false,
                    realmId: cipherRealmId,
                }),
            ]);

            const result = await service.getMany({ fields: 'secret' }, createAllowAllActor());

            expect(result.data).toHaveLength(1);
            expect(result.data[0].secret).toEqual('plain-secret');
            expect(result.data[0]).not.toHaveProperty('secretEncrypted');
        });

        it('should not filter entities with hashed secrets', async () => {
            repository.seed([
                createFakeClient({
                    name: 'hashed-client',
                    secret: '$2b$10$hash',
                    secretHashed: true,
                    secretEncrypted: false,
                }),
            ]);

            const result = await service.getMany({}, createAllowAllActor());

            expect(result.data).toHaveLength(1);
        });

        it('should throw when actor lacks permission', async () => {
            await expect(service.getMany({}, createDenyAllActor())).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });
    });

    describe('getOne', () => {
        it('should evaluate the whole row of a projected read and answer the projection', async () => {
            const entity = repository.seed(createFakeClient({ name: 'projected-record', realmId: randomUUID() }));
            const actor = createAllowAllActor();
            const evaluated: Record<string, any>[] = [];

            actor.permissionEvaluator.setBehavior(({ method, ctx }) => {
                if (method === 'evaluateOneOf') {
                    evaluated.push({ ...ctx.data!.get<Record<string, any>>(BuiltInPolicyType.ATTRIBUTES) });
                }
            });

            const spy = vi.spyOn(repository, 'findOne');

            const result = await service.getOne(entity.id, actor, { fields: 'displayName' });

            const loaded = spy.mock.calls[0]![1]!.fields.value.map((field) => field.name);

            expect([...loaded].sort()).toEqual([...readDefaultFieldNames(clientSchema)!].sort());
            expect(loaded).not.toContain('secret');

            const data = actor.permissionEvaluator.evaluateOneOfCalls[0]!.data!;
            const defaults = readDefaultFieldNames(clientSchema)!;

            expect(evaluated).toHaveLength(1);
            expect(evaluated[0]).toHaveProperty('name', 'projected-record');
            expect(data.get<string[]>(BuiltInPolicyType.ATTRIBUTE_NAMES).filter((item) => defaults.includes(item)).sort())
                .toEqual(['displayName', 'id', 'realmId']);
            expect(Object.keys(result).filter((item) => defaults.includes(item)).sort())
                .toEqual(['displayName', 'id', 'realmId']);
        });

        it('should return entity by id', async () => {
            const entity = repository.seed(createFakeClient({ name: 'test-client' }));
            const result = await service.getOne(entity.id, createAllowAllActor());

            expect(result.name).toBe('test-client');
        });

        it('should return entity by name', async () => {
            repository.seed([createFakeClient({ name: 'my-client' })]);

            const result = await service.getOne('my-client', createAllowAllActor());

            expect(result.name).toBe('my-client');
        });

        it('should return entity by name with realmId', async () => {
            const realmId = randomUUID();

            realmRepository.seed([{
                id: realmId,
                name: 'client-realm',
                builtIn: false,
            }]);
            repository.seed([createFakeClient({
                name: 'scoped-client',
                realmId,
            })]);

            const result = await service.getOne('scoped-client', createAllowAllActor(), undefined, { realmKey: realmId });

            expect(result.name).toBe('scoped-client');
        });

        it('should throw NotFoundError when realm does not exist for name lookup', async () => {
            repository.seed([createFakeClient({ name: 'some-client' })]);

            await expect(
                service.getOne('some-client', createAllowAllActor(), undefined, { realmKey: randomUUID() }),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(service.getOne('non-existent-id', createAllowAllActor())).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should perform per-record check for plaintext secret entities', async () => {
            const entity = repository.seed(createFakeClient({
                name: 'secret-client',
                secret: 'plain',
                secretEncrypted: false,
                secretHashed: false,
            }));

            const actor = createAllowAllActor();

            await service.getOne(entity.id, actor);

            expect(actor.permissionEvaluator.evaluateOneOfCalls.length).toBeGreaterThan(0);
        });

        it('should perform per-record check for a legacy secretEncrypted row (the flag never encrypted anything)', async () => {
            const entity = repository.seed(createFakeClient({
                name: 'legacy-encrypted',
                secret: 'plain',
                secretEncrypted: true,
                secretHashed: false,
            }));

            const actor = createAllowAllActor();

            await service.getOne(entity.id, actor);

            expect(actor.permissionEvaluator.evaluateOneOfCalls.length).toBeGreaterThan(0);
        });

        it('should decrypt an encrypted secret for a reader who passed the gate', async () => {
            const entity = repository.seed(createFakeClient({
                secret: await cipher.encrypt('plain-secret', cipherRealmId),
                secretEncrypted: true,
                secretHashed: false,
                realmId: cipherRealmId,
            }));

            const actor = createAllowAllActor();
            const result = await service.getOne(entity.id, actor);

            expect(actor.permissionEvaluator.evaluateOneOfCalls.length).toBeGreaterThan(0);
            expect(result.secret).toEqual('plain-secret');
        });

        it('should decrypt an encrypted secret requested on its own', async () => {
            const entity = repository.seed(createFakeClient({
                secret: await cipher.encrypt('plain-secret', cipherRealmId),
                secretEncrypted: true,
                secretHashed: false,
                realmId: cipherRealmId,
            }));

            const result = await service.getOne(entity.id, createAllowAllActor(), { fields: 'secret' });

            expect(result.secret).toEqual('plain-secret');
            expect(result).not.toHaveProperty('secretEncrypted');
        });

        it('should answer the row without the secret when its blob cannot be decrypted', async () => {
            const entity = repository.seed(createFakeClient({
                secret: `v1.${randomUUID()}.not-a-blob`,
                secretEncrypted: true,
                secretHashed: false,
                realmId: cipherRealmId,
            }));

            const result = await service.getOne(entity.id, createAllowAllActor());

            expect(result.id).toEqual(entity.id);
            expect(result).not.toHaveProperty('secret');
        });

        it('should forward the decoded query and realmId to repository.findOne', async () => {
            const entity = repository.seed(createFakeClient({ name: 'queried-client' }));
            const findOneSpy = vi.spyOn(repository, 'findOne');

            await service.getOne(entity.id, createAllowAllActor(), { fields: '+secret' });

            expect(findOneSpy).toHaveBeenCalledTimes(1);

            const [id, query, realm] = findOneSpy.mock.calls[0];

            expect(id).toBe(entity.id);
            expect(realm).toBeUndefined();
            expect(isQuery(query)).toBe(true);
            expect(query!.fields.value.map((field) => field.name)).toContain('secret');
        });

        it('should bypass the permission gate when actor is the client itself', async () => {
            const entity = repository.seed(createFakeClient({ name: 'self-client' }));
            const actor: FakeActorContext = {
                permissionEvaluator: new FakePermissionEvaluator(),
                identity: {
                    type: IdentityType.CLIENT,
                    data: { id: entity.id, name: 'self-client' } as any,
                },
            };

            actor.permissionEvaluator.denyAll();

            const result = await service.getOne(entity.id, actor);

            expect(result.id).toBe(entity.id);
            expect(actor.permissionEvaluator.preEvaluateOneOfCalls).toHaveLength(0);
            expect(actor.permissionEvaluator.preEvaluateCalls).toHaveLength(0);
            expect(actor.permissionEvaluator.evaluateOneOfCalls).toHaveLength(0);
        });

        it('should bypass permission when self-by-name resolves to actor\'s own record', async () => {
            const entity = repository.seed(createFakeClient({ name: 'self-client' }));
            const actor: FakeActorContext = {
                permissionEvaluator: new FakePermissionEvaluator(),
                identity: {
                    type: IdentityType.CLIENT,
                    data: { id: entity.id, name: 'self-client' } as any,
                },
            };

            actor.permissionEvaluator.denyAll();

            const result = await service.getOne('self-client', actor);

            expect(result.id).toBe(entity.id);
            expect(actor.permissionEvaluator.preEvaluateOneOfCalls).toHaveLength(0);
        });

        it('should require permission when self-by-name resolves to a different entity', async () => {
            const otherEntity = repository.seed(createFakeClient({ name: 'shared-name' }));
            const actor: FakeActorContext = {
                permissionEvaluator: new FakePermissionEvaluator(),
                identity: {
                    type: IdentityType.CLIENT,
                    data: { id: randomUUID(), name: 'shared-name' } as any,
                },
            };

            actor.permissionEvaluator.deny('preEvaluateOneOf');

            await expect(service.getOne('shared-name', actor)).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
            expect(otherEntity.name).toBe('shared-name');
        });

        it('should require permission when client actor looks at a different client', async () => {
            const target = repository.seed(createFakeClient({ name: 'other-client' }));
            const actor: FakeActorContext = {
                permissionEvaluator: new FakePermissionEvaluator(),
                identity: {
                    type: IdentityType.CLIENT,
                    data: { id: randomUUID(), name: 'self-client' } as any,
                },
            };

            actor.permissionEvaluator.deny('preEvaluateOneOf');

            await expect(service.getOne(target.id, actor)).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should keep the secret field decodable for a permissionless self client (self leg)', async () => {
            const entity = repository.seed(createFakeClient({
                name: 'self-secret-projection',
                secret: 'plain',
                secretEncrypted: false,
                secretHashed: false,
            }));
            const actor: FakeActorContext = {
                permissionEvaluator: new FakePermissionEvaluator(),
                identity: {
                    type: IdentityType.CLIENT,
                    data: { id: entity.id, name: 'self-secret-projection' } as any,
                },
            };

            actor.permissionEvaluator.denyAll();
            actor.permissionEvaluator.setCompileResult({ verdict: 'deny' });

            const findOneSpy = vi.spyOn(repository, 'findOne');

            await service.getOne(entity.id, actor, { fields: '+secret' });

            // the schema gate answers with a self-scoped CONDITION, never a
            // bare reject — the field survives the decode, and getOne's own
            // isMe bypass stays the authoritative single-read path
            const [, query] = findOneSpy.mock.calls[0]!;
            const secretField = query!.fields.value.find((field) => field.name === 'secret');

            expect(secretField).toBeDefined();
            expect(secretField!.condition).toBeDefined();
        });

        it('should skip post-load secret evaluation on self-access', async () => {
            const entity = repository.seed(createFakeClient({
                name: 'self-secret',
                secret: 'plain',
                secretEncrypted: false,
                secretHashed: false,
            }));
            const actor: FakeActorContext = {
                permissionEvaluator: new FakePermissionEvaluator(),
                identity: {
                    type: IdentityType.CLIENT,
                    data: { id: entity.id, name: 'self-secret' } as any,
                },
            };

            actor.permissionEvaluator.denyAll();

            const result = await service.getOne(entity.id, actor);

            expect(result.id).toBe(entity.id);
            expect(actor.permissionEvaluator.evaluateOneOfCalls).toHaveLength(0);
        });
    });

    describe('create', () => {
        it('should create a client with valid data', async () => {
            const result = await service.create(
                { name: 'new-client' },
                createAllowAllActor(),
            );

            expect(result.id).toBeDefined();
            expect(result.name).toBe('new-client');
        });

        it('should generate secret for confidential client', async () => {
            const result = await service.create(
                {
                    name: 'confidential-client',
                    authMethod: 'secret',
                    tokenBindingMethod: 'none',
                },
                createAllowAllActor(),
            );

            expect(result.secret).toBeDefined();
            expect(result.secret).not.toBeNull();
        });

        it('should set secret to null for non-confidential client', async () => {
            const result = await service.create(
                {
                    name: 'public-client',
                    authMethod: 'none',
                    tokenBindingMethod: 'none',
                },
                createAllowAllActor(),
            );

            expect(result.secret).toBeNull();
        });

        it('should call preCheck with CLIENT_CREATE', async () => {
            const actor = createAllowAllActor();

            await service.create({ name: 'test-client' }, actor);
            expect(actor.permissionEvaluator.preEvaluateCalls).toContainEqual({ name: PermissionName.CLIENT_CREATE });
        });

        it('should throw when actor lacks permission', async () => {
            await expect(
                service.create({ name: 'test-client' }, createDenyAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should set realmId from actor for non-master realm', async () => {
            const realmId = randomUUID();
            const actor = createNonMasterRealmActor(realmId);

            const result = await service.create({ name: 'realm-client' }, actor);

            expect(result.realmId).toBe(realmId);
        });
    });

    describe('create (secret storage)', () => {
        it('should hash the secret in hashed mode without sniffing the input', async () => {
            const lookalike = '$2b$10$abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456';

            const entity = await service.create(
                createFakeClient({ secret: lookalike, secretHashed: true }),
                createAllowAllActor(),
            );

            const stored = await repository.findOneWithSecret({ id: entity.id });

            expect(stored!.secret).not.toEqual(lookalike);
            expect(isBCryptHash(stored!.secret!)).toBe(true);
        });

        it('should encrypt the secret when created in encrypted mode', async () => {
            const entity = await service.create(
                createFakeClient({
                    secret: 'start1234',
                    secretEncrypted: true,
                    realmId: cipherRealmId,
                }),
                createAllowAllActor(),
            );

            const stored = await repository.findOneWithSecret({ id: entity.id });

            expect(stored!.secretEncrypted).toBe(true);
            expect(isRealmCipherBlob(stored!.secret!)).toBe(true);
            expect(await cipher.decrypt(stored!.secret!, cipherRealmId)).toEqual('start1234');
        });

        it('should refuse hashed and encrypted at once', async () => {
            await expect(
                service.create(createFakeClient({ secretHashed: true, secretEncrypted: true }), createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });
    });

    describe('update', () => {
        it('should update an existing client', async () => {
            const entity = repository.seed(createFakeClient({ name: 'old-name' }));

            const result = await service.update(entity.id, { name: 'new-name' }, createAllowAllActor());

            expect(result.name).toBe('new-name');
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(
                service.update('non-existent-id', { name: 'x' }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should open one repository transaction for the write and none on create (#3526)', async () => {
            const entity = await service.create(createFakeClient({ realmId: randomUUID() }), createAllowAllActor());

            expect(repository.transactionCalls).toBe(0);

            await service.update(entity.id, { displayName: 'New Display' }, createAllowAllActor());
            expect(repository.transactionCalls).toBe(1);
        });

        it('should generate secret when confidential client has no secret', async () => {
            const entity = repository.seed(createFakeClient({
                name: 'client',
                authMethod: 'secret',
                tokenBindingMethod: 'none',
                secret: null,
            }));

            const result = await service.update(entity.id, { description: 'updated' }, createAllowAllActor());

            expect(result.secret).toBeDefined();
            expect(result.secret).not.toBeNull();
        });

        it('should clear secret when client is set to non-confidential', async () => {
            const entity = repository.seed(createFakeClient({
                name: 'client',
                authMethod: 'secret',
                tokenBindingMethod: 'none',
                secret: 'old-secret',
            }));

            const result = await service.update(entity.id, { authMethod: 'none', tokenBindingMethod: 'none' }, createAllowAllActor());

            expect(result.secret).toBeNull();
        });
    });

    describe('update (secret storage)', () => {
        it('should store a secret on a plain client verbatim', async () => {
            const entity = repository.seed(createFakeClient({
                secret: 'old-plain',
                secretHashed: false,
                secretEncrypted: false,
            }));

            await service.update(entity.id, { secret: 'new-plain' }, createAllowAllActor());

            const stored = await repository.findOneWithSecret({ id: entity.id });

            expect(stored!.secret).toEqual('new-plain');
            expect(stored!.secretHashed).toBe(false);
        });

        it('should refuse a secret on a hashed client (rotate it through the endpoint instead)', async () => {
            const entity = repository.seed(createFakeClient({
                secret: await hash('old'),
                secretHashed: true,
            }));

            await expect(
                service.update(entity.id, { secret: 'new-plain' }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });

            const stored = await repository.findOneWithSecret({ id: entity.id });

            expect(stored!.secretHashed).toBe(true);
            expect(isBCryptHash(stored!.secret!)).toBe(true);
        });

        it('should refuse a null secret on a hashed client (it would replace the credential with a generated one)', async () => {
            const stored = await hash('old');
            const entity = repository.seed(createFakeClient({
                secret: stored,
                secretHashed: true,
            }));

            await expect(
                service.update(entity.id, { secret: null }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });

            const current = await repository.findOneWithSecret({ id: entity.id });

            expect(current!.secret).toEqual(stored);
        });

        describe('a secret rotated between the read and the write', () => {
            const rotateConcurrently = (id: string, secret: string) => {
                let done = false;

                repository.beforeTransaction = async () => {
                    if (done) {
                        return;
                    }

                    done = true;

                    const row = await repository.findOneBy({ id });

                    await repository.save({
                        ...row!,
                        secret,
                        secretHashed: true,
                        secretEncrypted: false,
                    });
                };
            };

            it('should refuse a supplied secret once the fresh row is hashed', async () => {
                const entity = repository.seed(createFakeClient({
                    secret: 'old-plain',
                    secretHashed: false,
                    secretEncrypted: false,
                }));

                const rotated = await hash('rotated');

                rotateConcurrently(entity.id, rotated);

                await expect(
                    service.update(entity.id, { secret: 'new-plain' }, createAllowAllActor()),
                ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });

                const stored = await repository.findOneWithSecret({ id: entity.id });

                expect(stored!.secret).toEqual(rotated);
                expect(stored!.secretHashed).toBe(true);
            });

            it('should not write a secret generated for the first read over the rotated one', async () => {
                const entity = repository.seed(createFakeClient({
                    secret: null,
                    secretHashed: false,
                    secretEncrypted: false,
                }));

                const rotated = await hash('rotated');

                rotateConcurrently(entity.id, rotated);

                const result = await service.update(entity.id, { displayName: 'Renamed' }, createAllowAllActor());

                expect(result.displayName).toEqual('Renamed');
                expect(repository.transactionCalls).toBe(2);

                const stored = await repository.findOneWithSecret({ id: entity.id });

                expect(stored!.secret).toEqual(rotated);
                expect(stored!.secretHashed).toBe(true);
            });

            it('should keep the rotated secret on a self-edit', async () => {
                const entity = repository.seed(createFakeClient({
                    secret: null,
                    secretHashed: false,
                    secretEncrypted: false,
                }));

                const actor = buildSelfActor(entity.id);

                actor.permissionEvaluator.setBehavior((call) => {
                    if (call.method === 'preEvaluate' && call.ctx.name === PermissionName.CLIENT_UPDATE) {
                        throw PermissionError.denied('test');
                    }
                });

                const rotated = await hash('rotated');

                rotateConcurrently(entity.id, rotated);

                await service.update(entity.id, { displayName: 'Renamed' }, actor);

                const stored = await repository.findOneWithSecret({ id: entity.id });

                expect(stored!.secret).toEqual(rotated);
                expect(stored!.displayName).toEqual('Renamed');
            });
        });

        it('should ignore a storage mode flag sent on update', async () => {
            const entity = repository.seed(createFakeClient({
                secret: 'keep',
                secretHashed: false,
                secretEncrypted: false,
            }));

            await service.update(entity.id, { secretHashed: true }, createAllowAllActor());

            const stored = await repository.findOneWithSecret({ id: entity.id });

            expect(stored!.secret).toEqual('keep');
            expect(stored!.secretHashed).toBe(false);
        });
    });

    // validateRelations proves only that the referenced row exists, so the
    // realm of the folder is checked here.
    describe('path (folder)', () => {
        let pathRepository: FakePathRepository;

        beforeEach(() => {
            pathRepository = new FakePathRepository();
            service = new ClientService({
                tokenExchangeCapabilityRepository: capabilityRepository,
                repository,
                realmRepository,
                cipher,
                pathRepository,
            });
        });

        it('should file the row under a folder of its own realm', async () => {
            const realm = realmRepository.getMasterRealm();
            const folder = pathRepository.seed(createFakePath({
                realmId: realm.id,
                path: 'services',
            }));

            const result = await service.create({
                ...createFakeClient(),
                realmId: realm.id,
                pathId: folder.id,
            }, createAllowAllActor());

            expect(result.pathId).toBe(folder.id);
        });

        it.each([
            ['a global folder', () => null],
            ['a folder whose realm id is spelled in another case', (realmId: string) => realmId.toUpperCase()],
        ])('should file the row under %s', async (_name, folderRealm) => {
            const realm = realmRepository.getMasterRealm();
            const folder = pathRepository.seed(createFakePath({
                realmId: folderRealm(realm.id),
                path: 'services',
            }));

            const created = await service.create({
                ...createFakeClient(),
                realmId: realm.id,
                pathId: folder.id,
            }, createAllowAllActor());

            expect(created.pathId).toBe(folder.id);

            const entity = repository.seed(createFakeClient({ realmId: realm.id }));
            const updated = await service.update(entity.id, { pathId: folder.id }, createAllowAllActor());

            expect(updated.pathId).toBe(folder.id);
        });

        it('should answer the permission gate before the folder', async () => {
            const realm = realmRepository.getMasterRealm();
            const folder = pathRepository.seed(createFakePath({
                realmId: randomUUID(),
                path: 'services',
            }));
            const entity = repository.seed(createFakeClient({ realmId: realm.id }));
            const actor = createAllowAllActor();

            actor.permissionEvaluator.deny('evaluate');

            await expect(service.create({
                ...createFakeClient(),
                realmId: realm.id,
                pathId: folder.id,
            }, actor)).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
            await expect(service.update(entity.id, { pathId: folder.id }, actor))
                .rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should refuse a folder of another realm', async () => {
            const realm = realmRepository.getMasterRealm();
            const folder = pathRepository.seed(createFakePath({
                realmId: randomUUID(),
                path: 'services',
            }));

            await expect(
                service.create({
                    ...createFakeClient(),
                    realmId: realm.id,
                    pathId: folder.id,
                }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });

        it('should refile on update', async () => {
            const realm = realmRepository.getMasterRealm();
            const folder = pathRepository.seed(createFakePath({
                realmId: realm.id,
                path: 'services/berlin',
            }));
            const entity = repository.seed(createFakeClient({ realmId: realm.id }));

            const result = await service.update(
                entity.id,
                { pathId: folder.id },
                createAllowAllActor(),
            );

            expect(result.pathId).toBe(folder.id);
        });

        it('should refuse a folder of another realm on update', async () => {
            const realm = realmRepository.getMasterRealm();
            const folder = pathRepository.seed(createFakePath({
                realmId: randomUUID(),
                path: 'services',
            }));
            const entity = repository.seed(createFakeClient({ realmId: realm.id }));

            await expect(
                service.update(entity.id, { pathId: folder.id }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });

            expect((await repository.findOneById(entity.id))!.pathId).toBeUndefined();
        });

        describe('restricted CLIENT_UPDATE grant (#3654)', () => {
            let reachable: string;
            let unreachable: string;
            let actor: FakeActorContext;

            beforeEach(() => {
                const realm = realmRepository.getMasterRealm();

                reachable = pathRepository.seed(createFakePath({ realmId: realm.id, path: 'analyses' })).id;
                unreachable = pathRepository.seed(createFakePath({ realmId: realm.id, path: 'other' })).id;

                actor = createAllowAllActor();
                actor.permissionEvaluator.setBehavior((call) => {
                    if (call.method !== 'evaluate' || call.ctx.name !== PermissionName.CLIENT_UPDATE) {
                        return;
                    }

                    const attributes = call.ctx.data!.get<Record<string, any>>(BuiltInPolicyType.ATTRIBUTES);

                    if (attributes.pathId !== reachable) {
                        throw PermissionError.denied('test');
                    }
                });
            });

            it('should refuse moving an unreachable row into reach', async () => {
                const entity = repository.seed(createFakeClient({
                    realmId: realmRepository.getMasterRealm().id,
                    pathId: unreachable,
                }));

                await expect(service.update(entity.id, { pathId: reachable }, actor)).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
            });

            it('should allow updating a row that stays in reach', async () => {
                const entity = repository.seed(createFakeClient({
                    realmId: realmRepository.getMasterRealm().id,
                    pathId: reachable,
                }));

                const result = await service.update(entity.id, { displayName: 'Renamed' }, actor);

                expect(result.displayName).toBe('Renamed');
            });

            it('should refuse moving a reachable row out of reach', async () => {
                const entity = repository.seed(createFakeClient({
                    realmId: realmRepository.getMasterRealm().id,
                    pathId: reachable,
                }));

                await expect(service.update(entity.id, { pathId: unreachable }, actor)).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
            });

            // The verdict above is taken on a row read before the write
            // transaction. A change committed in between must be authorized
            // again against the row the write lands on.
            describe('a change committed between the read and the write', () => {
                const seedReachable = () => repository.seed(createFakeClient({
                    realmId: realmRepository.getMasterRealm().id,
                    pathId: reachable,
                }));

                const commitConcurrently = (id: string, data: Partial<Client>) => {
                    repository.beforeTransaction = async () => {
                        const row = await repository.findOneBy({ id });

                        await repository.save({ ...row!, ...data });
                    };
                };

                const countUpdateEvaluations = () => actor.permissionEvaluator.evaluateCalls
                    .filter((call) => call.name === PermissionName.CLIENT_UPDATE).length;

                it('should evaluate once and open one transaction when nothing changed', async () => {
                    const entity = seedReachable();

                    await service.update(entity.id, { displayName: 'Renamed' }, actor);

                    expect(repository.transactionCalls).toBe(1);
                    expect(countUpdateEvaluations()).toBe(2);
                });

                it('should refuse the write when the fresh row is out of reach', async () => {
                    const entity = seedReachable();

                    commitConcurrently(entity.id, { pathId: unreachable });

                    await expect(service.update(entity.id, { displayName: 'Renamed' }, actor))
                        .rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });

                    const stored = await repository.findOneById(entity.id);

                    expect(stored!.pathId).toBe(unreachable);
                    expect(stored!.displayName).not.toBe('Renamed');
                });

                it('should re-authorize and keep a concurrent change that stays in reach', async () => {
                    const entity = seedReachable();

                    commitConcurrently(entity.id, { description: 'concurrent' });

                    const result = await service.update(entity.id, { displayName: 'Renamed' }, actor);

                    expect(result.description).toBe('concurrent');
                    expect(result.displayName).toBe('Renamed');
                    expect(repository.transactionCalls).toBe(2);
                    expect(countUpdateEvaluations()).toBe(4);
                });

                it('should still drop a field echoed from the first read on the retry', async () => {
                    const entity = repository.seed(createFakeClient({
                        realmId: realmRepository.getMasterRealm().id,
                        pathId: reachable,
                        active: true,
                    }));

                    commitConcurrently(entity.id, { active: false });

                    const result = await service.update(entity.id, { displayName: 'Renamed', active: true }, actor);

                    expect(repository.transactionCalls).toBe(2);
                    expect(result.active).toBe(false);
                    expect(result.displayName).toBe('Renamed');
                });

                it('should answer a conflict when the row never stabilizes', async () => {
                    const entity = seedReachable();

                    let counter = 0;

                    repository.beforeTransaction = async () => {
                        const row = await repository.findOneBy({ id: entity.id });

                        counter += 1;
                        await repository.save({ ...row!, description: `concurrent-${counter}` });
                    };

                    await expect(service.update(entity.id, { displayName: 'Renamed' }, actor))
                        .rejects.toMatchObject({ code: ErrorCode.ENTITY_CONFLICT });
                    expect(repository.transactionCalls).toBe(3);
                    expect((await repository.findOneById(entity.id))!.displayName).not.toBe('Renamed');
                });
            });
        });
    });

    describe('save (upsert)', () => {
        it('should create when entity not found', async () => {
            const {
                entity,
                created,
            } = await service.save(
                undefined,
                { name: 'upserted-client' },
                createAllowAllActor(),
            );

            expect(created).toBe(true);
            expect(entity.name).toBe('upserted-client');
        });

        it('should update when entity found', async () => {
            const entity = repository.seed(createFakeClient({ name: 'old' }));

            const { created } = await service.save(entity.id, { name: 'updated' }, createAllowAllActor());

            expect(created).toBe(false);
        });

        it('should refuse a realm key that does not resolve', async () => {
            const master = realmRepository.getMasterRealm();
            const entity = repository.seed(createFakeClient({ name: 'realm-scoped-client', realmId: master.id }));

            await expect(
                service.save(
                    'realm-scoped-client',
                    { displayName: 'changed', realmId: randomUUID() },
                    createAllowAllActor(),
                    { updateOnly: true },
                ),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });

            expect((await repository.findOneById(entity.id))!.displayName).not.toBe('changed');
        });

        it('should throw NotFoundError with updateOnly when entity missing', async () => {
            await expect(
                service.save('non-existent-id', { name: 'test' }, createAllowAllActor(), { updateOnly: true }),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });
    });

    describe('self-edit fallback', () => {
        it('should allow self-edit without CLIENT_UPDATE when actor is the client itself', async () => {
            const entity = repository.seed(createFakeClient({ name: 'self-client' }));

            const actor = buildSelfActor(entity.id);

            actor.permissionEvaluator.setBehavior((call) => {
                if (call.method === 'preEvaluate' && call.ctx.name === PermissionName.CLIENT_UPDATE) {
                    throw PermissionError.denied('test');
                }
            });

            const result = await service.update(entity.id, { displayName: 'Self Updated' }, actor);

            expect(result.displayName).toBe('Self Updated');

            expect(actor.permissionEvaluator.preEvaluateCalls).toContainEqual({ name: PermissionName.CLIENT_SELF_MANAGE });
            expect(actor.permissionEvaluator.evaluateCalls).toContainEqual(
                expect.objectContaining({ name: PermissionName.CLIENT_SELF_MANAGE }),
            );
        });

        it('should evaluate CLIENT_SELF_MANAGE against the validated input data, not the merged entity', async () => {
            const entity = repository.seed(createFakeClient({
                name: 'self-client',
                description: 'old',
            }));

            const actor = buildSelfActor(entity.id);

            actor.permissionEvaluator.setBehavior((call) => {
                if (call.method === 'preEvaluate' && call.ctx.name === PermissionName.CLIENT_UPDATE) {
                    throw PermissionError.denied('test');
                }
            });

            await service.update(entity.id, { description: 'updated-desc' }, actor);

            const selfManageCall = actor.permissionEvaluator.evaluateCalls.find(
                (c) => c.name === PermissionName.CLIENT_SELF_MANAGE,
            );

            expect(selfManageCall).toBeDefined();

            const attrs = selfManageCall!.data!.get<Record<string, any>>(BuiltInPolicyType.ATTRIBUTES);

            expect(attrs).toHaveProperty('description', 'updated-desc');
            expect(attrs).not.toHaveProperty('id');
            expect(attrs).not.toHaveProperty('builtIn');
        });

        it('should evaluate CLIENT_SELF_MANAGE against the stored row realm', async () => {
            const realmId = randomUUID();
            const entity = repository.seed(createFakeClient({ name: 'self-realm-client', realmId }));

            const actor = buildSelfActor(entity.id);

            actor.permissionEvaluator.setBehavior((call) => {
                if (call.method === 'preEvaluate' && call.ctx.name === PermissionName.CLIENT_UPDATE) {
                    throw PermissionError.denied('test');
                }
            });

            await service.update(entity.id, { description: 'updated-desc' }, actor);

            const selfManageCall = actor.permissionEvaluator.evaluateCalls.find(
                (c) => c.name === PermissionName.CLIENT_SELF_MANAGE,
            );

            expect(selfManageCall!.data!.get(BuiltInPolicyType.REALM_MATCH)).toEqual(realmId);
        });

        it('should throw when actor lacks CLIENT_UPDATE and is not the client itself', async () => {
            const entity = repository.seed(createFakeClient({ name: 'other-client' }));

            const actor = buildSelfActor(randomUUID());

            actor.permissionEvaluator.setBehavior((call) => {
                if (call.method === 'preEvaluate' && call.ctx.name === PermissionName.CLIENT_UPDATE) {
                    throw PermissionError.denied('test');
                }
            });

            await expect(
                service.update(entity.id, { displayName: 'forbidden' }, actor),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should throw when actor lacks both CLIENT_UPDATE and CLIENT_SELF_MANAGE', async () => {
            const entity = repository.seed(createFakeClient({ name: 'self-client' }));

            const actor = buildSelfActor(entity.id);

            actor.permissionEvaluator.denyAll();

            await expect(
                service.update(entity.id, { displayName: 'forbidden' }, actor),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should NOT default realmId from actor on self-edit', async () => {
            const realmId = randomUUID();
            const entity = repository.seed(createFakeClient({
                name: 'self-client',
                realmId,
            }));

            const actor = buildSelfActor(entity.id);

            actor.permissionEvaluator.setBehavior((call) => {
                if (call.method === 'preEvaluate' && call.ctx.name === PermissionName.CLIENT_UPDATE) {
                    throw PermissionError.denied('test');
                }
            });

            const result = await service.update(entity.id, { displayName: 'kept' }, actor);

            expect(result.realmId).toBe(realmId);
        });
    });

    describe('rotateSecret', () => {
        it('should store a provided plaintext hashed and hand the plaintext back once', async () => {
            const entity = repository.seed(createFakeClient({ secret: 'old' }));

            const result = await service.rotateSecret(
                entity.id,
                { secret: 'start1234', mode: ClientSecretMode.HASHED },
                createAllowAllActor(),
            );

            expect(result.secret).toEqual('start1234');
            expect(result.entity.secretHashed).toBe(true);
            expect(result.entity.secretEncrypted).toBe(false);

            const stored = await repository.findOneWithSecret({ id: entity.id });

            expect(stored!.secret).not.toEqual('start1234');
            expect(isBCryptHash(stored!.secret!)).toBe(true);
        });

        it('should generate a secret when none is supplied', async () => {
            const entity = repository.seed(createFakeClient({ secret: 'old' }));

            const result = await service.rotateSecret(entity.id, {}, createAllowAllActor());

            expect(result.secret).toHaveLength(64);
            expect(result.secret).not.toEqual('old');

            const stored = await repository.findOneWithSecret({ id: entity.id });

            expect(stored!.secret).toEqual(result.secret);
        });

        it('should keep the current mode when none is supplied', async () => {
            const entity = repository.seed(createFakeClient({
                secret: await hash('old'),
                secretHashed: true,
            }));

            const result = await service.rotateSecret(entity.id, {}, createAllowAllActor());

            const stored = await repository.findOneWithSecret({ id: entity.id });

            expect(stored!.secretHashed).toBe(true);
            expect(isBCryptHash(stored!.secret!)).toBe(true);
            expect(stored!.secret).not.toEqual(result.secret);
        });

        it('should store a plain secret verbatim when switched to plain mode', async () => {
            const entity = repository.seed(createFakeClient({
                secret: await hash('old'),
                secretHashed: true,
            }));

            await service.rotateSecret(
                entity.id,
                { secret: 'start1234', mode: ClientSecretMode.PLAIN },
                createAllowAllActor(),
            );

            const stored = await repository.findOneWithSecret({ id: entity.id });

            expect(stored!.secret).toEqual('start1234');
            expect(stored!.secretHashed).toBe(false);
            expect(stored!.secretEncrypted).toBe(false);
        });

        it('should encrypt under the realm enc key in encrypted mode', async () => {
            const entity = repository.seed(createFakeClient({ secret: 'old', realmId: cipherRealmId }));

            const result = await service.rotateSecret(
                entity.id,
                { secret: 'start1234', mode: ClientSecretMode.ENCRYPTED },
                createAllowAllActor(),
            );

            expect(result.secret).toEqual('start1234');
            expect(result.entity.secretEncrypted).toBe(true);
            expect(result.entity.secretHashed).toBe(false);

            const stored = await repository.findOneWithSecret({ id: entity.id });

            expect(isRealmCipherBlob(stored!.secret!)).toBe(true);
            expect(await cipher.decrypt(stored!.secret!, cipherRealmId)).toEqual('start1234');
        });

        it('should turn a legacy secretEncrypted row into a real encrypted secret when no mode is given', async () => {
            // the flag never encrypted anything; the stated intent is honoured now
            const entity = repository.seed(createFakeClient({
                secret: 'legacy-plain',
                secretHashed: false,
                secretEncrypted: true,
                realmId: cipherRealmId,
            }));

            const result = await service.rotateSecret(entity.id, {}, createAllowAllActor());

            const stored = await repository.findOneWithSecret({ id: entity.id });

            expect(stored!.secretEncrypted).toBe(true);
            expect(isRealmCipherBlob(stored!.secret!)).toBe(true);
            expect(await cipher.decrypt(stored!.secret!, cipherRealmId)).toEqual(result.secret);
        });

        it('should refuse encrypted mode when no realm cipher is wired', async () => {
            const uncipheredService = new ClientService({
                repository,
                realmRepository,
                tokenExchangeCapabilityRepository: capabilityRepository,
            });
            const entity = repository.seed(createFakeClient({ secret: 'keep', realmId: cipherRealmId }));

            await expect(
                uncipheredService.rotateSecret(entity.id, { mode: ClientSecretMode.ENCRYPTED }, createAllowAllActor()),
            ).rejects.toThrow();

            const stored = await repository.findOneWithSecret({ id: entity.id });

            expect(stored!.secret).toEqual('keep');
        });

        it('should write inside one repository transaction (lock-read, like the update path)', async () => {
            const entity = repository.seed(createFakeClient({ secret: 'old' }));

            await service.rotateSecret(entity.id, {}, createAllowAllActor());

            expect(repository.transactionCalls).toBe(1);
        });

        it('should refuse a client that does not authenticate by secret', async () => {
            const entity = repository.seed(createFakeClient({
                authMethod: 'none',
                secret: null,
            }));

            await expect(
                service.rotateSecret(entity.id, {}, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(
                service.rotateSecret(randomUUID(), {}, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should gate on CLIENT_UPDATE with the row and its realm', async () => {
            const entity = repository.seed(createFakeClient({ realmId: randomUUID() }));

            const actor = createAllowAllActor();

            await service.rotateSecret(entity.id, {}, actor);

            expect(actor.permissionEvaluator.preEvaluateCalls).toContainEqual({ name: PermissionName.CLIENT_UPDATE });

            const call = actor.permissionEvaluator.evaluateCalls.find((c) => c.name === PermissionName.CLIENT_UPDATE);

            expect(call).toBeDefined();
            expect(call!.data!.get<Record<string, any>>(BuiltInPolicyType.ATTRIBUTES)).toHaveProperty('id', entity.id);
            expect(call!.data!.get(BuiltInPolicyType.REALM_MATCH)).toEqual(entity.realmId);
        });

        it('should throw when actor lacks permission', async () => {
            const entity = repository.seed(createFakeClient({ secret: 'keep' }));

            await expect(
                service.rotateSecret(entity.id, {}, createDenyAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });

            const stored = await repository.findOneWithSecret({ id: entity.id });

            expect(stored!.secret).toEqual('keep');
        });

        it('should let a client rotate its own secret under CLIENT_SELF_MANAGE', async () => {
            const entity = repository.seed(createFakeClient({ secret: 'old' }));

            const actor = buildSelfActor(entity.id);

            actor.permissionEvaluator.setBehavior((call) => {
                if (call.method === 'preEvaluate' && call.ctx.name === PermissionName.CLIENT_UPDATE) {
                    throw PermissionError.denied('test');
                }
            });

            const result = await service.rotateSecret(entity.id, { secret: 'start1234' }, actor);

            expect(result.secret).toEqual('start1234');

            const call = actor.permissionEvaluator.evaluateCalls.find((c) => c.name === PermissionName.CLIENT_SELF_MANAGE);

            expect(call).toBeDefined();

            const attrs = call!.data!.get<Record<string, any>>(BuiltInPolicyType.ATTRIBUTES);

            expect(attrs).toHaveProperty('secret');
            expect(attrs).not.toHaveProperty('secretHashed');
            expect(attrs).not.toHaveProperty('secretEncrypted');
        });

        it('should present a mode change to the self-manage policy', async () => {
            const entity = repository.seed(createFakeClient({ secret: 'old' }));

            const actor = buildSelfActor(entity.id);

            actor.permissionEvaluator.setBehavior((call) => {
                if (call.method === 'preEvaluate' && call.ctx.name === PermissionName.CLIENT_UPDATE) {
                    throw PermissionError.denied('test');
                }
            });

            await service.rotateSecret(entity.id, { mode: ClientSecretMode.HASHED }, actor);

            const call = actor.permissionEvaluator.evaluateCalls.find((c) => c.name === PermissionName.CLIENT_SELF_MANAGE);
            const attrs = call!.data!.get<Record<string, any>>(BuiltInPolicyType.ATTRIBUTES);

            expect(attrs).toHaveProperty('secretHashed', true);
            expect(attrs).toHaveProperty('secretEncrypted', false);
        });

        it('should deny a client rotating another client\'s secret', async () => {
            const entity = repository.seed(createFakeClient({ secret: 'keep' }));

            const actor = buildSelfActor(randomUUID());

            actor.permissionEvaluator.setBehavior((call) => {
                if (call.method === 'preEvaluate' && call.ctx.name === PermissionName.CLIENT_UPDATE) {
                    throw PermissionError.denied('test');
                }
            });

            await expect(
                service.rotateSecret(entity.id, {}, actor),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should record a clientSecretRotated event carrying the mode and never the secret', async () => {
            const eventService = new FakeEventService();
            const auditedService = new ClientService({
                tokenExchangeCapabilityRepository: capabilityRepository,
                repository,
                realmRepository,
                eventService,
            });
            const entity = repository.seed(createFakeClient({ realmId: randomUUID() }));

            const result = await auditedService.rotateSecret(
                entity.id,
                { secret: 'start1234', mode: ClientSecretMode.HASHED },
                createAllowAllActor(),
            );

            expect(eventService.recordCalls).toHaveLength(1);
            expect(eventService.recordCalls[0]).toMatchObject({
                name: EventName.CLIENT_SECRET_ROTATED,
                refType: 'client',
                refId: entity.id,
                realmId: entity.realmId,
                data: { kind: ClientSecretMode.HASHED },
            });
            expect(JSON.stringify(eventService.recordCalls[0])).not.toContain(result.secret);
        });
    });

    describe('delete', () => {
        it('should delete an existing client', async () => {
            const entity = repository.seed(createFakeClient());
            const result = await service.delete(entity.id, createAllowAllActor());

            expect(result.id).toBe(entity.id);
        });

        it('removes owned permissions and policy trees before the client', async () => {
            const permissionRepository = new FakePermissionRepository();
            const policyRepository = new FakePolicyRepository();
            const entity = repository.seed(createFakeClient());
            const root = policyRepository.seed({
                id: randomUUID(),
                name: 'gate',
                clientId: entity.id,
                parentId: null,
            });
            const foreignRoot = policyRepository.seed({
                id: randomUUID(),
                name: 'foreign',
                clientId: null,
                parentId: null,
            });
            const permission = permissionRepository.seed({
                id: randomUUID(),
                name: 'app:read',
                clientId: entity.id,
            });
            const foreignPermission = permissionRepository.seed({
                id: randomUUID(),
                name: 'other',
                clientId: null,
            });

            entity.accessPolicyId = root.id;
            await repository.save(entity);

            const order: string[] = [];
            const clientSave = repository.save.bind(repository);

            repository.save = async (e) => {
                order.push(`client-save:${e.accessPolicyId}:${e.active}`);

                return clientSave(e);
            };

            const clientRemove = repository.remove.bind(repository);

            repository.remove = async (e) => {
                order.push('client-remove');

                return clientRemove(e);
            };

            const permissionRemove = permissionRepository.remove.bind(permissionRepository);

            permissionRepository.remove = async (e) => {
                order.push(`permission-remove:${e.id}`);

                return permissionRemove(e);
            };
            policyRepository.deleteFromTree = async (e) => {
                order.push(`tree:${e.id}`);
            };

            service = new ClientService({
                tokenExchangeCapabilityRepository: capabilityRepository,
                repository,
                realmRepository,
                cipher,
                permissionRepository,
                policyRepository,
            });

            await service.delete(entity.id, createAllowAllActor());

            expect(order).toEqual([
                'client-save:null:false',
                `permission-remove:${permission.id}`,
                `tree:${root.id}`,
                'client-remove',
            ]);
            expect(repository.transactionCalls).toBe(1);
            expect(order.join()).not.toContain(foreignPermission.id);
            expect(order.join()).not.toContain(foreignRoot.id);
        });

        it('detaches the owned access gate without reverting a concurrent write', async () => {
            const permissionRepository = new FakePermissionRepository();
            const policyRepository = new FakePolicyRepository();
            const entity = repository.seed(createFakeClient({ description: 'before' }));
            const root = policyRepository.seed({
                id: randomUUID(),
                name: 'gate',
                clientId: entity.id,
                parentId: null,
            });

            entity.accessPolicyId = root.id;
            await repository.save(entity);
            permissionRepository.seed({
                id: randomUUID(),
                name: 'app:read',
                clientId: entity.id,
            });

            const findPolicy = policyRepository.findOneById.bind(policyRepository);

            policyRepository.findOneById = async (id) => {
                const row = await repository.findOneBy({ id: entity.id });

                await repository.save({ ...row!, description: 'concurrent' });

                return findPolicy(id);
            };
            permissionRepository.remove = async () => {
                throw new Error('permission remove failed');
            };

            service = new ClientService({
                tokenExchangeCapabilityRepository: capabilityRepository,
                repository,
                realmRepository,
                cipher,
                permissionRepository,
                policyRepository,
            });

            await expect(service.delete(entity.id, createAllowAllActor())).rejects.toThrow('permission remove failed');

            expect(await repository.findOneBy({ id: entity.id })).toMatchObject({
                description: 'concurrent',
                accessPolicyId: null,
                active: false,
            });
        });

        it('should revoke every session of the client before removing it', async () => {
            const sessionManager = new FakeSessionManager();
            const entity = repository.seed(createFakeClient());
            const session = await sessionManager.create({ sub: entity.id, subKind: 'client' });

            service = new ClientService({
                tokenExchangeCapabilityRepository: capabilityRepository,
                repository,
                realmRepository,
                cipher,
                sessionManager,
            });

            await service.delete(entity.id, createAllowAllActor());

            expect(sessionManager.revokeByOwnerCalls).toEqual([{ sub: entity.id, subKind: 'client' }]);
            expect(await sessionManager.findOneById(session.id)).toBeNull();
        });

        it('should keep the client when a session could not be revoked', async () => {
            const sessionManager = new FakeSessionManager();
            const entity = repository.seed(createFakeClient());

            sessionManager.revokeByOwnerFailures = ['f3b0dc71-0000-4000-8000-000000000001'];

            service = new ClientService({
                tokenExchangeCapabilityRepository: capabilityRepository,
                repository,
                realmRepository,
                cipher,
                sessionManager,
            });

            await expect(service.delete(entity.id, createAllowAllActor())).rejects.toThrow(/could not be revoked/);
            expect(await repository.findOneById(entity.id)).not.toBeNull();
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(service.delete('non-existent-id', createAllowAllActor())).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should call preCheck with CLIENT_DELETE', async () => {
            const entity = repository.seed(createFakeClient());
            const actor = createAllowAllActor();

            await service.delete(entity.id, actor);
            expect(actor.permissionEvaluator.preEvaluateCalls).toContainEqual({ name: PermissionName.CLIENT_DELETE });
        });

        it('should throw when actor lacks permission', async () => {
            const entity = repository.seed(createFakeClient());

            await expect(service.delete(entity.id, createDenyAllActor())).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });
    });

    describe('guardrails', () => {
        // Covers every reserved system-client name (system plus the
        // plan-079 console clients; `web` left the list with plan 082).
        it.each(CLIENT_RESERVED_NAMES)('should reject creating a client with the reserved name "%s"', async (name) => {
            await expect(
                service.create(
                    createFakeClient({ name }),
                    createAllowAllActor(),
                ),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });

        it('should reject renaming an existing client onto a reserved name', async () => {
            const entity = repository.seed(createFakeClient({ name: 'renamable' }));

            await expect(
                service.update(entity.id, { name: CLIENT_ADMIN_CONSOLE_NAME }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });

        // Plan 082 removed the `web` system client, so the name is a plain,
        // creatable client name again.
        it('should allow creating a client named "web"', async () => {
            const result = await service.create(
                createFakeClient({ name: 'web' }),
                createAllowAllActor(),
            );

            expect(result.name).toBe('web');
        });

        it('should strip builtIn on create so API callers cannot self-assign it', async () => {
            const result = await service.create(
                createFakeClient({ builtIn: true } as any),
                createAllowAllActor(),
            );

            expect(result.builtIn).toBeFalsy();
        });
    });
});

describe('core/entities/client/service: client-owned access policies', () => {
    let repository: FakeClientRepository;
    let service: ClientService;
    let policy: { realmId: string | null, clientId: string | null };

    beforeEach(() => {
        policy = { realmId: null, clientId: null };
        repository = new FakeClientRepository();
        repository.onValidateRelations((data: any) => {
            if (data.accessPolicyId) {
                data.accessPolicy = policy;
            }
        });
        service = new ClientService({
            tokenExchangeCapabilityRepository: new FakeClientTokenExchangeCapabilityRepository(),
            repository,
            realmRepository: new FakeRealmRepository(),
            cipher: createFakeRealmCipher(randomUUID()),
        });
    });

    it('refuses another client\'s policy as access policy', async () => {
        const entity = repository.seed(createFakeClient({ name: 'own' }));

        policy.clientId = randomUUID();

        await expect(
            service.update(entity.id, { accessPolicyId: randomUUID() }, createAllowAllActor()),
        ).rejects.toBeInstanceOf(ValidationError);
    });

    it('accepts its own policy as access policy', async () => {
        const entity = repository.seed(createFakeClient({ name: 'own' }));

        policy.clientId = entity.id;

        await expect(
            service.update(entity.id, { accessPolicyId: randomUUID() }, createAllowAllActor()),
        ).resolves.toBeDefined();
    });

    it('refuses a client-owned policy as access policy on create', async () => {
        policy.clientId = randomUUID();

        await expect(
            service.create(createFakeClient({ name: 'new', accessPolicyId: randomUUID() }), createAllowAllActor()),
        ).rejects.toBeInstanceOf(ValidationError);
    });
});
