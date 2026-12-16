/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { readFileSync } from 'node:fs';
import { Client as HTTPClient } from '@authup/core-http-kit';
import type { Client, Realm, TrustAnchor } from '@authup/core-kit';
import { ROLE_REALM_ADMIN_NAME } from '@authup/core-kit';
import { ErrorCode } from '@authup/errors';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { createTestApplication } from '../../../../app/index.ts';
import {
    createFakeClient,
    createFakeRealm,
    createFakeUser,
    expectClientError,
} from '../../../../utils/index.ts';

function readCertificate(name: string): string {
    return readFileSync(new URL(`../../../../data/certificates/${name}`, import.meta.url), 'utf8');
}

const CA_PEM = readCertificate('certificate.pem');
const LEAF_PEM = readCertificate('client-direct-leaf.pem');

describe('client certificate identities', () => {
    const suite = createTestApplication();

    let realm: Realm;
    let client: Client;
    let trustAnchor: TrustAnchor;

    let realmAdmin: HTTPClient;
    let otherRealmAdmin: HTTPClient;

    let valueCounter = 0;

    function buildPayload() {
        valueCounter += 1;

        return {
            clientId: client.id,
            trustAnchorId: trustAnchor.id,
            type: 'subject' as const,
            value: `CN=etl-${valueCounter}`,
        };
    }

    async function createRealm() {
        const { data } = await suite.client.realm.create(createFakeRealm());

        return data;
    }

    async function createTrustAnchor(realmId: string) {
        const { data } = await suite.client.trustAnchor.create({
            name: 'site-ca',
            certificate: CA_PEM,
            realmId,
        });

        return data;
    }

    async function createRealmAdmin(realmId: string) {
        const password = 'certificate-identity-realm-admin-pw';
        const { data: user } = await suite.client.user.create(createFakeUser({ realmId, password }));
        const { data: role } = await suite.client.role.getOne(ROLE_REALM_ADMIN_NAME);

        await suite.client.userRole.create({ userId: user.id, roleId: role.id });

        const token = await suite.client.token.createWithPassword({
            username: user.name,
            password,
            realm_id: realmId,
        });

        const output = new HTTPClient({ baseURL: suite.baseURL });

        output.setAuthorizationHeader({ type: 'Bearer', token: token.access_token });

        return output;
    }

    beforeAll(async () => {
        await suite.setup();

        realm = await createRealm();
        client = (await suite.client.client.create(createFakeClient({ realmId: realm.id }))).data;
        trustAnchor = await createTrustAnchor(realm.id);

        realmAdmin = await createRealmAdmin(realm.id);
        otherRealmAdmin = await createRealmAdmin((await createRealm()).id);
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('should create, list, read and delete', async () => {
        const payload = buildPayload();
        const { data: created } = await suite.client.clientCertificateIdentity.create(payload);

        expect(created).toMatchObject({ ...payload, realmId: realm.id });

        const { data: list } = await suite.client.clientCertificateIdentity.getMany({
            filters: { clientId: client.id },
            relations: ['trustAnchor'],
        });

        expect(list.map((row) => row.id)).toEqual([created.id]);
        expect(list[0]!.trustAnchor.name).toEqual(trustAnchor.name);

        const { data: read } = await suite.client.clientCertificateIdentity.getOne(created.id);

        expect(read).toMatchObject(payload);

        await suite.client.clientCertificateIdentity.delete(created.id);

        await expectClientError(
            () => suite.client.clientCertificateIdentity.getOne(created.id),
            { status: 404 },
        );
    });

    it('should serve a sparse projection', async () => {
        const { data: created } = await suite.client.clientCertificateIdentity.create(buildPayload());
        const { data } = await realmAdmin.clientCertificateIdentity.getMany({
            filters: { id: created.id },
            fields: ['type', 'value'],
        });

        expect(data.map((row) => [row.type, row.value])).toEqual([[created.type, created.value]]);
    });

    it('should describe its query vocabulary', async () => {
        const response = await suite.client.clientCertificateIdentity.getSchema();

        expect(response.data.name).toEqual('clientCertificateIdentity');
    });

    it('should take the subject of a certificate and not answer the certificate', async () => {
        const { data } = await suite.client.clientCertificateIdentity.create({
            clientId: client.id,
            trustAnchorId: trustAnchor.id,
            type: 'subject',
            certificate: LEAF_PEM,
        });

        expect(data).toMatchObject({ type: 'subject', value: 'CN=Authup-mTLS-Direct-Client' });
        expect(data).not.toHaveProperty('certificate');
    });

    it('should filter and sort by the value', async () => {
        const type = 'dns' as const;
        const values = ['b.filter.example.com', 'a.filter.example.com'];

        for (const value of values) {
            await suite.client.clientCertificateIdentity.create({
                ...buildPayload(),
                type,
                value,
            });
        }

        const { data: sorted } = await suite.client.clientCertificateIdentity.getMany({
            filters: { value: values },
            sorts: { value: 'ASC' },
        });

        expect(sorted.map((row) => row.value)).toEqual(['a.filter.example.com', 'b.filter.example.com']);
    });

    it('should refuse the URI of another client and a wildcard', async () => {
        for (const data of [
            { type: 'uri' as const, value: 'urn:authup:client:6f4b5e0a-7f7b-4d43-9b0e-0a2f7a7a0001' },
            { type: 'dns' as const, value: '*.example.com' },
        ]) {
            await expectClientError(
                () => suite.client.clientCertificateIdentity.create({ ...buildPayload(), ...data }),
                { status: 400 },
            );
        }
    });

    it('should refuse a second identity for the same anchor, type and value', async () => {
        const payload = buildPayload();

        await suite.client.clientCertificateIdentity.create(payload);

        await expectClientError(
            () => suite.client.clientCertificateIdentity.create(payload),
            { status: 409, code: ErrorCode.ENTITY_CONFLICT },
        );
    });

    it('should refuse an unknown client and a trust anchor of another realm', async () => {
        await expectClientError(
            () => suite.client.clientCertificateIdentity.create({
                ...buildPayload(),
                clientId: '6f4b5e0a-7f7b-4d43-9b0e-0a2f7a7a0001',
            }),
            { status: 400 },
        );

        const foreign = await createTrustAnchor((await createRealm()).id);

        await expectClientError(
            () => suite.client.clientCertificateIdentity.create({
                ...buildPayload(),
                trustAnchorId: foreign.id,
            }),
            { status: 400 },
        );
    });

    it('should let the realm admin of the client manage it', async () => {
        const { data } = await realmAdmin.clientCertificateIdentity.create(buildPayload());

        await expect(realmAdmin.clientCertificateIdentity.getOne(data.id)).resolves.toBeDefined();
        await expect(realmAdmin.clientCertificateIdentity.delete(data.id)).resolves.toBeDefined();
    });

    it('should withhold it from the realm admin of another realm', async () => {
        const { data: created } = await suite.client.clientCertificateIdentity.create(buildPayload());
        const { data } = await otherRealmAdmin.clientCertificateIdentity.getMany();

        expect(data).toHaveLength(0);

        await expectClientError(
            () => otherRealmAdmin.clientCertificateIdentity.getOne(created.id),
            { status: 403 },
        );
        await expectClientError(
            () => otherRealmAdmin.clientCertificateIdentity.create(buildPayload()),
            { status: 403 },
        );
        await expectClientError(
            () => otherRealmAdmin.clientCertificateIdentity.delete(created.id),
            { status: 403 },
        );
    });

    it('should refuse an anonymous caller', async () => {
        const anonymous = new HTTPClient({ baseURL: suite.baseURL });

        await expectClientError(
            () => anonymous.clientCertificateIdentity.getMany(),
            { status: 401 },
        );
    });

    it('should refuse deleting a referenced trust anchor and go with the client', async () => {
        const { data: owner } = await suite.client.client.create(createFakeClient({ realmId: realm.id }));
        const { data: anchor } = await suite.client.trustAnchor.create({
            name: 'referenced-ca',
            certificate: CA_PEM,
            realmId: realm.id,
        });
        const { data: identity } = await suite.client.clientCertificateIdentity.create({
            ...buildPayload(),
            clientId: owner.id,
            trustAnchorId: anchor.id,
        });

        await expectClientError(
            () => suite.client.trustAnchor.delete(anchor.id),
            { status: 409, code: ErrorCode.ENTITY_CONFLICT },
        );

        await suite.client.client.delete(owner.id);

        await expectClientError(
            () => suite.client.clientCertificateIdentity.getOne(identity.id),
            { status: 404 },
        );
        await expect(suite.client.trustAnchor.delete(anchor.id)).resolves.toBeDefined();
    });

    it('should not keep a realm from being deleted', async () => {
        const doomed = await createRealm();
        const { data: owner } = await suite.client.client.create(createFakeClient({ realmId: doomed.id }));
        const anchor = await createTrustAnchor(doomed.id);
        const { data: identity } = await suite.client.clientCertificateIdentity.create({
            ...buildPayload(),
            clientId: owner.id,
            trustAnchorId: anchor.id,
        });

        const response = await suite.client.delete(`realms/${doomed.id}`);

        expect(response.status).toEqual(202);

        await expectClientError(
            () => suite.client.clientCertificateIdentity.getOne(identity.id),
            { status: 404 },
        );
    });
});
