/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { BuiltInPolicyType, PermissionError } from '@authup/access';
import { PermissionName } from '@authup/core-kit';
import type { Client, ClientCertificateIdentity, TrustAnchor } from '@authup/core-kit';
import { ErrorCode } from '@authup/errors';
import { createAllowAllActor, createDenyAllActor } from '@authup/server-test-kit';
import type { FakeActorContext } from '@authup/server-test-kit';
import { applyQuery } from '@rapiq/adapter-memory';
import { Extension, X509CertificateGenerator } from '@peculiar/x509';
import { inArray } from '@rapiq/core';
import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { ClientCertificateIdentityService } from '../../../../../src/core/entities/client-certificate-identity/service.ts';
import { readEvaluatedRecordRealms } from '../../helpers/index.ts';
import { FakeClientRepository } from '../client/fake-repository.ts';
import { FakeClientTokenExchangeCapabilityRepository } from '../client-token-exchange-capability/fake-repository.ts';
import { FakeClientCertificateIdentityRepository } from './fake-repository.ts';

const READ_PERMISSIONS = [
    PermissionName.CLIENT_READ,
    PermissionName.CLIENT_UPDATE,
    PermissionName.CLIENT_DELETE,
];

function readCertificate(name: string): string {
    return readFileSync(new URL(`../../../../data/certificates/${name}`, import.meta.url), 'utf8');
}

const LEAF_PEM = readCertificate('client-direct-leaf.pem');
const ROOT_PEM = readCertificate('certificate.pem');
const INTERMEDIATE_PEM = readCertificate('client-intermediate.pem');

