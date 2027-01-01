/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { BuiltInPolicyType, RealmScope } from '@authup/access';
import { Client as HTTPClient, pickEntityAPI } from '@authup/core-http-kit';
import { EntityType, PermissionName } from '@authup/core-kit';
import type { EntityTypeMap, Permission } from '@authup/core-kit';
import { isObject } from '@authup/kit';
import type { Schema } from '@rapiq/core';
import { In, IsNull } from 'typeorm';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { readDefaultFieldNames, schemaRegistry } from '../../../src/core/query/index.ts';
import {
    ClientPermissionEntity,
    ConsentEntity,
    EventEntity,
    IdentityProviderAccountEntity,
    PermissionEntity,
    UserAuthenticatorEntity,
} from '../../../src/adapters/database/domains/index.ts';
import { DatabaseInjectionKey } from '../../../src/app/modules/database/index.ts';
import { createTestApplication } from '../../app/index.ts';
import {
    createFakeClient,
    createFakeOAuth2IdentityProvider,
    createFakePath,
    createFakeRole,
    createFakeUser,
    expectClientError,
} from '../../utils/index.ts';

function readVariants(schema: Schema<any>): Record<string, any>[] {
    const variants: Record<string, any>[] = [{}];

    for (const relation of schema.relations.allowed ?? []) {
        variants.push({ relations: [relation] });
    }

    const defaults = readDefaultFieldNames(schema) ?? [];

    for (const field of schema.fields.allowed) {
        if (!defaults.includes(field)) {
            // a wildcard entry reads its whole map
            variants.push({ fields: [`+${field.replace(/\.\*$/, '')}`] });
        }
    }

    return variants;
}

function readCertificate(name: string): string {
    return readFileSync(new URL(`../../data/certificates/${name}`, import.meta.url), 'utf8');
}

/** The lists anyone may read (the login surface): no grant decides their fields. */
const PUBLIC: string[] = [EntityType.REALM, EntityType.IDENTITY_PROVIDER];

/**
 * The lists judged by the owner's grant and the name of the attribute a row
 * holds (`attributes.<name>`), not by the columns of the row.
 */
const OWNER_JUDGED: string[] = [EntityType.USER_ATTRIBUTE, EntityType.ROLE_ATTRIBUTE];

/**
 * The record reads that still refuse a record carrying a withheld name:
 * a junction is judged by the rows it joins, a client certificate identity
 * by its client, a session token by its session.
 */
const RECORD_REFUSING: string[] = [
    EntityType.CLIENT_CERTIFICATE_IDENTITY,
    EntityType.CLIENT_PERMISSION,
    EntityType.CLIENT_ROLE,
    EntityType.CLIENT_SCOPE,
    EntityType.IDENTITY_PROVIDER_ROLE_MAPPING,
    EntityType.PERMISSION_POLICY,
    EntityType.ROLE_PERMISSION,
    EntityType.SESSION_TOKEN,
    EntityType.USER_PERMISSION,
    EntityType.USER_ROLE,
];

/** The schemas no list of the client reads. */
const UNLISTED: string[] = [EntityType.EVENT_REFERENCE];

/** The setup grants two readers every permission and reads every list once. */
const SETUP_TIMEOUT = 300_000;

/** A list is read in every query shape by three callers. */
const LIST_TIMEOUT = 120_000;

/** The one attribute name the reader of the suite may read. */
const ALLOWED = 'id';

/**
 * The keys under which a response holds a value, the rows of a relation
 * included. A `null` tells nothing.
 */
function readValueKeys(value: unknown, prefix: string, output: Set<string>): void {
    if (Array.isArray(value)) {
        for (const item of value) {
            readValueKeys(item, prefix, output);
        }

        return;
    }

    if (isObject(value)) {
        for (const [key, value_] of Object.entries(value)) {
            readValueKeys(value_, prefix ? `${prefix}.${key}` : key, output);
        }

        return;
    }

    if (value !== null && typeof value !== 'undefined') {
        output.add(prefix);
    }
}

