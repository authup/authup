/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { readFileSync } from 'node:fs';
import type { Client, Realm, TrustAnchor } from '@authup/core-kit';
import { isClientError } from 'hapic';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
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

    it('should never delete an anchor together with an identity created at the same time', async () => {
        const outcomes = { created: 0, deleted: 0 };

        for (let round = 0; round < ROUNDS; round++) {
            const anchor = await createTrustAnchor(`race-${round}`);

            const deletion = new Promise<void>((resolve) => {
                setTimeout(resolve, round % 10);
            }).then(() => suite.client.trustAnchor.delete(anchor.id));

            const [deleted, ...created] = await Promise.allSettled([
                deletion,
                ...Array.from({ length: CREATES_PER_ROUND }, (_, index) => createIdentity(anchor, `CN=etl-${round}-${index}`)),
            ]);

            for (const result of created) {
                if (result.status === 'fulfilled') {
                    outcomes.created += 1;

                    expect(deleted.status).toEqual('rejected');
                    await expect(suite.client.clientCertificateIdentity.getOne(result.value.data.id)).resolves.toBeDefined();
                } else {
                    expect([400, 404], String(result.reason)).toContain(readStatus(result.reason));
                }
            }

            if (deleted.status === 'fulfilled') {
                outcomes.deleted += 1;
            } else {
                expect(readStatus(deleted.reason), String(deleted.reason)).toEqual(409);
            }
        }

        expect(outcomes.created).toBeGreaterThan(0);
        expect(outcomes.deleted).toBeGreaterThan(0);
    }, 120_000);
});