describe('core/entities/client-certificate-identity/service', () => {
    const realmId = randomUUID();

    let repository: FakeClientCertificateIdentityRepository;
    let clientRepository: FakeClientRepository;
    let capabilityRepository: FakeClientTokenExchangeCapabilityRepository;
    let service: ClientCertificateIdentityService;

    let client: Client;
    let anchorRealmId: string;

    function buildPayload(data: Record<string, unknown> = {}) {
        return {
            clientId: client.id,
            trustAnchorId: randomUUID(),
            subject: 'CN=etl',
            ...data,
        };
    }

    function seed(data: Partial<ClientCertificateIdentity> = {}): ClientCertificateIdentity {
        return repository.seed({
            clientId: client.id,
            trustAnchorId: randomUUID(),
            subject: 'CN=etl',
            realmId,
            ...data,
        });
    }

    function attachCapability() {
        capabilityRepository.seed({
            clientId: client.id,
            realmId,
            audience: 'storage',
            value: 'bucket',
            maxAge: 600,
            realmScope: 'own',
        });
    }

    function buildClientAdmin(): FakeActorContext {
        const actor = createAllowAllActor();

        actor.permissionEvaluator.setBehavior(({ ctx }) => {
            if ([ctx.name].flat().includes(PermissionName.CLIENT_TOKEN_EXCHANGE_CAPABILITY_UPDATE)) {
                throw PermissionError.denied(PermissionName.CLIENT_TOKEN_EXCHANGE_CAPABILITY_UPDATE);
            }
        });

        return actor;
    }

    beforeEach(() => {
        anchorRealmId = realmId;

        clientRepository = new FakeClientRepository();
        client = clientRepository.seed({ name: 'etl', realmId });

        capabilityRepository = new FakeClientTokenExchangeCapabilityRepository();

        repository = new FakeClientCertificateIdentityRepository();
        repository.onValidateJoinColumns(async (data) => {
            data.client = (await clientRepository.findOneBy({ id: data.clientId })) as Client;
            data.trustAnchor = { id: data.trustAnchorId, realmId: anchorRealmId } as TrustAnchor;
        });

        service = new ClientCertificateIdentityService({
            repository,
            clientRepository,
            tokenExchangeCapabilityRepository: capabilityRepository,
        });
    });

    describe('getMany', () => {
        it('should gate on the permissions of the client', async () => {
            const actor = createAllowAllActor();

            await service.getMany({}, actor);

            expect(actor.permissionEvaluator.preEvaluateOneOfCalls).toContainEqual({ name: READ_PERMISSIONS });
            await expect(service.getMany({}, createDenyAllActor())).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should drop rows out of reach', async () => {
            const actor = createAllowAllActor();
            const reached = seed();
            const foreignClient = clientRepository.seed({ name: 'foreign', realmId: randomUUID() });

            seed({ clientId: foreignClient.id, realmId: foreignClient.realmId });

            actor.permissionEvaluator.setBehavior(({ method, ctx }) => {
                if (method === 'evaluateOneOf' && ctx.data?.get(BuiltInPolicyType.REALM_MATCH) !== realmId) {
                    throw PermissionError.denied('out of reach');
                }
            });

            const { data } = await service.getMany({}, actor);

            expect(data.map((row) => row.id)).toEqual([reached.id]);
        });

        it('should evaluate a policy of the client permissions against the client', async () => {
            const actor = createAllowAllActor();

            seed();

            await service.getMany({}, actor);

            expect(actor.permissionEvaluator.evaluateOneOfCalls.at(-1)?.data?.get(BuiltInPolicyType.ATTRIBUTES))
                .toMatchObject({ id: client.id, name: 'etl' });
        });

        it('should push a lowerable reach down', async () => {
            const actor = createAllowAllActor();

            actor.permissionEvaluator.setCompileResult({ verdict: 'conditional', condition: inArray('realmId', [realmId]) });

            const reached = seed();

            seed({ realmId: randomUUID() });
            vi.spyOn(repository, 'findMany').mockImplementation(async (query) => {
                const { data } = applyQuery(query, repository.getAll());

                return {
                    data,
                    meta: {
                        total: data.length,
                        offset: 0,
                        limit: 50,
                    },
                };
            });

            const { data } = await service.getMany({}, actor);

            expect(data.map((row) => row.id)).toEqual([reached.id]);
            expect(actor.permissionEvaluator.evaluateOneOfCalls).toHaveLength(0);
            expect(actor.permissionEvaluator.compileCalls.at(0)).toMatchObject({
                name: READ_PERMISSIONS,
                realmAttributeName: 'realmId',
            });
        });
    });

    describe('getOne', () => {
        it('should return the row and evaluate its client', async () => {
            const entity = seed();
            const actor = createAllowAllActor();

            const result = await service.getOne(entity.id, actor);

            expect(result).toMatchObject({ id: entity.id, subject: 'CN=etl' });

            const data = actor.permissionEvaluator.evaluateOneOfCalls.at(-1)?.data;

            expect(data?.get(BuiltInPolicyType.REALM_MATCH)).toEqual(realmId);
            expect(data?.get(BuiltInPolicyType.ATTRIBUTES)).toMatchObject({ id: client.id });
        });

        it('should answer not found for an unknown row', async () => {
            await expect(service.getOne(randomUUID(), createAllowAllActor())).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should refuse an actor without a grant', async () => {
            await expect(service.getOne(seed().id, createDenyAllActor())).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });
    });

    describe('create', () => {
        it('should store the canonical subject', async () => {
            const entity = await service.create(buildPayload({ subject: 'emailAddress=a@b.de,cn=etl' }), createAllowAllActor());

            expect(entity.subject).toEqual('E=a@b.de, CN=etl');
            expect(repository.getAll()[0]!.subject).toEqual('E=a@b.de, CN=etl');
        });

        it('should refuse a subject that does not parse', async () => {
            await expect(service.create(buildPayload({ subject: 'CN=etl, garbage' }), createAllowAllActor()))
                .rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });

        it.each([
            ['a certificate', LEAF_PEM],
            ['the leaf of a chain', `${LEAF_PEM}\n${INTERMEDIATE_PEM}`],
        ])('should take the subject from %s', async (_label, certificate) => {
            const entity = await service.create(
                buildPayload({ subject: undefined, certificate }),
                createAllowAllActor(),
            );

            expect(entity.subject).toEqual('CN=Authup-mTLS-Direct-Client');
            expect(repository.getAll()[0]).not.toHaveProperty('certificate');
        });

        it.each([
            ['a CA certificate', ROOT_PEM],
            ['a chain that starts with its CA', `${INTERMEDIATE_PEM}\n${LEAF_PEM}`],
        ])('should refuse %s and ask for the client certificate', async (_label, certificate) => {
            await expect(service.create(buildPayload({ subject: undefined, certificate }), createAllowAllActor()))
                .rejects.toMatchObject({
                    code: ErrorCode.BAD_REQUEST,
                    message: expect.stringContaining('client certificate'),
                });
            expect(repository.getAll()).toHaveLength(0);
        });

        it('should refuse a certificate that can not be decoded', async () => {
            const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
            const certificate = await X509CertificateGenerator.createSelfSigned({
                name: 'CN=etl',
                keys,
                signingAlgorithm: { name: 'ECDSA', hash: 'SHA-256' },
                extensions: [new Extension('2.5.29.15', false, new Uint8Array())],
            });

            await expect(service.create(
                buildPayload({ subject: undefined, certificate: certificate.toString('pem') }),
                createAllowAllActor(),
            )).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
            expect(repository.getAll()).toHaveLength(0);
        });

        it('should refuse a subject rather than strip more than spaces from it', async () => {
            await expect(service.create(buildPayload({ subject: 'CN=etl\u00a0' }), createAllowAllActor()))
                .rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
            expect(repository.getAll()).toHaveLength(0);
        });

        it('should refuse both or neither of subject and certificate', async () => {
            await expect(service.create(buildPayload({ certificate: LEAF_PEM }), createAllowAllActor()))
                .rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
            await expect(service.create(buildPayload({ subject: undefined }), createAllowAllActor()))
                .rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });

        it('should refuse a subject whose canonical form is too long to store', async () => {
            await expect(service.create(buildPayload({ subject: `CN=${'a;'.repeat(240)}` }), createAllowAllActor()))
                .rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });

        it('should refuse a trust anchor of another realm', async () => {
            anchorRealmId = randomUUID();

            await expect(service.create(buildPayload(), createAllowAllActor()))
                .rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
            expect(repository.getAll()).toHaveLength(0);
        });

        it('should take the realm from the client and never from the body', async () => {
            const entity = await service.create(buildPayload({ realmId: randomUUID() }), createAllowAllActor());

            expect(entity.realmId).toEqual(realmId);
        });

        it('should evaluate CLIENT_UPDATE against the client row', async () => {
            const actor = createAllowAllActor();

            await service.create(buildPayload(), actor);

            expect(readEvaluatedRecordRealms(actor.permissionEvaluator, PermissionName.CLIENT_UPDATE)).toEqual([realmId]);
            expect(actor.permissionEvaluator.evaluateCalls.at(-1)?.data?.get(BuiltInPolicyType.ATTRIBUTES))
                .toMatchObject({ id: client.id, name: 'etl' });
        });

        it('should not accept the self-manage permission', async () => {
            const actor = createAllowAllActor();

            actor.permissionEvaluator.setBehavior(({ ctx }) => {
                if (ctx.name !== PermissionName.CLIENT_SELF_MANAGE) {
                    throw PermissionError.denied(`${ctx.name}`);
                }
            });
            actor.identity = { type: 'client', data: client };

            await expect(service.create(buildPayload(), actor)).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should refuse an actor without exchange authority when the client holds a capability', async () => {
            await expect(service.create(buildPayload(), buildClientAdmin())).resolves.toBeDefined();

            attachCapability();

            await expect(service.create(buildPayload(), buildClientAdmin()))
                .rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
            expect(repository.getAll()).toHaveLength(1);
        });

        it('should refuse a second identity for the same anchor and subject', async () => {
            const payload = buildPayload();

            await service.create(payload, createAllowAllActor());

            await expect(service.create({ ...payload, subject: 'cn = etl' }, createAllowAllActor()))
                .rejects.toMatchObject({ code: ErrorCode.ENTITY_CONFLICT });
        });
    });

    describe('delete', () => {
        it('should remove the row and evaluate CLIENT_UPDATE against the client row', async () => {
            const entity = seed();
            const actor = createAllowAllActor();

            const result = await service.delete(entity.id, actor);

            expect(result.id).toEqual(entity.id);
            expect(repository.getAll()).toHaveLength(0);
            expect(readEvaluatedRecordRealms(actor.permissionEvaluator, PermissionName.CLIENT_UPDATE)).toEqual([realmId]);
            expect(actor.permissionEvaluator.evaluateCalls.at(-1)?.data?.get(BuiltInPolicyType.ATTRIBUTES))
                .toMatchObject({ id: client.id, name: 'etl' });
        });

        it('should refuse an actor without exchange authority when the client holds a capability', async () => {
            const entity = seed();

            attachCapability();

            await expect(service.delete(entity.id, buildClientAdmin()))
                .rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
            expect(repository.getAll()).toHaveLength(1);
        });

        it('should answer not found for an unknown row', async () => {
            await expect(service.delete(randomUUID(), createAllowAllActor())).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should refuse an actor without a grant', async () => {
            await expect(service.delete(seed().id, createDenyAllActor())).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });
    });
});