describe('the attribute names of a list read', () => {
    const suite = createTestApplication();

    let userId: string;
    let eventId: string;
    let readers: [string, HTTPClient, string][];
    let permissions: Permission[];

    const read = (client: HTTPClient, name: string, query: Record<string, any>) => {
        // the authenticators are listed below their user
        if (name === EntityType.USER_AUTHENTICATOR) {
            return client.userAuthenticator.getMany(userId, query);
        }

        // the event with a document, which a page of the newest events
        // would not hold; by the one key every reader may filter by
        return pickEntityAPI(client, name as keyof EntityTypeMap)!.getMany!(
            name === EntityType.EVENT ? { ...query, filters: { id: eventId } } : query,
        );
    };

    const listed = () => schemaRegistry.getAll()
        .map((schema) => [`${schema.name}`, schema] as const)
        .filter(([name]) => !UNLISTED.includes(name) && !PUBLIC.includes(name) && !OWNER_JUDGED.includes(name));

    // a reader of every list, in every realm, under one attribute names policy
    const createReader = async (policy: Record<string, any>): Promise<[HTTPClient, string]> => {
        const { data: { id: policyId } } = await suite.client.policy.create({
            name: `attribute-names-${randomUUID()}`,
            type: BuiltInPolicyType.ATTRIBUTE_NAMES,
            ...policy,
        } as any);

        const secret = randomUUID();
        const { data: client } = await suite.client.client.create({
            ...createFakeClient(),
            authMethod: 'secret',
            tokenBindingMethod: 'none',
            secret,
            secretHashed: false,
            secretEncrypted: false,
        });

        await suite.dataSource.getRepository(ClientPermissionEntity).save(permissions.map((permission) => ({
            clientId: client.id,
            clientRealmId: client.realmId,
            permissionId: permission.id,
            permissionRealmId: permission.realmId,
            realmScope: RealmScope.ANY,
            policyId,
        })));

        const token = await suite.client.token.createWithClientCredentials({ client_id: client.id, client_secret: secret });
        const output = new HTTPClient({ baseURL: suite.baseURL });

        output.setAuthorizationHeader({ type: 'Bearer', token: token.access_token });

        return [output, client.id];
    };

    beforeAll(async () => {
        await suite.setup();

        const { data: user } = await suite.client.user.create({ ...createFakeUser(), attributes: { salary: '1' } });

        userId = user.id;

        const { data: role } = await suite.client.role.create(createFakeRole());
        const { data: client } = await suite.client.client.create(createFakeClient());
        const { data: permission } = await suite.client.permission.getOne('user_read');
        const { data: scope } = await suite.client.scope.getOne('global');

        await suite.client.userRole.create({ userId: user.id, roleId: role.id });
        await suite.client.userPermission.create({ userId: user.id, permissionId: permission.id });
        await suite.client.rolePermission.create({ roleId: role.id, permissionId: permission.id });
        await suite.client.clientRole.create({ clientId: client.id, roleId: role.id });
        await suite.client.clientPermission.create({ clientId: client.id, permissionId: permission.id });
        await suite.client.clientScope.create({ clientId: client.id, scopeId: scope.id });
        await suite.client.roleAttribute.create({
            roleId: role.id,
            name: 'level',
            value: '1',
        });
        await suite.client.path.create(createFakePath());
        await suite.client.identityProvider.create(createFakeOAuth2IdentityProvider());
        await suite.client.token.createWithPassword({ username: 'admin', password: 'start123' });

        const { data: provider } = await suite.client.identityProvider.create(createFakeOAuth2IdentityProvider());

        await suite.client.identityProviderRoleMapping.create({ providerId: provider.id, roleId: role.id });
        await suite.client.clientTokenExchangeCapability.create({
            clientId: client.id,
            audience: 'storage',
            value: 'bucket',
            maxAge: 3600,
        });

        const { data: trustAnchor } = await suite.client.trustAnchor.create({
            name: 'attribute-names-ca',
            certificate: readCertificate('certificate.pem'),
            realmId: client.realmId,
        });

        await suite.client.clientCertificateIdentity.create({
            clientId: client.id,
            trustAnchorId: trustAnchor.id,
            type: 'subject',
            certificate: readCertificate('client-direct-leaf.pem'),
        });

        // rows no route creates on its own
        const dataSource = suite.container.resolve(DatabaseInjectionKey.DataSource);

        ({ id: eventId } = await dataSource.getRepository(EventEntity).save({
            scope: 'entity',
            name: 'created',
            refType: 'user',
            refId: user.id,
            realmId: user.realmId,
            data: { changed: ['name'] },
            expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
        } as any));
        await dataSource.getRepository(ConsentEntity).save({
            sub: user.id,
            subKind: 'user',
            userId: user.id,
            scope: 'openid',
            clientId: client.id,
            realmId: user.realmId,
        });
        await dataSource.getRepository(UserAuthenticatorEntity).save({
            kind: 'totp',
            name: 'attribute-names',
            confirmed: true,
            userId: user.id,
            realmId: user.realmId,
        });
        await dataSource.getRepository(IdentityProviderAccountEntity).save({
            providerUserId: 'attribute-names',
            providerUserName: 'attribute-names',
            userId: user.id,
            userRealmId: user.realmId,
            providerId: provider.id,
            providerRealmId: provider.realmId,
        });

        permissions = await dataSource.getRepository(PermissionEntity).findBy({
            name: In(Object.values(PermissionName)),
            realmId: IsNull(),
            clientId: IsNull(),
        });

        expect(permissions).toHaveLength(Object.values(PermissionName).length);

        // every name under which a list answers a value, the keys of the
        // maps among them
        const names = new Set<string>();

        for (const [name, schema] of listed()) {
            for (const query of readVariants(schema)) {
                readValueKeys((await read(suite.client, name, query)).data, '', names);
            }

            // a column that holds no value yet may hold one later, and a
            // stored document is withheld by the name of its column
            for (const field of [...readDefaultFieldNames(schema) ?? [], ...schema.fields.allowed]) {
                names.add(field);
            }
        }

        names.delete(ALLOWED);

        readers = [
            ['an allowlist', ...await createReader({ names: [ALLOWED] })],
            ['a denylist', ...await createReader({ names: [...names], invert: true })],
        ];
    }, SETUP_TIMEOUT);

    afterAll(async () => {
        await suite.teardown();
    });

    // Whichever way a list settles an attribute names policy (field by
    // field, or row by row), it never answers a value under a name the
    // policy withholds: a key its query does not project and the keys of a
    // map included.
    it.each(listed())(
        'should answer a %s list with the allowed name alone',
        async (name, schema) => {
            let total = 0;

            for (const query of readVariants(schema)) {
                total += (await read(suite.client, name, query)).data.length;

                for (const [label, reader, readerId] of readers) {
                    // the reader's own session, tokens and events are its to read
                    const rows = (await read(reader, name, query)).data
                        .filter((row: Record<string, any>) => ![row.sub, row.actorId, row.session?.sub].includes(readerId));

                    const keys = new Set<string>();

                    readValueKeys(rows, '', keys);
                    keys.delete(ALLOWED);

                    expect([...keys], `${name} ${JSON.stringify(query)} under ${label}`).toEqual([]);
                }
            }

            // a list without a row would pass whatever it answers
            expect(total).toBeGreaterThan(0);

            // The record read of a row answers the allowed name alone too,
            // with its id. The reads that judge another record refuse, and a
            // reader reads its own client in full.
            const readerIds = readers.map(([,, readerId]) => readerId);
            const [row] = (await read(suite.client, name, {})).data
                .filter((item: Record<string, any>) => [item.id, item.sub, item.actorId, item.session?.sub].every((id) => !readerIds.includes(id)));

            for (const [label, reader] of readers) {
                const api = pickEntityAPI(reader, name as keyof EntityTypeMap);

                if (!row || !api || !api.getOne || name === EntityType.USER_AUTHENTICATOR) {
                    continue;
                }

                if (RECORD_REFUSING.includes(name)) {
                    await expectClientError(() => api.getOne!(row.id), { status: 403 });

                    continue;
                }

                const { data } = await api.getOne(row.id);
                const keys = new Set<string>();

                readValueKeys(data, '', keys);

                expect([...keys], `${name} record under ${label}`).toEqual([ALLOWED]);
                expect(data.id).toEqual(row.id);
            }
        },
        LIST_TIMEOUT,
    );

    it('should answer a stored document whole to a reader allowed its column', async () => {
        const [documentReader] = await createReader({ names: [ALLOWED, 'data'] });

        const { data } = await documentReader.event.getOne(eventId);

        // one field, as in a list: not judged by the keys inside it
        expect(data).toEqual({ id: eventId, data: { changed: ['name'] } });
    }, LIST_TIMEOUT);
});
