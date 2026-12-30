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
