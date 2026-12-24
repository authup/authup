/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { readFileSync } from 'node:fs';
import type { Client, Realm, TrustAnchor } from '@authup/core-kit';
import { isEntityConflictError, isValidationError } from '@authup/errors';
import { createNoopLogger } from '@authup/server-kit';
import { isClientError } from 'hapic';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import {
    ClientCertificateIdentityEntity,
    ClientCertificateIdentityRepositoryAdapter,
    DatabaseInjectionKey,
    TrustAnchorRepositoryAdapter,
} from '../../../../../src/index.ts';
import { ProvisioningEntityStrategyType } from '../../../../../src/core/provisioning/strategy/index.ts';
import { ClientCertificateIdentityProvisioningSynchronizer } from '../../../../../src/core/provisioning/synchronizer/client-certificate-identity/index.ts';
import { TrustAnchorProvisioningSynchronizer } from '../../../../../src/core/provisioning/synchronizer/trust-anchor/index.ts';
import { createTestApplication } from '../../../../app/index.ts';
import { createFakeClient, createFakeRealm } from '../../../../utils/index.ts';

const CA_PEM = readFileSync(new URL('../../../../data/certificates/certificate.pem', import.meta.url), 'utf8');

const ROUNDS = 40;
const CREATES_PER_ROUND = 3;

// sqlite runs the transaction seam as an unlocked passthrough.
const rowLockable = ['mysql', 'postgres'].includes(process.env.DB_TYPE ?? '');

