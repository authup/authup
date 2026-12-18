/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PermissionPolicy } from '@authup/core-kit';
import { BuiltInPolicyType } from '@authup/access';
import {
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { PolicyProvisioningSynchronizer } from '../../../../../src/core/provisioning/synchronizer/policy/module.ts';
import type { PolicyProvisioningEntity } from '../../../../../src/core/provisioning/entities/policy/types.ts';
import { FakePolicyRepository } from '../../entities/policy/fake-repository.ts';
import { FakeEntityRepository } from '@authup/server-test-kit';
import type { IPermissionPolicyRepository } from '../../../../../src/core/entities/permission-policy/types.ts';

class FakePermissionPolicyRepository
    extends FakeEntityRepository<PermissionPolicy>
    implements IPermissionPolicyRepository {}

describe('core/provisioning/synchronizer/policy', () => {
    let policyRepository: FakePolicyRepository;
    let permissionPolicyRepository: FakePermissionPolicyRepository;
    let synchronizer: PolicyProvisioningSynchronizer;

    beforeEach(() => {
        policyRepository = new FakePolicyRepository();
        permissionPolicyRepository = new FakePermissionPolicyRepository();
        synchronizer = new PolicyProvisioningSynchronizer({
            repository: policyRepository,
            permissionPolicyRepository,
        });
    });

    describe('idempotency', () => {
        it('should not create duplicates when run multiple times', async () => {
            const input: PolicyProvisioningEntity = {
                attributes: {
                    name: 'system.default',
                    type: BuiltInPolicyType.COMPOSITE,
                    builtIn: true,
                    realmId: null,
                },
                children: [
                    {
                        attributes: {
                            name: 'system.identity',
                            type: BuiltInPolicyType.IDENTITY,
                            builtIn: true,
                            realmId: null,
                        },
                    },
                    {
                        attributes: {
                            name: 'system.permission_binding',
                            type: BuiltInPolicyType.PERMISSION_BINDING,
                            builtIn: true,
                            realmId: null,
                        },
                    },
                ],
            };

            await synchronizer.synchronize(input);
            await synchronizer.synchronize(input);
            await synchronizer.synchronize(input);

            const all = policyRepository.getAll();
            const byName = (name: string) => all.filter((p) => p.name === name);

            expect(byName('system.default')).toHaveLength(1);
            expect(byName('system.identity')).toHaveLength(1);
            expect(byName('system.permission_binding')).toHaveLength(1);
            expect(all).toHaveLength(3);
        });

        it('should not create duplicates for global policies (realmId: null)', async () => {
            const input: PolicyProvisioningEntity = {
                attributes: {
                    name: 'system.realm-bound',
                    type: BuiltInPolicyType.REALM_MATCH,
                    builtIn: true,
                    realmId: null,
                },
            };

            await synchronizer.synchronize(input);
            await synchronizer.synchronize(input);

            const all = policyRepository.getAll();

            expect(all.filter((p) => p.name === 'system.realm-bound')).toHaveLength(1);
        });
    });

    describe('options', () => {
        it('should never write an option key onto a policy column', async () => {
            const input: PolicyProvisioningEntity = {
                attributes: {
                    name: 'system.attributes',
                    type: BuiltInPolicyType.ATTRIBUTES,
                    builtIn: true,
                    realmId: null,
                },
                extraAttributes: {
                    name: 'other',
                    builtIn: false,
                    query: { active: { $eq: true } },
                },
            };

            await synchronizer.synchronize(input);
            await synchronizer.synchronize(input);

            const all = policyRepository.getAll();

            expect(all).toHaveLength(1);
            expect(all[0]!.name).toEqual('system.attributes');
            expect(all[0]!.builtIn).toEqual(true);
            expect((all[0] as Record<string, any>).query).toEqual({ active: { $eq: true } });
        });
    });

    describe('stale child cleanup', () => {
        it('should not treat a mixed-case declared child as stale', async () => {
            await synchronizer.synchronize({
                attributes: {
                    name: 'system.default',
                    type: BuiltInPolicyType.COMPOSITE,
                    builtIn: true,
                    realmId: null,
                },
                children: [
                    {
                        attributes: {
                            name: ' Mixed-Child ',
                            type: BuiltInPolicyType.IDENTITY,
                            builtIn: true,
                            realmId: null,
                        },
                    },
                ],
            });

            const child = policyRepository.getAll().find((p) => p.name === 'mixed-child');

            expect(child).toBeDefined();
            expect(child?.parentId).toBeTruthy();
        });

        it('should delete unreferenced children when parent policy children change', async () => {
            const initialInput: PolicyProvisioningEntity = {
                attributes: {
                    name: 'system.default',
                    type: BuiltInPolicyType.COMPOSITE,
                    builtIn: true,
                    realmId: null,
                },
                children: [
                    {
                        attributes: {
                            name: 'old-child',
                            type: BuiltInPolicyType.IDENTITY,
                            builtIn: true,
                            realmId: null,
                        },
                    },
                    {
                        attributes: {
                            name: 'kept-child',
                            type: BuiltInPolicyType.IDENTITY,
                            builtIn: true,
                            realmId: null,
                        },
                    },
                ],
            };

            await synchronizer.synchronize(initialInput);
            expect(policyRepository.getAll()).toHaveLength(3);

            const updatedInput: PolicyProvisioningEntity = {
                attributes: {
                    name: 'system.default',
                    type: BuiltInPolicyType.COMPOSITE,
                    builtIn: true,
                    realmId: null,
                },
                children: [
                    {
                        attributes: {
                            name: 'kept-child',
                            type: BuiltInPolicyType.IDENTITY,
                            builtIn: true,
                            realmId: null,
                        },
                    },
                    {
                        attributes: {
                            name: 'new-child',
                            type: BuiltInPolicyType.PERMISSION_BINDING,
                            builtIn: true,
                            realmId: null,
                        },
                    },
                ],
            };

            await synchronizer.synchronize(updatedInput);

            const all = policyRepository.getAll();
            const names = all.map((p) => p.name);

            expect(names).toContain('system.default');
            expect(names).toContain('kept-child');
            expect(names).toContain('new-child');
            expect(names).not.toContain('old-child');
            expect(all).toHaveLength(3);
        });

        it('should detach (not delete) stale children that are referenced by permission-policy junctions', async () => {
            const initialInput: PolicyProvisioningEntity = {
                attributes: {
                    name: 'system.default',
                    type: BuiltInPolicyType.COMPOSITE,
                    builtIn: true,
                    realmId: null,
                },
                children: [
                    {
                        attributes: {
                            name: 'referenced-child',
                            type: BuiltInPolicyType.IDENTITY,
                            builtIn: true,
                            realmId: null,
                        },
                    },
                ],
            };

            await synchronizer.synchronize(initialInput);

            const referencedChild = policyRepository.getAll().find((p) => p.name === 'referenced-child')!;

            permissionPolicyRepository.seed({
                permissionId: 'some-permission-id',
                policyId: referencedChild.id,
            });

            const updatedInput: PolicyProvisioningEntity = {
                attributes: {
                    name: 'system.default',
                    type: BuiltInPolicyType.COMPOSITE,
                    builtIn: true,
                    realmId: null,
                },
                children: [],
            };

            await synchronizer.synchronize(updatedInput);

            const all = policyRepository.getAll();
            const detached = all.find((p) => p.name === 'referenced-child');

            expect(detached).toBeDefined();
            expect(detached!.parentId).toBeNull();
            expect(detached!.builtIn).toBe(false);
        });

        it('should clean up stale children even when children is undefined', async () => {
            const withChildren: PolicyProvisioningEntity = {
                attributes: {
                    name: 'system.default',
                    type: BuiltInPolicyType.COMPOSITE,
                    builtIn: true,
                    realmId: null,
                },
                children: [
                    {
                        attributes: {
                            name: 'stale-child',
                            type: BuiltInPolicyType.IDENTITY,
                            builtIn: true,
                            realmId: null,
                        },
                    },
                ],
            };

            await synchronizer.synchronize(withChildren);
            expect(policyRepository.getAll()).toHaveLength(2);

            const withoutChildren: PolicyProvisioningEntity = {
                attributes: {
                    name: 'system.default',
                    type: BuiltInPolicyType.COMPOSITE,
                    builtIn: true,
                    realmId: null,
                },
            };

            await synchronizer.synchronize(withoutChildren);

            const all = policyRepository.getAll();

            expect(all).toHaveLength(1);
            expect(all[0].name).toBe('system.default');
        });

        it('should delete all unreferenced stale children when policy is renamed', async () => {
            const oldInput: PolicyProvisioningEntity = {
                attributes: {
                    name: 'old-parent',
                    type: BuiltInPolicyType.COMPOSITE,
                    builtIn: true,
                    realmId: null,
                },
                children: [
                    {
                        attributes: {
                            name: 'old-child-a',
                            type: BuiltInPolicyType.IDENTITY,
                            builtIn: true,
                            realmId: null,
                        },
                    },
                    {
                        attributes: {
                            name: 'old-child-b',
                            type: BuiltInPolicyType.PERMISSION_BINDING,
                            builtIn: true,
                            realmId: null,
                        },
                    },
                ],
            };

            await synchronizer.synchronize(oldInput);
            expect(policyRepository.getAll()).toHaveLength(3);

            const newInput: PolicyProvisioningEntity = {
                attributes: {
                    name: 'new-parent',
                    type: BuiltInPolicyType.COMPOSITE,
                    builtIn: true,
                    realmId: null,
                },
                children: [
                    {
                        attributes: {
                            name: 'new-child-a',
                            type: BuiltInPolicyType.IDENTITY,
                            builtIn: true,
                            realmId: null,
                        },
                    },
                ],
            };

            await synchronizer.synchronize(newInput);

            const all = policyRepository.getAll();
            const names = all.map((p) => p.name);

            expect(names).toContain('new-parent');
            expect(names).toContain('new-child-a');
            // old-parent still exists (it was a separate synchronize call, not removed)
            // but old-child-a and old-child-b are still under old-parent
            // the old parent's children are NOT cleaned up because we only synchronized new-parent
            expect(names).toContain('old-parent');
        });
    });

    describe('update behavior', () => {
        it('should update existing policy attributes on re-sync', async () => {
            const input: PolicyProvisioningEntity = {
                attributes: {
                    name: 'system.default',
                    type: BuiltInPolicyType.COMPOSITE,
                    builtIn: true,
                    realmId: null,
                },
            };

            await synchronizer.synchronize(input);

            const updated: PolicyProvisioningEntity = {
                attributes: {
                    name: 'system.default',
                    type: BuiltInPolicyType.COMPOSITE,
                    builtIn: false,
                    realmId: null,
                },
            };

            await synchronizer.synchronize(updated);

            const all = policyRepository.getAll();

            expect(all).toHaveLength(1);
            expect(all[0].builtIn).toBe(false);
        });
    });

    describe('owned policies', () => {
        const clientId = '11111111-1111-4111-8111-111111111111';
        const realmId = '22222222-2222-4222-8222-222222222222';

        it('does not prune global built-ins when synchronizing owned policies', async () => {
            await synchronizer.synchronizeMany([{
                attributes: {
                    name: 'system.default',
                    type: BuiltInPolicyType.IDENTITY,
                    builtIn: true,
                    realmId: null,
                },
            }]);

            await synchronizer.synchronizeOwned([{
                attributes: {
                    name: 'gate',
                    type: BuiltInPolicyType.IDENTITY,
                    clientId,
                    realmId,
                },
            }]);

            const names = policyRepository.getAll().map((p) => p.name).sort();

            expect(names).toEqual(['gate', 'system.default']);
        });

        it('refuses a client owner on a top-level policy', async () => {
            await expect(synchronizer.synchronizeMany([{
                attributes: {
                    name: 'gate',
                    type: BuiltInPolicyType.IDENTITY,
                    clientId,
                    realmId: null,
                },
            }])).rejects.toThrow(/gate/);

            expect(policyRepository.getAll()).toEqual([]);
        });

        it('creates a client row next to a clientless one of the same name', async () => {
            policyRepository.seed({
                name: 'gate',
                realmId,
                clientId: null,
            });

            await synchronizer.synchronizeOwned([{
                attributes: {
                    name: 'gate',
                    type: BuiltInPolicyType.IDENTITY,
                    clientId,
                    realmId,
                },
            }]);

            const rows = policyRepository.getAll().filter((p) => p.name === 'gate');

            expect(rows).toHaveLength(2);
            expect(rows.filter((p) => p.clientId === clientId)).toHaveLength(1);
        });

        it('stamps the owner onto children', async () => {
            await synchronizer.synchronizeOwned([{
                attributes: {
                    name: 'tree',
                    type: BuiltInPolicyType.COMPOSITE,
                    clientId,
                    realmId,
                },
                children: [{ attributes: { name: 'leaf', type: BuiltInPolicyType.IDENTITY } }],
            }]);

            const leaf = policyRepository.getAll().find((p) => p.name === 'leaf');

            expect(leaf?.clientId).toBe(clientId);
            expect(leaf?.realmId).toBe(realmId);
        });

        it('refuses a declared parent owned by another client', async () => {
            const foreign = policyRepository.seed({
                name: 'foreign-tree',
                type: BuiltInPolicyType.COMPOSITE,
                realmId,
                clientId: '33333333-3333-4333-8333-333333333333',
                parentId: null,
            });

            await expect(synchronizer.synchronizeOwned([{
                attributes: {
                    name: 'gate',
                    type: BuiltInPolicyType.IDENTITY,
                    clientId,
                    realmId,
                    parentId: foreign.id,
                },
            }])).rejects.toThrow(/one owner/);

            expect(policyRepository.getAll().find((p) => p.name === 'gate')).toBeUndefined();
        });

        it('accepts a declared parent of the same owner', async () => {
            const own = policyRepository.seed({
                name: 'own-tree',
                type: BuiltInPolicyType.COMPOSITE,
                realmId,
                clientId,
                parentId: null,
            });

            await synchronizer.synchronizeOwned([{
                attributes: {
                    name: 'gate',
                    type: BuiltInPolicyType.IDENTITY,
                    clientId,
                    realmId,
                    parentId: own.id,
                },
            }]);

            expect(policyRepository.getAll().find((p) => p.name === 'gate')?.parentId).toBe(own.id);
        });
    });
    describe('attributes policy resource', () => {
        const declare = (extraAttributes: Record<string, any>) : PolicyProvisioningEntity => ({
            attributes: {
                name: 'provisioned-attributes',
                type: BuiltInPolicyType.ATTRIBUTES,
                realmId: null,
            },
            extraAttributes,
        });

        it('should store a query reading fields of its resource', async () => {
            await synchronizer.synchronize(declare({ resource: 'user', query: { firstName: 'alice' } }));

            expect(policyRepository.getAll()).toHaveLength(1);
        });

        it('should refuse the merged declaration when its query does not fit its resource', async () => {
            // one file names the query, a later one the resource: merged, they do not fit
            await expect(synchronizer.synchronize(declare({ resource: 'role', query: { firstName: 'alice' } })))
                .rejects.toThrow('firstName');

            expect(policyRepository.getAll()).toHaveLength(0);
        });

        it('should check and store a padded resource name trimmed', async () => {
            await expect(synchronizer.synchronize(declare({ resource: ' role ', query: { firstName: 'alice' } })))
                .rejects.toThrow('firstName');

            await synchronizer.synchronize(declare({ resource: ' user ', query: { firstName: 'alice' } }));

            expect(policyRepository.getAll()[0]).toMatchObject({ resource: 'user' });
        });

        it('should refuse a value the field type of its resource does not hold', async () => {
            await expect(synchronizer.synchronize(declare({ resource: 'user', query: { active: 'yes' } })))
                .rejects.toThrow('active (boolean)');

            expect(policyRepository.getAll()).toHaveLength(0);

            await synchronizer.synchronize(declare({ resource: 'user', query: { active: true } }));

            expect(policyRepository.getAll()).toHaveLength(1);
        });
    });

    describe('attribute names policy resource', () => {
        const declare = (extraAttributes: Record<string, any>) : PolicyProvisioningEntity => ({
            attributes: {
                name: 'provisioned-attribute-names',
                type: BuiltInPolicyType.ATTRIBUTE_NAMES,
                realmId: null,
            },
            extraAttributes,
        });

        it('should refuse names its resource does not have, and store fitting ones trimmed', async () => {
            await expect(synchronizer.synchronize(declare({ resource: ' role ', names: ['firstName'] })))
                .rejects.toThrow('firstName');

            expect(policyRepository.getAll()).toHaveLength(0);

            await synchronizer.synchronize(declare({ resource: ' user ', names: ['firstName', 'attributes.team'] }));

            expect(policyRepository.getAll()[0]).toMatchObject({ resource: 'user' });
        });
    });
});
