/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { BuiltInPolicyType } from '@authup/access';
import type {
    ClientPermission,
    ClientRole,
    ClientScope,
    Path,
    Permission,
    PermissionPolicy,
    Role,
    RolePermission,
    Scope,
    UserPermission,
    UserRole,
} from '@authup/core-kit';
import { ValidatorGroup } from '@authup/kit';
import { MemoryEntityRepository } from '@repoly/memory';
import {
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { PathProvisioningValidator } from '../../../../../src/core/provisioning/entities/path/validator.ts';
import type {
    IClientPermissionRepository,
    IClientRoleRepository,
    IClientScopeRepository,
    IPermissionRepository,
    IRolePermissionRepository,
    IRoleRepository,
    IScopeRepository,
    IUserPermissionRepository,
    IUserRoleRepository,
} from '../../../../../src/core/entities/index.ts';
import type { IPermissionPolicyRepository } from '../../../../../src/core/entities/permission-policy/types.ts';
import type { PolicyProvisioningEntity } from '../../../../../src/core/provisioning/entities/policy/types.ts';
import type { ProvisioningEntityStrategy } from '../../../../../src/core/provisioning/strategy/index.ts';
import { ProvisioningEntityStrategyType } from '../../../../../src/core/provisioning/strategy/index.ts';
import {
    ClientProvisioningSynchronizer,
    GraphProvisioningSynchronizer,
    PathProvisioningSynchronizer,
    PermissionProvisioningSynchronizer,
    PolicyProvisioningSynchronizer,
    RealmProvisioningSynchronizer,
    RoleProvisioningSynchronizer,
    UserProvisioningSynchronizer,
} from '../../../../../src/core/provisioning/synchronizer/index.ts';
import type { IProvisioningSynchronizer } from '../../../../../src/core/provisioning/types.ts';
import { FakeClientRepository } from '../../entities/client/fake-repository.ts';
import { FakePathRepository } from '../../entities/path/fake-repository.ts';
import { FakePolicyRepository } from '../../entities/policy/fake-repository.ts';
import { FakeRealmRepository } from '../../entities/realm/fake-repository.ts';
import { FakeRoleRepository } from '../../entities/role/fake-repository.ts';
import { FakeUserRepository } from '../../entities/user/fake-repository.ts';

describe('core/provisioning/synchronizer/path', () => {
    const realmId = randomUUID();

    let repository: FakePathRepository;
    let synchronizer: PathProvisioningSynchronizer;

    beforeEach(() => {
        repository = new FakePathRepository();
        synchronizer = new PathProvisioningSynchronizer({ repository });
    });

    it('should create the missing chain and apply the declared attributes', async () => {
        await synchronizer.synchronize({
            attributes: {
                path: 'sales/berlin',
                displayName: 'Berlin',
                realmId,
            },
        });

        const parent = await repository.findOneBy({ realmId, path: 'sales' });

        expect(parent).not.toBeNull();
        expect(parent!.name).toEqual('sales');
        expect(parent!.parentId).toBeNull();

        const leaf = await repository.findOneBy({ realmId, path: 'sales/berlin' });

        expect(leaf).not.toBeNull();
        expect(leaf!.name).toEqual('berlin');
        expect(leaf!.parentId).toEqual(parent!.id);
        expect(leaf!.displayName).toEqual('Berlin');
    });

    it('should apply the attributes of a folder declared after one below it', async () => {
        const output = await synchronizer.synchronizeMany([
            { attributes: { path: 'forum/mods', displayName: 'Moderators' } },
            { attributes: { path: 'forum', displayName: 'Forum' } },
        ]);

        const parent = await repository.findOneBy({ realmId: null, path: 'forum' });
        const child = await repository.findOneBy({ realmId: null, path: 'forum/mods' });

        expect(parent!.displayName).toEqual('Forum');
        expect(child!.displayName).toEqual('Moderators');
        expect(child!.parentId).toEqual(parent!.id);
        expect(output).toHaveLength(2);
    });

    it('should leave an existing folder alone under the createOnly default', async () => {
        repository.seed({
            name: 'sales',
            path: 'sales',
            parentId: null,
            realmId,
            displayName: 'Kept',
            description: null,
        });

        await synchronizer.synchronize({
            attributes: {
                path: 'sales',
                displayName: 'Overwritten',
                realmId,
            },
        });

        const entity = await repository.findOneBy({ realmId, path: 'sales' });

        expect(entity!.displayName).toEqual('Kept');
    });

    it('should update the display name under the merge strategy', async () => {
        repository.seed({
            name: 'sales',
            path: 'sales',
            parentId: null,
            realmId,
            displayName: 'Kept',
            description: null,
        });

        await synchronizer.synchronize({
            strategy: { type: ProvisioningEntityStrategyType.MERGE },
            attributes: {
                path: 'sales',
                displayName: 'Merged',
                realmId,
            },
        });

        const entity = await repository.findOneBy({ realmId, path: 'sales' });

        expect(entity!.displayName).toEqual('Merged');
    });

    it('should remove the folder under the absent strategy', async () => {
        repository.seed({
            name: 'sales',
            path: 'sales',
            parentId: null,
            realmId,
            displayName: null,
            description: null,
        });

        await synchronizer.synchronize({
            strategy: { type: ProvisioningEntityStrategyType.ABSENT },
            attributes: {
                path: 'sales',
                realmId,
            },
        });

        expect(await repository.findOneBy({ realmId, path: 'sales' })).toBeNull();
    });

    it('should create a global folder for an entry without a realm, next to a realm folder of the same path', async () => {
        const realmFolder = repository.seed({
            name: 'sales',
            path: 'sales',
            parentId: null,
            realmId,
            displayName: 'Realm',
            description: null,
        });

        await synchronizer.synchronize({
            strategy: { type: ProvisioningEntityStrategyType.MERGE },
            attributes: { path: 'sales', displayName: 'Global' },
        });

        expect(repository.getAll()).toHaveLength(2);
        expect((await repository.findOneBy({ realmId: null, path: 'sales' }))!.displayName).toEqual('Global');
        expect((await repository.findOneBy({ id: realmFolder.id }))!.displayName).toEqual('Realm');
    });

    it('should keep a realm folder of the same path when a global one is declared absent', async () => {
        repository.seed({
            name: 'sales',
            path: 'sales',
            parentId: null,
            realmId,
            displayName: null,
            description: null,
        });

        await synchronizer.synchronize({
            strategy: { type: ProvisioningEntityStrategyType.ABSENT },
            attributes: { path: 'sales' },
        });

        expect(repository.getAll()).toHaveLength(1);
    });
});

describe('core/provisioning/synchronizer order of folders', () => {
    function createRecorder(order: string[], name: string): IProvisioningSynchronizer<any> {
        return {
            synchronize: async (input) => input,
            synchronizeMany: async (inputs) => {
                if (inputs.length > 0) {
                    order.push(name);
                }

                return inputs;
            },
        };
    }

    it('should synchronize the global folders before every other entity', async () => {
        const order: string[] = [];

        const output = await new GraphProvisioningSynchronizer({
            pathSynchronizer: createRecorder(order, 'paths'),
            policySynchronizer: createRecorder(order, 'policies'),
            permissionSynchronizer: createRecorder(order, 'permissions'),
            roleSynchronizer: createRecorder(order, 'roles'),
            scopeSynchronizer: createRecorder(order, 'scopes'),
            realmSynchronizer: createRecorder(order, 'realms'),
        }).synchronize({
            realms: [{ attributes: { name: 'acme' } }],
            scopes: [{ attributes: { name: 'read' } }],
            roles: [{ attributes: { name: 'ops' } }],
            permissions: [{ attributes: { name: 'ship' } }],
            policies: [{ attributes: { name: 'gate' } }],
            paths: [{ attributes: { path: 'forum' } }],
        });

        expect(order).toEqual(['paths', 'policies', 'permissions', 'roles', 'scopes', 'realms']);
        expect(output.paths).toHaveLength(1);
    });

    it('should synchronize the folders of a realm before its other entities', async () => {
        const order: string[] = [];

        await new RealmProvisioningSynchronizer({
            repository: new FakeRealmRepository(),
            pathSynchronizer: createRecorder(order, 'paths'),
            policySynchronizer: {
                synchronizeOwned: async (inputs) => {
                    order.push('policies');

                    return inputs;
                },
            },
            permissionSynchronizer: createRecorder(order, 'permissions'),
            roleSynchronizer: createRecorder(order, 'roles'),
            scopeSynchronizer: createRecorder(order, 'scopes'),
            clientSynchronizer: createRecorder(order, 'clients'),
            userSynchronizer: createRecorder(order, 'users'),
            trustAnchorSynchronizer: createRecorder(order, 'trustAnchors'),
        }).synchronize({
            attributes: { name: 'acme' },
            relations: {
                users: [{ attributes: { name: 'alice' } }],
                clients: [{ attributes: { name: 'app' } }],
                scopes: [{ attributes: { name: 'read' } }],
                roles: [{ attributes: { name: 'ops' } }],
                permissions: [{ attributes: { name: 'ship' } }],
                policies: [{ attributes: { name: 'gate' } }],
                paths: [{ attributes: { path: 'forum' } }],
            },
        });

        expect(order).toEqual(['paths', 'scopes', 'policies', 'permissions', 'roles', 'clients', 'users']);
    });
});

type FiledAttributes = {
    name: string,
    displayName?: string,
    realmId?: string,
};

type FiledInput = {
    strategy?: ProvisioningEntityStrategy<any>,
    attributes: FiledAttributes,
    relations?: { path?: string, globalPath?: string },
};

type FiledSubject = {
    repository: MemoryEntityRepository<any>,
    synchronizer: { synchronize(input: FiledInput): Promise<unknown> },
};

const passthrough: IProvisioningSynchronizer<any> = {
    synchronize: async (input) => input,
    synchronizeMany: async (inputs) => inputs,
};

function createPermissions() {
    return new MemoryEntityRepository<Permission>() as MemoryEntityRepository<Permission> & IPermissionRepository;
}

function createRoles() {
    return new MemoryEntityRepository<Role>() as MemoryEntityRepository<Role> & IRoleRepository;
}

const subjects: Record<string, (pathRepository?: FakePathRepository) => FiledSubject> = {
    role: (pathRepository) => {
        const repository = new FakeRoleRepository();

        return {
            repository,
            synchronizer: new RoleProvisioningSynchronizer({
                repository,
                pathRepository,
                clientRepository: new FakeClientRepository(),
                policyRepository: new FakePolicyRepository(),
                permissionRepository: createPermissions(),
                rolePermissionRepository: new MemoryEntityRepository<RolePermission>() as
                    MemoryEntityRepository<RolePermission> & IRolePermissionRepository,
            }),
        };
    },
    permission: (pathRepository) => {
        const repository = createPermissions();

        return { repository, synchronizer: new PermissionProvisioningSynchronizer({ repository, pathRepository }) };
    },
    user: (pathRepository) => {
        const repository = new FakeUserRepository();

        return {
            repository,
            synchronizer: new UserProvisioningSynchronizer({
                userRepository: repository,
                pathRepository,
                userRoleRepository: new MemoryEntityRepository<UserRole>() as
                    MemoryEntityRepository<UserRole> & IUserRoleRepository,
                userPermissionRepository: new MemoryEntityRepository<UserPermission>() as
                    MemoryEntityRepository<UserPermission> & IUserPermissionRepository,
                clientRepository: new FakeClientRepository(),
                roleRepository: createRoles(),
                permissionRepository: createPermissions(),
            }),
        };
    },
    client: (pathRepository) => {
        const repository = new FakeClientRepository();

        return {
            repository,
            synchronizer: new ClientProvisioningSynchronizer({
                clientRepository: repository,
                pathRepository,
                clientRoleRepository: new MemoryEntityRepository<ClientRole>() as
                    MemoryEntityRepository<ClientRole> & IClientRoleRepository,
                clientPermissionRepository: new MemoryEntityRepository<ClientPermission>() as
                    MemoryEntityRepository<ClientPermission> & IClientPermissionRepository,
                clientScopeRepository: new MemoryEntityRepository<ClientScope>() as
                    MemoryEntityRepository<ClientScope> & IClientScopeRepository,
                roleRepository: createRoles(),
                permissionRepository: createPermissions(),
                scopeRepository: new MemoryEntityRepository<Scope>() as
                    MemoryEntityRepository<Scope> & IScopeRepository,
                roleSynchronizer: passthrough,
                permissionSynchronizer: passthrough,
                certificateIdentitySynchronizer: passthrough,
                tokenExchangeCapabilitySynchronizer: passthrough,
            }),
        };
    },
};

describe.each(Object.keys(subjects))('core/provisioning/synchronizer/%s folder relation', (type) => {
    const realmId = randomUUID();

    let pathRepository: FakePathRepository;
    let subject: FiledSubject;

    beforeEach(() => {
        pathRepository = new FakePathRepository();
        subject = subjects[type]!(pathRepository);
    });

    const readFolder = async (): Promise<Path | null> => {
        const [row] = subject.repository.getAll();

        return row.pathId ? pathRepository.findOneById(row.pathId) : null;
    };

    it('should file a realm row in its realm through path', async () => {
        await subject.synchronizer.synchronize({
            attributes: { name: 'entry', realmId },
            relations: { path: 'forum/mods' },
        });

        expect(await readFolder()).toMatchObject({ path: 'forum/mods', realmId });
    });

    it('should file a realm row in the global tree through globalPath', async () => {
        await subject.synchronizer.synchronize({
            attributes: { name: 'entry', realmId },
            relations: { globalPath: 'forum/mods' },
        });

        expect(await readFolder()).toMatchObject({ path: 'forum/mods', realmId: null });
    });

    it.each(['path', 'globalPath'] as const)('should apply %s under a selective merge and keep the unlisted attributes', async (key) => {
        subject.repository.seed({
            name: 'entry',
            realmId,
            clientId: null,
            displayName: 'Kept',
        });

        await subject.synchronizer.synchronize({
            strategy: { type: ProvisioningEntityStrategyType.MERGE, attributes: ['description'] },
            attributes: {
                name: 'entry',
                realmId,
                displayName: 'Ignored',
            },
            relations: { [key]: 'forum' },
        });

        expect(await readFolder()).toMatchObject({ path: 'forum' });
        expect(subject.repository.getAll()[0].displayName).toEqual('Kept');
    });

    it('should apply the folder under replace', async () => {
        subject.repository.seed({
            name: 'entry',
            realmId,
            clientId: null,
        });

        await subject.synchronizer.synchronize({
            strategy: { type: ProvisioningEntityStrategyType.REPLACE },
            attributes: { name: 'entry', realmId },
            relations: { path: 'forum' },
        });

        expect(subject.repository.getAll()).toHaveLength(1);
        expect(await readFolder()).toMatchObject({ path: 'forum', realmId });
    });

    it.each([
        ProvisioningEntityStrategyType.CREATE_ONLY,
        ProvisioningEntityStrategyType.ABSENT,
    ])('should create no folder for an existing row under %s', async (strategy) => {
        subject.repository.seed({
            name: 'entry',
            realmId,
            clientId: null,
        });

        await subject.synchronizer.synchronize({
            strategy: { type: strategy },
            attributes: { name: 'entry', realmId },
            relations: { path: 'forum' },
        });

        expect(pathRepository.getAll()).toHaveLength(0);
    });

    it('should keep the stored folder when the entry declares none', async () => {
        const pathId = randomUUID();

        subject.repository.seed({
            name: 'entry',
            realmId,
            clientId: null,
            pathId,
        });

        await subject.synchronizer.synchronize({
            strategy: { type: ProvisioningEntityStrategyType.MERGE },
            attributes: { name: 'entry', realmId },
        });

        expect(subject.repository.getAll()[0].pathId).toEqual(pathId);
    });

    it('should refuse a declared folder without the path repository', async () => {
        subject = subjects[type]!();

        await expect(subject.synchronizer.synchronize({
            attributes: { name: 'entry', realmId },
            relations: { path: 'forum' },
        })).rejects.toThrow(/path repository/);
        expect(subject.repository.getAll()).toHaveLength(0);
    });
});

describe.each(['role', 'permission'])('core/provisioning/synchronizer/%s folder relation of a global row', (type) => {
    it.each(['path', 'globalPath'] as const)('should file it in the global tree through %s', async (key) => {
        const pathRepository = new FakePathRepository();
        const { synchronizer, repository } = subjects[type]!(pathRepository);

        await synchronizer.synchronize({
            attributes: { name: 'entry' },
            relations: { [key]: 'forum' },
        });

        const [folder] = pathRepository.getAll();

        expect(folder).toMatchObject({ path: 'forum', realmId: null });
        expect(repository.getAll()[0].pathId).toEqual(folder!.id);
    });
});

describe('core/provisioning/synchronizer/policy folder relation', () => {
    const realmId = randomUUID();

    let pathRepository: FakePathRepository;
    let repository: FakePolicyRepository;

    function create(withPaths = true) {
        return new PolicyProvisioningSynchronizer({
            repository,
            pathRepository: withPaths ? pathRepository : undefined,
            permissionPolicyRepository: new MemoryEntityRepository<PermissionPolicy>() as
                MemoryEntityRepository<PermissionPolicy> & IPermissionPolicyRepository,
        });
    }

    function buildInput(
        relations?: PolicyProvisioningEntity['relations'],
        attributes: PolicyProvisioningEntity['attributes'] = {},
    ): PolicyProvisioningEntity {
        return {
            attributes: {
                name: 'gate',
                type: BuiltInPolicyType.IDENTITY,
                ...attributes,
            },
            ...(relations ? { relations } : {}),
        };
    }

    const readFolder = async (name = 'gate') => {
        const policy = await repository.findOneBy({ name });

        return policy!.pathId ? pathRepository.findOneById(policy!.pathId) : null;
    };

    beforeEach(() => {
        pathRepository = new FakePathRepository();
        repository = new FakePolicyRepository();
    });

    it('should file a global policy globally and a realm policy in its realm through path', async () => {
        await create().synchronize(buildInput({ path: 'forum' }));
        await create().synchronizeOwned([buildInput({ path: 'forum' }, { name: 'realm-gate', realmId })]);

        expect(await readFolder()).toMatchObject({ path: 'forum', realmId: null });
        expect(await readFolder('realm-gate')).toMatchObject({ path: 'forum', realmId });
    });

    it('should file a realm policy in the global tree through globalPath', async () => {
        await create().synchronizeOwned([buildInput({ globalPath: 'forum' }, { realmId })]);

        expect(await readFolder()).toMatchObject({ path: 'forum', realmId: null });
    });

    it('should file the policy again on every pass, whatever its strategy', async () => {
        const input = {
            ...buildInput({ path: 'forum' }),
            strategy: { type: ProvisioningEntityStrategyType.CREATE_ONLY },
        } satisfies PolicyProvisioningEntity;

        await create().synchronize(input);

        const stored = await repository.findOneBy({ name: 'gate' });

        await repository.save(repository.merge(stored!, { pathId: randomUUID() }));
        await create().synchronize(input);

        expect(await readFolder()).toMatchObject({ path: 'forum' });
        expect(pathRepository.getAll()).toHaveLength(1);
    });

    it('should keep a folder assigned by hand when none is declared', async () => {
        await create().synchronize(buildInput());

        const pathId = randomUUID();
        const stored = await repository.findOneBy({ name: 'gate' });

        await repository.save(repository.merge(stored!, { pathId }));
        await create().synchronize(buildInput());

        expect((await repository.findOneBy({ name: 'gate' }))!.pathId).toEqual(pathId);
    });

    it('should file a child by its own relation and let it inherit none', async () => {
        await create().synchronizeOwned([{
            ...buildInput({ globalPath: 'forum' }, { type: BuiltInPolicyType.COMPOSITE, realmId }),
            children: [
                buildInput({ path: 'forum/parts' }, { name: 'filed' }),
                buildInput(undefined, { name: 'unfiled' }),
            ],
        }]);

        expect(await readFolder()).toMatchObject({ path: 'forum', realmId: null });
        expect(await readFolder('filed')).toMatchObject({ path: 'forum/parts', realmId });
        expect(await readFolder('unfiled')).toBeNull();
    });

    it('should refuse a declared folder without the path repository', async () => {
        await expect(create(false).synchronize(buildInput({ path: 'forum' }))).rejects.toThrow(/path repository/);
        expect(repository.getAll()).toHaveLength(0);
    });
});

describe('core/provisioning/entities/path/validator', () => {
    const validator = new PathProvisioningValidator();
    const run = (data: Record<string, any>) => validator.run(data, { group: ValidatorGroup.PROVISIONING });

    it('should canonicalize a declared path', async () => {
        const output = await run({ attributes: { path: ' Sales/Berlin ' } });

        expect(output.attributes.path).toEqual('sales/berlin');
    });

    it('should refuse a malformed path', async () => {
        await expect(run({ attributes: { path: '/bad' } })).rejects.toThrow();
    });

    it('should never accept the derived chain from a file', async () => {
        const output = await run({
            attributes: {
                path: 'sales',
                name: 'evil',
                parentId: '9a5c1d3e-2b4f-4a6c-8d7e-1f2a3b4c5d6e',
                id: '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c11',
            },
        });

        expect(output.attributes).not.toHaveProperty('name');
        expect(output.attributes).not.toHaveProperty('parentId');
        expect(output.attributes).not.toHaveProperty('id');
    });
});