describe.skipIf(!rowLockable)('http/controllers/trust-anchor (concurrency)', () => {
    const suite = createTestApplication();

    let realm: Realm;
    let client: Client;

    async function createTrustAnchor(name: string): Promise<TrustAnchor> {
        const { data } = await suite.client.trustAnchor.create({
            name,
            certificate: CA_PEM,
            realmId: realm.id,
        });

        return data;
    }

    function createIdentity(anchor: TrustAnchor, value: string) {
        return suite.client.clientCertificateIdentity.create({
            clientId: client.id,
            trustAnchorId: anchor.id,
            type: 'subject',
            value,
        });
    }

    function readStatus(error: unknown): number | undefined {
        return isClientError(error) ? error.response?.status : undefined;
    }

    beforeAll(async () => {
        await suite.setup();

        realm = (await suite.client.realm.create(createFakeRealm())).data;
        client = (await suite.client.client.create(createFakeClient({ realmId: realm.id }))).data;
    });

    afterAll(async () => {
        await suite.teardown();
    });

    async function delay(ms: number): Promise<void> {
        await new Promise((resolve) => {
            setTimeout(resolve, ms);
        });
    }

    /**
     * A synchronizer is faster than a request, so it starts between the
     * beginning and well after the end of one.
     */
    async function measure(request: () => Promise<unknown>): Promise<number> {
        const start = performance.now();

        await request();

        return performance.now() - start;
    }

    it('should never delete an anchor together with an identity created at the same time', async () => {
        for (let round = 0; round < ROUNDS; round++) {
            const anchor = await createTrustAnchor(`race-${round}`);

            const deletion = delay(round % 10).then(() => suite.client.trustAnchor.delete(anchor.id));

            const [deleted, ...created] = await Promise.allSettled([
                deletion,
                ...Array.from({ length: CREATES_PER_ROUND }, (_, index) => createIdentity(anchor, `CN=etl-${round}-${index}`)),
            ]);

            for (const result of created) {
                if (result.status === 'fulfilled') {
                    expect(deleted.status).toEqual('rejected');
                    await expect(suite.client.clientCertificateIdentity.getOne(result.value.data.id)).resolves.toBeDefined();
                } else {
                    expect([400, 404], String(result.reason)).toContain(readStatus(result.reason));
                }
            }

            if (deleted.status === 'rejected') {
                expect(readStatus(deleted.reason), String(deleted.reason)).toEqual(409);
            }
        }
    }, 120_000);

    it('should never provision an anchor away together with an identity a request creates', async () => {
        const synchronizer = new TrustAnchorProvisioningSynchronizer({
            repository: new TrustAnchorRepositoryAdapter(suite.dataSource),
            eventService: suite.container.resolve(DatabaseInjectionKey.EventService),
            logger: createNoopLogger(),
        });
        const unused = await createTrustAnchor('absent-duration');
        const duration = await measure(() => createIdentity(unused, 'CN=absent-duration'));

        for (let round = 0; round < ROUNDS; round++) {
            const anchor = await createTrustAnchor(`absent-${round}`);

            const [removed, ...created] = await Promise.allSettled([
                delay(duration * ((round % 10) / 4)).then(() => synchronizer.synchronize({
                    strategy: { type: ProvisioningEntityStrategyType.ABSENT },
                    attributes: {
                        name: anchor.name,
                        realmId: realm.id,
                        realm,
                    },
                })),
                ...Array.from({ length: CREATES_PER_ROUND }, (_, index) => createIdentity(anchor, `CN=absent-${round}-${index}`)),
            ]);

            for (const result of created) {
                if (result.status === 'fulfilled') {
                    expect(removed.status).toEqual('rejected');
                    await expect(suite.client.clientCertificateIdentity.getOne(result.value.data.id)).resolves.toBeDefined();
                } else {
                    expect([400, 404], String(result.reason)).toContain(readStatus(result.reason));
                }
            }

            if (removed.status === 'rejected') {
                expect(isEntityConflictError(removed.reason), String(removed.reason)).toBe(true);
                expect(removed.reason.message).toContain(anchor.name);
            }
        }
    }, 120_000);

    it('should never provision an identity below an anchor a request deletes', async () => {
        const repository = new ClientCertificateIdentityRepositoryAdapter(
            suite.dataSource.getRepository(ClientCertificateIdentityEntity),
        );
        const synchronizer = new ClientCertificateIdentityProvisioningSynchronizer({
            repository,
            trustAnchorRepository: new TrustAnchorRepositoryAdapter(suite.dataSource),
        });
        const unused = await createTrustAnchor('declared-duration');
        const duration = await measure(() => suite.client.trustAnchor.delete(unused.id));

        for (let round = 0; round < ROUNDS; round++) {
            const anchor = await createTrustAnchor(`declared-${round}`);

            const [deleted, added] = await Promise.allSettled([
                suite.client.trustAnchor.delete(anchor.id),
                delay(duration * ((round % 10) / 4)).then(() => synchronizer.synchronize({
                    attributes: {
                        trustAnchor: anchor.name,
                        type: 'subject',
                        value: `CN=declared-${round}`,
                        client,
                        realm,
                    },
                })),
            ]);

            if (added.status === 'fulfilled') {
                expect(deleted.status).toEqual('rejected');
                await expect(repository.findManyBy({ trustAnchorId: anchor.id })).resolves.toHaveLength(1);
            } else {
                expect(isValidationError(added.reason), String(added.reason)).toBe(true);
                expect(added.reason.message).toContain(anchor.name);
            }

            if (deleted.status === 'rejected') {
                expect(readStatus(deleted.reason), String(deleted.reason)).toEqual(409);
            }
        }
    }, 120_000);

    // Each order forced by a transaction held open, which a correct
    // implementation passes however late the other side arrives.
    describe('with the other side holding the lock', () => {
        function provisionIdentity(anchor: TrustAnchor, value: string) {
            return new ClientCertificateIdentityProvisioningSynchronizer({
                repository: new ClientCertificateIdentityRepositoryAdapter(
                    suite.dataSource.getRepository(ClientCertificateIdentityEntity),
                ),
                trustAnchorRepository: new TrustAnchorRepositoryAdapter(suite.dataSource),
            }).synchronize({
                attributes: {
                    trustAnchor: anchor.name,
                    type: 'subject',
                    value,
                    client,
                    realm,
                },
            });
        }

        function provisionRemoval(anchor: TrustAnchor) {
            return new TrustAnchorProvisioningSynchronizer({
                repository: new TrustAnchorRepositoryAdapter(suite.dataSource),
                eventService: suite.container.resolve(DatabaseInjectionKey.EventService),
                logger: createNoopLogger(),
            }).synchronize({
                strategy: { type: ProvisioningEntityStrategyType.ABSENT },
                attributes: {
                    name: anchor.name,
                    realmId: realm.id,
                    realm,
                },
            });
        }

        function isRefusedAsMissing(error: unknown, anchor: TrustAnchor): boolean {
            return [400, 404].includes(readStatus(error)!) ||
                (isValidationError(error) && error.message.includes(anchor.name));
        }

        function isRefusedAsUsed(error: unknown, anchor: TrustAnchor): boolean {
            return readStatus(error) === 409 ||
                (isEntityConflictError(error) && error.message.includes(anchor.name));
        }

        it.each([
            ['a request', createIdentity],
            ['provisioning', provisionIdentity],
        ])('should refuse an identity of %s once a delete has counted the uses', async (label, add) => {
            const anchor = await createTrustAnchor(`counted-${label.replace(' ', '-')}`);

            let pending: Promise<[PromiseSettledResult<unknown>]>;

            await new TrustAnchorRepositoryAdapter(suite.dataSource).transaction(async (repository) => {
                const current = await repository.findOneBy({ id: anchor.id });

                await expect(repository.countUses(anchor.id)).resolves.toEqual(0);

                pending = Promise.allSettled([add(anchor, 'CN=counted')]);

                await delay(300);
                await repository.remove(current!);
            }, { lock: 'write-non-key' });

            const [result] = await pending!;

            expect(result.status).toEqual('rejected');

            const { reason } = result as PromiseRejectedResult;

            expect(isRefusedAsMissing(reason, anchor), String(reason)).toBe(true);
        });

        it.each([
            ['a request', (anchor: TrustAnchor) => suite.client.trustAnchor.delete(anchor.id)],
            ['provisioning', provisionRemoval],
        ])('should refuse a removal of %s once an identity is written', async (label, remove) => {
            const anchor = await createTrustAnchor(`written-${label.replace(' ', '-')}`);
            const identityRepository = new ClientCertificateIdentityRepositoryAdapter(
                suite.dataSource.getRepository(ClientCertificateIdentityEntity),
            );

            let pending: Promise<[PromiseSettledResult<unknown>]>;

            await identityRepository.transaction(async (repository) => {
                await expect(repository.lockTrustAnchor(anchor.id)).resolves.toMatchObject({ id: anchor.id });
                await repository.save(repository.create({
                    clientId: client.id,
                    trustAnchorId: anchor.id,
                    type: 'subject',
                    value: 'CN=written',
                    realmId: realm.id,
                }));

                pending = Promise.allSettled([remove(anchor)]);

                await delay(300);
            });

            const [result] = await pending!;

            expect(result.status).toEqual('rejected');

            const { reason } = result as PromiseRejectedResult;

            expect(isRefusedAsUsed(reason, anchor), String(reason)).toBe(true);
            await expect(identityRepository.findManyBy({ trustAnchorId: anchor.id })).resolves.toHaveLength(1);
        });
    });
});
