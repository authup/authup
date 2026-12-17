/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import type { IProvisioningSynchronizer, ProvisioningSynchronizeContext } from '../../../../../src/core/provisioning/index.ts';
import type { TrustAnchorProvisioningEntity } from '../../../../../src/core/provisioning/entities/trust-anchor/index.ts';
import { RealmProvisioningSynchronizer } from '../../../../../src/core/provisioning/synchronizer/realm/module.ts';
import { FakeRealmRepository } from '../../entities/realm/fake-repository.ts';

type Named = { attributes: { name?: string } };

/**
 * A synchronizer that queues one binding per entry on the context it is
 * handed, as the client, role and user synchronizers do.
 */
function createDeferring<T extends Named>(order: string[], failing?: string): IProvisioningSynchronizer<T> {
    const synchronize = async (input: T, context?: ProvisioningSynchronizeContext) => {
        context?.defer(async () => {
            if (input.attributes.name === failing) {
                throw new Error(`binding ${failing} failed`);
            }

            order.push(input.attributes.name as string);
        });

        return input;
    };

    return {
        synchronize,
        synchronizeMany: async (inputs, context) => {
            for (const input of inputs) {
                await synchronize(input, context);
            }

            return inputs;
        },
    };
}

function createPassthrough<T>(): IProvisioningSynchronizer<T> {
    return {
        synchronize: async (input) => input,
        synchronizeMany: async (inputs) => inputs,
    };
}

