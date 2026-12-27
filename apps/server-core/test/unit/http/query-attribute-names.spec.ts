/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { readFileSync } from 'node:fs';
import { pickEntityAPI } from '@authup/core-http-kit';
import { EntityType } from '@authup/core-kit';
import type { EntityTypeMap } from '@authup/core-kit';
import { isObject } from '@authup/kit';
import type { Schema } from '@rapiq/core';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import {
    decodeQuery,
    readDefaultFieldNames,
    readQueryAttributeNames,
    schemaRegistry,
} from '../../../src/core/query/index.ts';
import { ConsentEntity, IdentityProviderAccountEntity, UserAuthenticatorEntity } from '../../../src/adapters/database/domains/index.ts';
import { DatabaseInjectionKey } from '../../../src/app/modules/database/index.ts';
import { createTestApplication } from '../../app/index.ts';
import {
    createFakeClient,
    createFakeOAuth2IdentityProvider,
    createFakePath,
    createFakeRole,
    createFakeUser,
} from '../../utils/index.ts';

type Variant = {
    label: string,
    raw: Record<string, any>,
    query: Record<string, any>,
};

function readVariants(schema: Schema<any>): Variant[] {
    const variants: Variant[] = [{
        label: 'unprojected', 
        raw: {}, 
        query: {},
    }];

    for (const relation of schema.relations.allowed ?? []) {
        variants.push({
            label: `include ${relation}`,
            raw: { include: relation },
            query: { relations: [relation] },
        });
    }

    const defaults = readDefaultFieldNames(schema) ?? [];

    if (defaults.length > 0) {
        // a sparse read still answers the columns the schema forces
        variants.push({
            label: `fields ${defaults[0]}`,
            raw: { fields: defaults[0] },
            query: { fields: [defaults[0]] },
        });
    }

    for (const field of schema.fields.allowed) {
        if (field.endsWith('.*') || defaults.includes(field)) {
            continue;
        }

        variants.push({
            label: `field ${field}`,
            raw: { fields: `+${field}` },
            query: { fields: [`+${field}`] },
        });
    }

    return variants;
}

function readCertificate(name: string): string {
    return readFileSync(new URL(`../../data/certificates/${name}`, import.meta.url), 'utf8');
}

/** The keys a list answers on every row with `null` in place of a secret. */
const BLANKED: Record<string, string[]> = {
    [EntityType.KEY]: ['decryptionKey'],
    [EntityType.USER_AUTHENTICATOR]: ['secret', 'codes'],
};

/** The schemas no list of the client reads. */
const UNLISTED: string[] = [EntityType.EVENT_REFERENCE];

/**
 * The keys a response row carries, the rows of a to-many relation included.
 * An absent relation (`realm: null`) carries none of its own.
 */
function readRowKeys(value: unknown, prefix: string, relations: string[], output: Set<string>): void {
    if (Array.isArray(value)) {
        for (const item of value) {
            readRowKeys(item, prefix, relations, output);
        }

        return;
    }

    if (isObject(value)) {
        for (const [key, value_] of Object.entries(value)) {
            readRowKeys(value_, prefix ? `${prefix}.${key}` : key, relations, output);
        }

        return;
    }

    if (value === null && relations.includes(prefix)) {
        return;
    }

    output.add(prefix);
}

describe('the attribute names of a query', () => {
    const suite = createTestApplication();

    let userId: string;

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
    });

    afterAll(async () => {
        await suite.teardown();
    });

    // The reach of a list is compiled with these names, so a key a response
    // carries without being among them would escape every attribute names
    // policy.
    it.each(schemaRegistry.getAll().map((schema) => [`${schema.name}`, schema] as const))(
        'should name every key a %s list answers',
        async (name, schema) => {
            const api = pickEntityAPI(suite.client, name as keyof EntityTypeMap);

            if (!api || !api.getMany) {
                expect(UNLISTED).toContain(name);

                return;
            }

            let total = 0;

            for (const variant of readVariants(schema)) {
                const names = readQueryAttributeNames(await decodeQuery(variant.raw, { schema }), schema);
                // the authenticators are listed below their user
                const { data } = name === EntityType.USER_AUTHENTICATOR ?
                    await suite.client.userAuthenticator.getMany(userId, variant.query) :
                    await api.getMany(variant.query);

                total += data.length;

                if (!names) {
                    continue;
                }

                const keys = new Set<string>();

                readRowKeys(data, '', variant.query.relations ?? [], keys);

                // a secret a list always blanks tells nothing
                for (const key of BLANKED[name] ?? []) {
                    expect(data.every((row: Record<string, any>) => row[key] === null), `${name}.${key}`).toBe(true);

                    keys.delete(key);
                }

                expect([...keys].filter((key) => !names.includes(key)), `${name}, ${variant.label}`).toEqual([]);
            }

            // a list without a row would pass whatever it answers
            expect(total).toBeGreaterThan(0);
        },
    );
});
