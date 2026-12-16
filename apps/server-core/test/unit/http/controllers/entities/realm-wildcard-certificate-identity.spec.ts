/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import {
    ClientCertificateIdentityEntity,
    ClientEntity,
    DatabaseInjectionKey,
    ProvisionerModule,
    TrustAnchorEntity,
} from '../../../../../src/index.ts';
import { createTestApplication } from '../../../../app/index.ts';

describe('http/controllers/entities/realm (wildcard certificate identities)', () => {
    const suite = createTestApplication();
    const clientName = `etl-${randomUUID().slice(0, 8)}`;
    const anchorName = `ca-${randomUUID().slice(0, 8)}`;

    beforeAll(async () => {
        await suite.setup();

        await new ProvisionerModule([{
            load: async () => ({
                realms: [{
                    attributes: { name: '*' },
                    relations: {
                        trustAnchors: [{
                            attributes: {
                                name: anchorName,
                                certificate: readFileSync('test/data/certificates/certificate.pem', 'utf8'),
                            },
                        }],
                        clients: [{
                            attributes: { name: clientName, authMethod: 'tls' },
                            relations: {
                                certificateIdentities: [{
                                    attributes: {
                                        trustAnchor: anchorName,
                                        type: 'subject',
                                        value: 'CN=etl',
                                    },
                                }],
                            },
                        }],
                    },
                }],
            }),
        }]).setup(suite.container);
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('should give a created realm its own anchor and identity', async () => {
        const { data: realm } = await suite.client.realm.create({ name: `wildcard-${randomUUID().slice(0, 8)}` });

        const dataSource = suite.container.resolve(DatabaseInjectionKey.DataSource);
        const client = await dataSource.getRepository(ClientEntity).findOneByOrFail({ name: clientName, realmId: realm.id });
        const anchor = await dataSource.getRepository(TrustAnchorEntity).findOneByOrFail({ name: anchorName, realmId: realm.id });

        expect(await dataSource.getRepository(ClientCertificateIdentityEntity).findBy({ realmId: realm.id })).toEqual([
            expect.objectContaining({
                clientId: client.id,
                trustAnchorId: anchor.id,
                type: 'subject',
                value: 'CN=etl',
            }),
        ]);
    });
});
