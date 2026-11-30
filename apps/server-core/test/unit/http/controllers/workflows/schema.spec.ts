/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */
import { EntityType } from '@authup/core-kit';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { SCHEMA_COLLECTIONS } from '../../../../../src/adapters/http/controllers/workflows/schema/constants.ts';
import { computeSchemaRegistryHash, describeQuerySchemas } from '../../../../../src/core/index.ts';
import { createTestApplication } from '../../../../app/index.ts';
import { expectClientError, httpRequest } from '../../../../utils/index.ts';

const adminAuthorization = `Basic ${Buffer.from('admin:start123').toBase64()}`;

describe('src/http/controllers/workflows/schema/*.ts', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('should describe every registered schema', async () => {
        const response = await suite.client.schema.getMany();

        expect(response.data.length).toEqual(describeQuerySchemas().length);
        expect(response.meta.total).toEqual(response.data.length);

        const names = response.data.map((entry) => entry.name);

        expect(names).toContain(EntityType.ROLE);

        // ordered by name, so a client can diff two documents positionally
        expect(names).toEqual([...names].sort());
    });

    it('should carry the registry hash, the version and the record parameters', async () => {
        const response = await suite.client.schema.getMany();

        expect(response.meta.hash).toEqual(computeSchemaRegistryHash());
        expect(typeof response.meta.version).toEqual('string');
        expect(response.meta.recordParameters).toEqual(['fields', 'relations']);
    });

    it('should serve the same description a collection response carries', async () => {
        const response = await httpRequest(suite, 'GET', '/roles/@schema', { headers: { Authorization: adminAuthorization } });
        const discovered = await response.json();
        const collection = await suite.client.role.getMany();

        expect(response.status).toEqual(200);
        expect(discovered.data).toEqual(collection.meta.schema);
        expect(discovered.meta.hash).toEqual(computeSchemaRegistryHash());
    });

    it('should serve every mapped collection its own schema', async () => {
        for (const [collection, name] of Object.entries(SCHEMA_COLLECTIONS)) {
            const response = await httpRequest(suite, 'GET', `/${collection}/@schema`, { headers: { Authorization: adminAuthorization } });

            expect(response.status, collection).toEqual(200);
            expect((await response.json()).data.name, collection).toEqual(name);
        }
    });

    it('should map every registered schema but the owner-scoped user authenticator and the include-only event reference', () => {
        const mapped = Object.values(SCHEMA_COLLECTIONS).sort();
        const registered = describeQuerySchemas()
            .map((entry) => entry.name)
            .filter((name) => name !== EntityType.USER_AUTHENTICATOR && name !== EntityType.EVENT_REFERENCE)
            .sort();

        expect(mapped).toEqual(registered);
    });

    it('should no longer serve a schema by registry name', async () => {
        const response = await httpRequest(suite, 'GET', `/schemas/${EntityType.ROLE}`, { headers: { Authorization: adminAuthorization } });

        expect(response.status).toEqual(404);
    });

    it('should mark the response private and revalidated', async () => {
        const response = await httpRequest(suite, 'GET', '/schemas', { headers: { Authorization: adminAuthorization } });

        expect(response.status).toEqual(200);
        expect(response.headers.get('cache-control')).toEqual('private, no-cache');
    });

    it('should not serve an unknown collection', async () => {
        const response = await httpRequest(suite, 'GET', '/foo/@schema', { headers: { Authorization: adminAuthorization } });

        expect(response.status).toEqual(404);
    });

    // The record the lookup walks is a plain object literal, so an inherited
    // member must not answer as if it were a registered schema.
    it('should not serve an inherited property name', async () => {
        const response = await httpRequest(suite, 'GET', '/constructor/@schema', { headers: { Authorization: adminAuthorization } });

        expect(response.status).toEqual(404);
    });

    it('should refuse an anonymous caller', async () => {
        expect((await httpRequest(suite, 'GET', '/schemas')).status).toEqual(401);
        expect((await httpRequest(suite, 'GET', '/roles/@schema')).status).toEqual(401);
    });
});

describe('src/http/controllers/workflows/schema/*.ts (discovery disabled)', () => {
    const suite = createTestApplication({
        config: (config) => {
            config.querySchemaDiscoveryEnabled = false;
        },
    });

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('should not serve the collection', async () => {
        await expectClientError(
            () => suite.client.schema.getMany(),
            { status: 404 },
        );
    });

    it('should not serve a single schema', async () => {
        const response = await httpRequest(suite, 'GET', '/roles/@schema', { headers: { Authorization: adminAuthorization } });

        expect(response.status).toEqual(404);
    });

    // The 404 above is what an AUTHENTICATED caller sees. The login gate is
    // middleware and runs before the flag is read, so the flag's state is not
    // observable without a credential, which is what the config description
    // and the discovery section of architecture.md both claim.
    it('should refuse an anonymous caller before it reports the route as absent', async () => {
        const response = await httpRequest(suite, 'GET', '/schemas');

        expect(response.status).toEqual(401);
    });
});