describe('core/provisioning/synchronizer/realm', () => {
    it('should run every binding after the entities and fail with the first error', async () => {
        const bound: string[] = [];

        const synchronizer = new RealmProvisioningSynchronizer({
            repository: new FakeRealmRepository(),
            clientSynchronizer: createDeferring(bound, 'first-client'),
            roleSynchronizer: createDeferring(bound),
            userSynchronizer: createDeferring(bound, 'second-user'),
            permissionSynchronizer: createPassthrough(),
            scopeSynchronizer: createPassthrough(),
            pathSynchronizer: createPassthrough(),
            trustAnchorSynchronizer: createPassthrough(),
        });

        await expect(synchronizer.synchronize({
            attributes: { name: 'acme' },
            relations: {
                roles: [{ attributes: { name: 'ops' } }],
                clients: [
                    { attributes: { name: 'first-client' } },
                    { attributes: { name: 'second-client' } },
                ],
                users: [
                    { attributes: { name: 'first-user' } },
                    { attributes: { name: 'second-user' } },
                    { attributes: { name: 'third-user' } },
                ],
            },
        })).rejects.toThrow('binding first-client failed');

        expect(bound).toEqual([
            'ops',
            'second-client',
            'first-user',
            'third-user',
        ]);
    });

    it('should run the bindings queued before an entity that fails to save', async () => {
        const bound: string[] = [];
        const failingUsers: IProvisioningSynchronizer<Named> = {
            synchronize: async () => {
                throw new Error('user save failed');
            },
            synchronizeMany: async () => {
                throw new Error('user save failed');
            },
        };

        const synchronizer = new RealmProvisioningSynchronizer({
            repository: new FakeRealmRepository(),
            clientSynchronizer: createDeferring(bound),
            roleSynchronizer: createDeferring(bound),
            userSynchronizer: failingUsers,
            permissionSynchronizer: createPassthrough(),
            scopeSynchronizer: createPassthrough(),
            pathSynchronizer: createPassthrough(),
            trustAnchorSynchronizer: createPassthrough(),
        });

        await expect(synchronizer.synchronize({
            attributes: { name: 'acme' },
            relations: {
                roles: [{ attributes: { name: 'ops' } }],
                clients: [{ attributes: { name: 'first-client' } }],
                users: [{ attributes: { name: 'first-user' } }],
            },
        })).rejects.toThrow('user save failed');

        expect(bound).toEqual(['ops', 'first-client']);
    });

    describe('trust anchors', () => {
        const order: string[] = [];
        const realms = new Set<string | undefined>();

        function createAnchors(failing?: string): IProvisioningSynchronizer<TrustAnchorProvisioningEntity> {
            const synchronize = async (input: TrustAnchorProvisioningEntity) => {
                realms.add(input.attributes.realmId);
                order.push(input.attributes.name!);

                if (input.attributes.name === failing) {
                    throw new Error(`${failing} is in use`);
                }

                return input;
            };

            return {
                synchronize,
                synchronizeMany: async (inputs, context) => {
                    const run = async () => {
                        for (const input of inputs) {
                            await synchronize(input);
                        }
                    };

                    if (context) {
                        context.finalize(run);
                    } else {
                        await run();
                    }

                    return inputs;
                },
            };
        }

        function run(options: {
            failingBinding?: string,
            failingAnchor?: string,
            userSynchronizer?: IProvisioningSynchronizer<Named>
        } = {}) {
            order.length = 0;
            realms.clear();

            return new RealmProvisioningSynchronizer({
                repository: new FakeRealmRepository(),
                clientSynchronizer: createDeferring(order, options.failingBinding),
                roleSynchronizer: createPassthrough(),
                userSynchronizer: options.userSynchronizer ?? createPassthrough(),
                permissionSynchronizer: createPassthrough(),
                scopeSynchronizer: createPassthrough(),
                pathSynchronizer: createPassthrough(),
                trustAnchorSynchronizer: createAnchors(options.failingAnchor),
            }).synchronize({
                attributes: { name: 'acme' },
                relations: {
                    trustAnchors: [
                        { strategy: { type: 'absent' }, attributes: { name: 'old-ca' } },
                        { strategy: { type: 'absent' }, attributes: { name: 'older-ca' } },
                        { attributes: { name: 'new-ca' } },
                    ],
                    clients: [
                        { attributes: { name: 'etl-job' } },
                        { attributes: { name: 'backup-job' } },
                    ],
                    users: [{ attributes: { name: 'first-user' } }],
                },
            });
        }

        it('should run before the clients, and the absent ones after every binding', async () => {
            await run();

            expect(order).toEqual(['new-ca', 'etl-job', 'backup-job', 'old-ca', 'older-ca']);
            expect([...realms]).toEqual([expect.any(String)]);
        });

        it('should run what a binding leaves to the final step before removing an anchor, and nothing of it after a failure', async () => {
            const userSynchronizer: IProvisioningSynchronizer<Named> = {
                synchronize: async (input) => input,
                synchronizeMany: async (inputs, context) => {
                    context!.defer(async () => {
                        context!.finalize(async () => {
                            order.push('final');
                        });
                    });

                    return inputs;
                },
            };

            await run({ userSynchronizer });

            expect(order).toEqual(['new-ca', 'etl-job', 'backup-job', 'final', 'old-ca', 'older-ca']);

            await expect(run({ userSynchronizer, failingBinding: 'etl-job' })).rejects.toThrow();

            expect(order).toEqual(['new-ca', 'backup-job']);
        });

        it('should keep the absent ones when a binding fails', async () => {
            await expect(run({ failingBinding: 'etl-job' })).rejects.toThrow('binding etl-job failed');

            expect(order).toEqual(['new-ca', 'backup-job']);
        });

        it('should keep the absent ones when an entity fails', async () => {
            const fail = async () => {
                throw new Error('user save failed');
            };

            await expect(run({ userSynchronizer: { synchronize: fail, synchronizeMany: fail } })).rejects.toThrow('user save failed');

            expect(order).toEqual(['new-ca', 'etl-job', 'backup-job']);
        });

        it('should stop removing at the first anchor that can not be removed', async () => {
            await expect(run({ failingAnchor: 'old-ca' })).rejects.toThrow('old-ca is in use');

            expect(order).toEqual(['new-ca', 'etl-job', 'backup-job', 'old-ca']);
        });
    });

    it('synchronizes realm policies as clientless realm rows', async () => {
        const seen: any[] = [];

        const synchronizer = new RealmProvisioningSynchronizer({
            repository: new FakeRealmRepository(),
            clientSynchronizer: createPassthrough(),
            roleSynchronizer: createPassthrough(),
            userSynchronizer: createPassthrough(),
            permissionSynchronizer: createPassthrough(),
            scopeSynchronizer: createPassthrough(),
            pathSynchronizer: createPassthrough(),
            trustAnchorSynchronizer: createPassthrough(),
            policySynchronizer: {
                synchronizeOwned: async (inputs) => {
                    seen.push(...inputs);

                    return inputs;
                },
            },
        });

        const output = await synchronizer.synchronize({
            attributes: { name: 'acme' },
            relations: { policies: [{ attributes: { name: 'gate', type: 'identity' } }] },
        });

        expect(seen).toHaveLength(1);
        expect(seen[0].attributes.name).toBe('gate');
        expect(seen[0].attributes.realmId).toBe(output.attributes.id);
        expect(seen[0].attributes.clientId).toBeNull();
    });
});
