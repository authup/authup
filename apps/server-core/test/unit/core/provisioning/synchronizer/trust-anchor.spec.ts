/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
    EntityType,
    EventName,
    EventScope,
} from '@authup/core-kit';
import type { Realm } from '@authup/core-kit';
import { createNoopLogger } from '@authup/server-kit';
import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { TrustAnchorProvisioningEntity } from '../../../../../src/core/provisioning/entities/trust-anchor/index.ts';
import { ProvisioningEntityStrategyType } from '../../../../../src/core/provisioning/strategy/index.ts';
import { TrustAnchorProvisioningSynchronizer } from '../../../../../src/core/provisioning/synchronizer/trust-anchor/index.ts';
import { FakeEventService } from '../../helpers/index.ts';
import { FakeTrustAnchorRepository } from '../../entities/trust-anchor/fake-repository.ts';

function readCertificate(name: string): string {
    return readFileSync(new URL(`../../../../data/certificates/${name}`, import.meta.url), 'utf8');
}

const CA_PEM = readCertificate('certificate.pem');
const OTHER_CA_PEM = readCertificate('secondary-certificate.pem');
const LEAF_PEM = readCertificate('client-direct-leaf.pem');

describe('core/provisioning/synchronizer/trust-anchor', () => {
    const realm = { id: randomUUID(), name: 'acme' } as Realm;

    let repository: FakeTrustAnchorRepository;
    let eventService: FakeEventService;
    const logger = createNoopLogger();
    let synchronizer: TrustAnchorProvisioningSynchronizer;

    beforeEach(() => {
        repository = new FakeTrustAnchorRepository();
        eventService = new FakeEventService();
        synchronizer = new TrustAnchorProvisioningSynchronizer({
            repository,
            eventService,
            logger,
        });
    });

    function buildInput(
        attributes: TrustAnchorProvisioningEntity['attributes'] = { certificate: CA_PEM },
        strategy?: TrustAnchorProvisioningEntity['strategy'],
    ): TrustAnchorProvisioningEntity {
        return {
            strategy,
            attributes: {
                name: 'partner-ca',
                realmId: realm.id,
                realm,
                ...attributes,
            },
        };
    }

    async function readFailure(input: TrustAnchorProvisioningEntity): Promise<string> {
        try {
            await synchronizer.synchronize(input);
        } catch (e) {
            return (e as Error).message;
        }

        throw new Error('The pass did not fail.');
    }

    it('should create an enabled anchor in the realm', async () => {
        await synchronizer.synchronize(buildInput({ name: ' Partner-CA ', certificate: CA_PEM }));

        expect(repository.getAll()).toEqual([expect.objectContaining({
            name: 'partner-ca',
            certificate: CA_PEM,
            enabled: true,
            realmId: realm.id,
        })]);
    });

    it('should create a disabled anchor when the file says so', async () => {
        await synchronizer.synchronize(buildInput({ certificate: CA_PEM, enabled: false }));

        expect(repository.getAll()[0]!.enabled).toBe(false);
    });

    it.each([
        ['a leaf certificate first', { certificate: `${LEAF_PEM}${CA_PEM}` }],
        ['an unreadable certificate', { certificate: '-----BEGIN CERTIFICATE-----\nTUlJ\n-----END CERTIFICATE-----' }],
        ['no certificate', {}],
    ])('should refuse creating an anchor with %s and name it', async (_label, attributes) => {
        const message = await readFailure(buildInput(attributes));

        expect(message).toMatch(/'partner-ca'.*'acme'/);
        expect(message).not.toContain('CERTIFICATE-----');
        expect(repository.getAll()).toHaveLength(0);
    });

    it('should leave an existing anchor alone by default', async () => {
        await synchronizer.synchronize(buildInput());
        await synchronizer.synchronize(buildInput({ certificate: OTHER_CA_PEM, enabled: false }));

        expect(repository.getAll()).toEqual([expect.objectContaining({ certificate: CA_PEM, enabled: true })]);
    });

    it.each([
        ProvisioningEntityStrategyType.MERGE,
        ProvisioningEntityStrategyType.REPLACE,
    ] as const)('should refuse a %s naming another certificate', async (type) => {
        await synchronizer.synchronize(buildInput());

        const message = await readFailure(buildInput({ certificate: OTHER_CA_PEM, enabled: false }, { type }));

        expect(message).toMatch(/'partner-ca'.*'acme'/);
        expect(message).not.toContain('CERTIFICATE-----');
        expect(repository.getAll()).toEqual([expect.objectContaining({ certificate: CA_PEM, enabled: true })]);
    });

    it('should refuse a chain that only starts like the stored certificate', async () => {
        await synchronizer.synchronize(buildInput());

        await readFailure(buildInput(
            { certificate: `${CA_PEM}${OTHER_CA_PEM}` },
            { type: ProvisioningEntityStrategyType.MERGE },
        ));
    });

    it('should read the same certificate with other line endings and text around it', async () => {
        await synchronizer.synchronize(buildInput());
        await synchronizer.synchronize(buildInput(
            { certificate: `# partner\r\n${CA_PEM.trim().replaceAll('\n', '\r\n')}\r\n\r\n`, enabled: false },
            { type: ProvisioningEntityStrategyType.MERGE },
        ));

        expect(repository.getAll()).toEqual([expect.objectContaining({ certificate: CA_PEM, enabled: false })]);
    });

    it('should merge only what the file names', async () => {
        await synchronizer.synchronize(buildInput({ certificate: CA_PEM, enabled: false }));
        await synchronizer.synchronize(buildInput({ certificate: CA_PEM }, { type: ProvisioningEntityStrategyType.MERGE }));

        expect(repository.getAll()[0]!.enabled).toBe(false);

        await synchronizer.synchronize(buildInput(
            { certificate: OTHER_CA_PEM, enabled: true },
            { type: ProvisioningEntityStrategyType.MERGE, attributes: ['enabled'] },
        ));

        expect(repository.getAll()).toEqual([expect.objectContaining({ certificate: CA_PEM, enabled: true })]);
    });

    it('should enable an anchor again on a replace that does not disable it', async () => {
        await synchronizer.synchronize(buildInput({ certificate: CA_PEM, enabled: false }));

        const [before] = repository.getAll();

        await synchronizer.synchronize(buildInput({ certificate: CA_PEM }, { type: ProvisioningEntityStrategyType.REPLACE }));

        expect(repository.getAll()).toEqual([expect.objectContaining({ id: before!.id, enabled: true })]);
    });

    it('should remove an unused anchor declared absent and tolerate a missing one', async () => {
        const input = () => buildInput({}, { type: ProvisioningEntityStrategyType.ABSENT });

        await synchronizer.synchronize(buildInput());
        await synchronizer.synchronize(input());

        expect(repository.getAll()).toHaveLength(0);
        await expect(synchronizer.synchronize(input())).resolves.toBeDefined();
    });

    it('should refuse removing an anchor that identities still use', async () => {
        await synchronizer.synchronize(buildInput());

        repository.uses.set(repository.getAll()[0]!.id, 1);

        const message = await readFailure(buildInput({}, { type: ProvisioningEntityStrategyType.ABSENT }));

        expect(message).toMatch(/'partner-ca'.*'acme'.*in use/);
        expect(repository.getAll()).toHaveLength(1);
    });

    it('should refuse removing an anchor an identity names since the transaction opened', async () => {
        await synchronizer.synchronize(buildInput());

        eventService.recordCalls = [];
        repository.beforeTransaction = () => {
            repository.uses.set(repository.getAll()[0]!.id, 1);
        };

        const message = await readFailure(buildInput({}, { type: ProvisioningEntityStrategyType.ABSENT }));

        expect(message).toMatch(/'partner-ca'.*'acme'.*in use/);
        expect(repository.getAll()).toHaveLength(1);
        expect(eventService.recordCalls).toEqual([]);
    });

    it('should refuse every removal before the first one when an anchor stays in use', async () => {
        const absent = { type: ProvisioningEntityStrategyType.ABSENT } as const;
        const finalize = vi.fn();

        await synchronizer.synchronize(buildInput());
        await synchronizer.synchronize(buildInput({ name: 'used-ca', certificate: CA_PEM }));

        const used = repository.getAll().find((row) => row.name === 'used-ca')!;
        const run = (change: number) => synchronizer.synchronizeMany(
            [buildInput({}, absent), buildInput({ name: 'used-ca' }, absent)],
            {
                defer: () => {}, 
                finalize, 
                trustAnchorUses: new Map([[used.id, change]]), 
            },
        );

        repository.uses.set(used.id, 3);

        await expect(run(-1)).rejects.toThrow(/'used-ca'.*in use \(2 references\)/);
        expect(finalize).not.toHaveBeenCalled();
        expect(repository.getAll()).toHaveLength(2);

        await run(-3);
        expect(finalize).toHaveBeenCalledOnce();
        expect(repository.getAll()).toHaveLength(2);
    });

    it.each([
        ProvisioningEntityStrategyType.ABSENT,
        ProvisioningEntityStrategyType.MERGE,
    ] as const)('should not apply a %s to an anchor renamed meanwhile', async (type) => {
        await synchronizer.synchronize(buildInput());

        eventService.recordCalls = [];
        repository.beforeTransaction = async () => {
            await repository.save({ ...repository.getAll()[0]!, name: 'renamed-ca' });
        };

        const message = await readFailure(buildInput({ enabled: false }, { type }));

        expect(message).toMatch(/'partner-ca'.*'acme'/);
        expect(repository.getAll()).toEqual([expect.objectContaining({ name: 'renamed-ca', enabled: true })]);
        expect(eventService.recordCalls).toEqual([]);
    });

    it('should neither fail nor record a removal a request made first', async () => {
        await synchronizer.synchronize(buildInput());

        eventService.recordCalls = [];
        repository.beforeTransaction = () => repository.remove(repository.getAll()[0]!);

        await synchronizer.synchronize(buildInput({}, { type: ProvisioningEntityStrategyType.ABSENT }));

        expect(eventService.recordCalls).toEqual([]);
    });

    it.each([
        ProvisioningEntityStrategyType.MERGE,
        ProvisioningEntityStrategyType.REPLACE,
    ] as const)('should not bring an anchor back on a %s that a request deleted meanwhile', async (type) => {
        await synchronizer.synchronize(buildInput());

        eventService.recordCalls = [];
        repository.beforeTransaction = () => repository.remove(repository.getAll()[0]!);

        const message = await readFailure(buildInput({ certificate: CA_PEM, enabled: false }, { type }));

        expect(message).toMatch(/'partner-ca'.*'acme'/);
        expect(repository.getAll()).toHaveLength(0);
        expect(eventService.recordCalls).toEqual([]);
    });

    it('should record nothing for a change a request made first', async () => {
        await synchronizer.synchronize(buildInput());

        eventService.recordCalls = [];
        repository.beforeTransaction = async () => {
            await repository.save({ ...repository.getAll()[0]!, enabled: false });
        };

        await synchronizer.synchronize(buildInput({ enabled: false }, { type: ProvisioningEntityStrategyType.MERGE }));

        expect(repository.getAll()[0]!.enabled).toBe(false);
        expect(eventService.recordCalls).toEqual([]);
    });

    it('should record what changed, without an actor and without the certificate', async () => {
        const merge = { type: ProvisioningEntityStrategyType.MERGE } as const;

        await synchronizer.synchronize(buildInput());
        await synchronizer.synchronize(buildInput({ enabled: false }, merge));
        await synchronizer.synchronize(buildInput({}, { type: ProvisioningEntityStrategyType.ABSENT }));

        expect(eventService.recordCalls.map((call) => call.name)).toEqual([EventName.CREATED, EventName.UPDATED, EventName.DELETED]);
        expect(eventService.recordCalls.map((call) => call.data)).toEqual([
            { name: 'partner-ca', enabled: true },
            {
                name: 'partner-ca',
                enabled: false,
                diff: { enabled: { next: false, previous: true } },
            },
            { name: 'partner-ca', enabled: false },
        ]);

        for (const call of eventService.recordCalls) {
            expect(call).toMatchObject({
                scope: EventScope.ENTITY,
                refType: EntityType.TRUST_ANCHOR,
                refId: expect.any(String),
                realmId: realm.id,
            });
            expect(call.actorId ?? null).toBeNull();
        }
    });

    it.each([
        ProvisioningEntityStrategyType.CREATE_ONLY,
        ProvisioningEntityStrategyType.MERGE,
        ProvisioningEntityStrategyType.REPLACE,
    ] as const)('should record nothing when a %s changes nothing', async (type) => {
        await synchronizer.synchronize(buildInput());

        eventService.recordCalls = [];

        await synchronizer.synchronize(buildInput({ certificate: CA_PEM, enabled: true }, { type }));
        await synchronizer.synchronize(buildInput({ name: 'missing-ca' }, { type: ProvisioningEntityStrategyType.ABSENT }));

        expect(eventService.recordCalls).toEqual([]);
    });

    it('should warn when createOnly keeps another certificate than the declared one', async () => {
        const warn = vi.spyOn(logger, 'warn');

        await synchronizer.synchronize(buildInput());
        await synchronizer.synchronize(buildInput());
        await synchronizer.synchronize(buildInput({}));

        expect(warn).not.toHaveBeenCalled();

        await synchronizer.synchronize(buildInput({ certificate: OTHER_CA_PEM }));

        expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/'partner-ca'.*'acme'/));
        warn.mockRestore();
    });
});
