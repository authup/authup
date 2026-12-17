/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { buildClientCertificateURI } from '@authup/core-kit';
import type { Client, Realm, TrustAnchor } from '@authup/core-kit';
import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { ClientCertificateIdentityProvisioningEntity } from '../../../../../src/core/provisioning/entities/client-certificate-identity/index.ts';
import { ProvisioningEntityStrategyType } from '../../../../../src/core/provisioning/strategy/index.ts';
import type { ProvisioningSynchronizeContext } from '../../../../../src/core/provisioning/types.ts';
import { ClientCertificateIdentityProvisioningSynchronizer } from '../../../../../src/core/provisioning/synchronizer/client-certificate-identity/index.ts';
import { FakeClientCertificateIdentityRepository } from '../../entities/client-certificate-identity/fake-repository.ts';
import { FakeTrustAnchorRepository } from '../../entities/trust-anchor/fake-repository.ts';

describe('core/provisioning/synchronizer/client-certificate-identity', () => {
    const realm = { id: randomUUID(), name: 'acme' } as Realm;
    const client = {
        id: randomUUID(),
        name: 'etl-job',
        realmId: realm.id,
    } as Client;

    let anchor: TrustAnchor;
    let repository: FakeClientCertificateIdentityRepository;
    let trustAnchorRepository: FakeTrustAnchorRepository;
    let synchronizer: ClientCertificateIdentityProvisioningSynchronizer;

    beforeEach(() => {
        repository = new FakeClientCertificateIdentityRepository();
        trustAnchorRepository = new FakeTrustAnchorRepository();
        anchor = trustAnchorRepository.seed({ name: 'partner-ca', realmId: realm.id });
        synchronizer = new ClientCertificateIdentityProvisioningSynchronizer({ repository, trustAnchorRepository });
    });

    function buildInput(
        attributes: Partial<ClientCertificateIdentityProvisioningEntity['attributes']> = {},
        type?: `${ProvisioningEntityStrategyType}`,
    ): ClientCertificateIdentityProvisioningEntity {
        return {
            ...(type ? { strategy: { type } } : {}),
            attributes: {
                trustAnchor: 'partner-ca',
                type: 'subject',
                value: 'CN=etl, O=Example',
                client,
                realm,
                ...attributes,
            },
        };
    }

    it('should store the canonical subject with the client, its realm and the anchor', async () => {
        await synchronizer.synchronize(buildInput({ trustAnchor: ' Partner-CA ', value: 'cn=etl,O=Example' }));

        expect(repository.getAll()).toEqual([expect.objectContaining({
            clientId: client.id,
            realmId: realm.id,
            trustAnchorId: anchor.id,
            type: 'subject',
            value: 'CN=etl, O=Example',
        })]);
    });

    it.each([
        undefined,
        ProvisioningEntityStrategyType.MERGE,
        ProvisioningEntityStrategyType.REPLACE,
    ])('should leave an existing identity alone (%s)', async (type) => {
        await synchronizer.synchronize(buildInput());

        const before = repository.getAll();

        await synchronizer.synchronize(buildInput({ value: 'CN=etl,O=Example' }, type));

        expect(repository.getAll()).toEqual(before);
    });

    it('should remove an identity declared absent and only that one', async () => {
        await synchronizer.synchronize(buildInput());
        await synchronizer.synchronize(buildInput({ value: 'CN=backup' }));
        await synchronizer.synchronize(buildInput({ value: 'CN=etl,O=Example' }, ProvisioningEntityStrategyType.ABSENT));

        expect(repository.getAll().map((row) => row.value)).toEqual(['CN=backup']);
        await expect(synchronizer.synchronize(buildInput({}, ProvisioningEntityStrategyType.ABSENT))).resolves.toBeDefined();
        expect(repository.getAll().map((row) => row.value)).toEqual(['CN=backup']);
    });

    it('should remove nothing when two clients wait for one value', async () => {
        const second = {
            ...client, 
            id: randomUUID(), 
            name: 'second-job', 
        } as Client;
        const third = {
            ...client, 
            id: randomUUID(), 
            name: 'third-job', 
        } as Client;

        await synchronizer.synchronize(buildInput());

        const before = repository.getAll();

        await expect(synchronizer.synchronizeMany([
            buildInput({}, ProvisioningEntityStrategyType.ABSENT),
            buildInput({ client: second }),
            buildInput({ client: third }),
        ])).rejects.toThrow(/'CN=etl, O=Example'.*'partner-ca'.*'third-job'.*'acme'.*'second-job'/);
        expect(repository.getAll()).toEqual(before);
    });

    it('should move a value once when the file declares it twice for one client', async () => {
        const second = {
            ...client, 
            id: randomUUID(), 
            name: 'second-job', 
        } as Client;

        await synchronizer.synchronize(buildInput());
        await synchronizer.synchronizeMany([
            buildInput({}, ProvisioningEntityStrategyType.ABSENT),
            buildInput({}, ProvisioningEntityStrategyType.ABSENT),
            buildInput({ client: second }),
            buildInput({ client: second, value: 'CN=etl,O=Example' }),
        ]);

        expect(repository.getAll()).toEqual([expect.objectContaining({ clientId: second.id })]);
    });

    it('should tell how the final step changes the uses of each anchor', async () => {
        const second = {
            ...client, 
            id: randomUUID(), 
            name: 'second-job', 
        } as Client;
        const context: ProvisioningSynchronizeContext = {
            defer: () => {},
            finalize: () => {},
            trustAnchorUses: new Map(),
        };

        await synchronizer.synchronize(buildInput());
        await synchronizer.synchronize(buildInput({ value: 'CN=backup' }));
        await synchronizer.synchronizeMany([
            buildInput({}, ProvisioningEntityStrategyType.ABSENT),
            buildInput({}, ProvisioningEntityStrategyType.ABSENT),
            buildInput({ value: 'CN=backup' }, ProvisioningEntityStrategyType.ABSENT),
            buildInput({ client: second }),
        ], context);

        expect(context.trustAnchorUses).toEqual(new Map([[anchor.id, -1]]));
        expect(repository.getAll()).toHaveLength(2);
    });

    it('should fail on an unknown anchor and name it', async () => {
        await expect(synchronizer.synchronize(buildInput({ trustAnchor: 'other-ca' })))
            .rejects.toThrow(/'other-ca'.*'etl-job'.*'acme'/);

        expect(repository.getAll()).toHaveLength(0);
    });

    it('should name the entry whose anchor was deleted meanwhile and still add the others', async () => {
        const other = trustAnchorRepository.seed({ name: 'other-ca', realmId: realm.id });

        repository.beforeTransaction = () => {
            repository.deletedTrustAnchorIds.add(anchor.id);
        };

        await expect(synchronizer.synchronizeMany([buildInput(), buildInput({ trustAnchor: 'other-ca' })]))
            .rejects.toThrow(/'partner-ca'.*'etl-job'.*'acme'/);

        expect(repository.getAll()).toEqual([expect.objectContaining({ trustAnchorId: other.id })]);
    });

    it('should not find an anchor of another realm', async () => {
        trustAnchorRepository.seed({ name: 'foreign-ca', realmId: randomUUID() });

        await expect(synchronizer.synchronize(buildInput({ trustAnchor: 'foreign-ca' }))).rejects.toThrow(/'foreign-ca'/);
    });

    it('should have nothing to remove once the anchor is gone', async () => {
        await expect(synchronizer.synchronize(buildInput({ trustAnchor: 'other-ca' }, ProvisioningEntityStrategyType.ABSENT)))
            .resolves.toBeDefined();
    });

    it('should name the client of a subject it can not read and leave the value out', async () => {
        await expect(synchronizer.synchronize(buildInput({ value: '-----BEGIN CERTIFICATE-----' })))
            .rejects.toThrow(/^(?!.*BEGIN).*'partner-ca'.*'etl-job'.*'acme'/);
    });

    it('should neither take over nor remove the identity of another client', async () => {
        const other = repository.seed({
            clientId: randomUUID(),
            trustAnchorId: anchor.id,
            type: 'subject',
            value: 'CN=etl, O=Example',
        });

        await expect(synchronizer.synchronize(buildInput())).rejects.toThrow(/'CN=etl, O=Example'.*'etl-job'.*'acme'/);
        await synchronizer.synchronize(buildInput({}, ProvisioningEntityStrategyType.ABSENT));

        expect(repository.getAll()).toEqual([other]);
    });

    it('should remove nothing while another identity fails, and still add the valid ones', async () => {
        await synchronizer.synchronize(buildInput());

        await expect(synchronizer.synchronizeMany([
            buildInput({}, ProvisioningEntityStrategyType.ABSENT),
            buildInput({ trustAnchor: 'typo-ca' }),
            buildInput({ value: 'CN=backup' }),
        ])).rejects.toThrow(/'typo-ca'/);

        expect(repository.getAll().map((row) => row.value)).toEqual(['CN=etl, O=Example', 'CN=backup']);
    });

    it('should make way for a value that differs in letter case only', async () => {
        const stored = repository.seed({
            clientId: client.id,
            trustAnchorId: anchor.id,
            type: 'subject',
            value: 'CN=ETL, O=Example',
        });
        const occupied = vi.spyOn(repository, 'findManyBy').mockImplementation(async () => repository.getAll());

        await expect(synchronizer.synchronizeMany([
            buildInput(),
            buildInput({ value: 'CN=ETL, O=Example' }, ProvisioningEntityStrategyType.ABSENT),
            buildInput({ trustAnchor: 'typo-ca' }),
        ])).rejects.toThrow(/'typo-ca'/);
        expect(repository.getAll()).toEqual([stored]);

        await synchronizer.synchronizeMany([
            buildInput(),
            buildInput({ value: 'CN=ETL, O=Example' }, ProvisioningEntityStrategyType.ABSENT),
        ]);
        occupied.mockRestore();

        expect(repository.getAll().map((row) => row.value)).toEqual(['CN=etl, O=Example']);
    });

    it('should not act on a value a case-insensitive collation matched', async () => {
        const stored = repository.seed({
            clientId: client.id,
            trustAnchorId: anchor.id,
            type: 'subject',
            value: 'CN=ETL, O=Example',
        });

        vi.spyOn(repository, 'findManyBy').mockResolvedValue([stored]);

        await synchronizer.synchronize(buildInput({}, ProvisioningEntityStrategyType.ABSENT));

        expect(repository.getAll()).toEqual([stored]);
        await expect(synchronizer.synchronize(buildInput())).rejects.toThrow(/'CN=etl, O=Example'/);
    });

    it.each([
        ['dns', 'ETL.example.com.', 'etl.example.com'],
        ['uri', 'spiffe://example.org/Etl', 'spiffe://example.org/Etl'],
    ] as const)('should add, keep and remove a %s', async (type, value, expected) => {
        await synchronizer.synchronize(buildInput({ type, value }));
        await synchronizer.synchronize(buildInput({ type, value }));

        expect(repository.getAll()).toEqual([expect.objectContaining({ type, value: expected })]);

        await synchronizer.synchronize(buildInput({ type, value }, ProvisioningEntityStrategyType.ABSENT));

        expect(repository.getAll()).toHaveLength(0);
    });

    it('should tell one value under two types apart', async () => {
        const other = repository.seed({
            clientId: randomUUID(),
            trustAnchorId: anchor.id,
            type: 'dns',
            value: 'CN=etl, O=Example',
        });

        await synchronizer.synchronize(buildInput());

        expect(repository.getAll()).toHaveLength(2);

        await synchronizer.synchronize(buildInput({}, ProvisioningEntityStrategyType.ABSENT));

        expect(repository.getAll()).toEqual([other]);
    });

    it('should refuse the URI of another client before anything is removed', async () => {
        const uri = buildClientCertificateURI(client.id);

        await synchronizer.synchronize(buildInput());

        const before = repository.getAll();

        for (const value of [buildClientCertificateURI(randomUUID()), uri.toUpperCase()]) {
            await expect(synchronizer.synchronizeMany([
                buildInput({}, ProvisioningEntityStrategyType.ABSENT),
                buildInput({ type: 'uri', value }),
            ])).rejects.toThrow(new RegExp(`${uri}.*'partner-ca'.*'etl-job'.*'acme'`));
            expect(repository.getAll()).toEqual(before);
        }

        await synchronizer.synchronize(buildInput({ type: 'uri', value: uri }));

        expect(repository.getAll().map((row) => row.value)).toEqual(['CN=etl, O=Example', uri]);
    });
});
