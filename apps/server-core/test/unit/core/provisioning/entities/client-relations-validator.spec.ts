/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { ValidatorGroup } from '@authup/kit';
import { flattenIssueItems } from '@ebec/core';
import { isValidupError } from 'validup';
import { describe, expect, it } from 'vitest';
import { ClientProvisioningRelationsValidator } from '../../../../../src/core/provisioning/entities/client/relations-validator.ts';
import type { ClientProvisioningRelations } from '../../../../../src/core/provisioning/entities/client/index.ts';
import type { ClientCertificateIdentityProvisioningEntity } from '../../../../../src/core/provisioning/entities/client-certificate-identity/index.ts';
import { mergeProvisioningEntities } from '../../../../../src/core/provisioning/merge/index.ts';
import { RoleProvisioningRelationsValidator } from '../../../../../src/core/provisioning/entities/role/relations-validator.ts';
import { RootProvisioningValidator } from '../../../../../src/core/provisioning/entities/root/validator.ts';

function validate(tokenExchangeCapabilities: unknown[]) {
    return new ClientProvisioningRelationsValidator().run(
        { tokenExchangeCapabilities } as ClientProvisioningRelations,
        { group: ValidatorGroup.PROVISIONING },
    );
}

describe('core/provisioning/entities/client tokenExchangeCapabilities', () => {
    it('should keep what a file declares and normalize the value', async () => {
        const output = await validate([{
            strategy: { type: 'merge' },
            attributes: {
                audience: 'storage',
                value: 'bucket:read   bucket-file',
                maxAge: 600,
                realmScope: 'any',
            },
        }]);

        expect(output.tokenExchangeCapabilities).toEqual([{
            strategy: { type: 'merge' },
            attributes: {
                audience: 'storage',
                value: 'bucket:read bucket-file',
                maxAge: 600,
                realmScope: 'any',
            },
        }]);
    });

    it('should not let a file name the client or the realm of a capability', async () => {
        const output = await validate([{
            attributes: {
                audience: 'storage',
                value: 'bucket',
                maxAge: 600,
                clientId: randomUUID(),
                realmId: randomUUID(),
            },
        }]);

        const [capability] = output.tokenExchangeCapabilities!;

        expect(capability!.attributes.clientId).toBeUndefined();
        expect(capability!.attributes.realmId).toBeUndefined();
    });

    it.each([
        ['a missing audience', { value: 'bucket', maxAge: 600 }],
        ['an audience with whitespace', {
            audience: 'a b',
            value: 'bucket',
            maxAge: 600,
        }],
        ['a malformed value', {
            audience: 'storage',
            value: 'Bucket',
            maxAge: 600,
        }],
        ['a type both bare and with an action', {
            audience: 'storage',
            value: 'bucket bucket:read',
            maxAge: 600,
        }],
        ['a zero max age', {
            audience: 'storage',
            value: 'bucket',
            maxAge: 0,
        }],
        ['an unknown realm scope', {
            audience: 'storage',
            value: 'bucket',
            maxAge: 600,
            realmScope: 'some',
        }],
    ])('should refuse %s', async (_label, attributes) => {
        await expect(validate([{ attributes }])).rejects.toThrow();
    });

    it('should accept an entry identified by its audience alone', async () => {
        const output = await validate([{
            strategy: { type: 'absent' },
            attributes: { audience: 'storage' },
        }]);

        expect(output.tokenExchangeCapabilities![0]!.attributes).toEqual({ audience: 'storage' });
    });

    it('should fold two sources declaring one audience and keep different audiences apart', () => {
        const merged = mergeProvisioningEntities(
            [
                { attributes: { audience: 'storage', value: 'bucket' } },
                { attributes: { audience: 'registry', value: 'image' } },
            ] as never[],
            [
                { attributes: { audience: 'storage', value: 'bucket-file' } },
            ] as never[],
        ) as { attributes: Record<string, string> }[];

        expect(merged.map((entry) => entry.attributes)).toEqual([
            { audience: 'storage', value: 'bucket-file' },
            { audience: 'registry', value: 'image' },
        ]);
    });
});

describe('core/provisioning/entities/client certificateIdentities', () => {
    const run = (attributes: Record<string, unknown>) => new ClientProvisioningRelationsValidator().run(
        { certificateIdentities: [{ attributes }] } as unknown as ClientProvisioningRelations,
        { group: ValidatorGroup.PROVISIONING },
    );

    it('should canonicalize the anchor name and the value and drop everything else', async () => {
        const output = await run({
            trustAnchor: ' Partner-CA ',
            type: 'subject',
            value: 'cn=etl,O=Example',
            trustAnchorId: randomUUID(),
            clientId: randomUUID(),
            client: { id: randomUUID() },
            realm: { id: randomUUID() },
        });

        expect(output.certificateIdentities).toEqual([{
            attributes: {
                trustAnchor: 'partner-ca',
                type: 'subject',
                value: 'CN=etl, O=Example',
            },
        }]);
    });

    it.each([
        ['a missing anchor', { type: 'subject', value: 'CN=etl' }, 'trustAnchor'],
        ['a malformed anchor name', {
            trustAnchor: 'partner ca',
            type: 'subject',
            value: 'CN=etl',
        }, 'trustAnchor'],
        ['a certificate instead of a value', {
            trustAnchor: 'partner-ca',
            type: 'subject',
            certificate: 'a'.repeat(64),
        }, 'value'],
        ['a subject it can not read', {
            trustAnchor: 'partner-ca',
            type: 'subject',
            value: 'etl',
        }, 'value'],
        ['a subject that is too long', {
            trustAnchor: 'partner-ca',
            type: 'subject',
            value: `CN=${'a'.repeat(600)}`,
        }, 'value'],
        ['a missing type', { trustAnchor: 'partner-ca', value: 'CN=etl' }, 'type'],
        ['an unknown type', {
            trustAnchor: 'partner-ca',
            type: 'email',
            value: 'a@b.de',
        }, 'type'],
        ['a missing value', { trustAnchor: 'partner-ca', type: 'dns' }, 'value'],
        ['a wildcard', {
            trustAnchor: 'partner-ca',
            type: 'dns',
            value: '*.example.com',
        }, 'value'],
        ['a relative uri', {
            trustAnchor: 'partner-ca',
            type: 'uri',
            value: '/etl',
        }, 'value'],
    ])('should refuse %s at its field', async (_label, attributes, field) => {
        const error = await run(attributes).catch((e: unknown) => e);

        if (!isValidupError(error)) {
            throw new Error('The run did not reject with a ValidupError.');
        }

        expect(flattenIssueItems(error.issues).map((issue) => issue.path))
            .toEqual([['certificateIdentities', 0, 'attributes', field]]);
    });

    it.each([
        ['dns', 'ETL.example.com.', 'etl.example.com'],
        ['uri', 'spiffe://Example.org/Etl', 'spiffe://Example.org/Etl'],
    ])('should canonicalize a %s', async (type, value, expected) => {
        const output = await run({
            trustAnchor: 'partner-ca',
            type,
            value,
        });

        expect(output.certificateIdentities![0]!.attributes.value).toEqual(expected);
    });

    it('should keep one value under two types apart', () => {
        const declare = (type: 'dns' | 'uri') => ({
            attributes: {
                trustAnchor: 'partner-ca',
                type,
                value: 'a:b',
            },
        });

        expect(mergeProvisioningEntities([declare('dns')], [declare('uri')])).toEqual([declare('dns'), declare('uri')]);
    });

    it('should fold an identity two sources declare and keep others apart', () => {
        const declare = (trustAnchor: string, value: string, type = 'createOnly') => ({
            strategy: { type },
            attributes: {
                trustAnchor,
                type: 'subject',
                value,
            },
        }) as ClientCertificateIdentityProvisioningEntity;

        const merged = mergeProvisioningEntities(
            [declare('partner-ca', 'CN=etl'), declare('partner-ca', 'CN=backup')],
            [declare('partner-ca', 'CN=etl', 'absent'), declare('other-ca', 'CN=etl')],
        );

        expect(merged).toEqual([
            declare('partner-ca', 'CN=etl', 'absent'),
            declare('partner-ca', 'CN=backup'),
            declare('other-ca', 'CN=etl'),
        ]);
    });
});

describe('core/provisioning/entities client-owned relations', () => {
    it('should keep the client permissions and roles a client declares', async () => {
        const output = await new ClientProvisioningRelationsValidator().run(
            {
                clientPermissions: { 'blog-console': ['post_read'] },
                clientRoles: { 'blog-console': ['blog-editor'] },
            },
            { group: ValidatorGroup.PROVISIONING },
        );

        expect(output).toEqual({
            clientPermissions: { 'blog-console': ['post_read'] },
            clientRoles: { 'blog-console': ['blog-editor'] },
        });
    });

    it('should keep the client permissions a role declares', async () => {
        const output = await new RoleProvisioningRelationsValidator().run(
            { clientPermissions: { 'blog-console': ['*'] } },
            { group: ValidatorGroup.PROVISIONING },
        );

        expect(output).toEqual({ clientPermissions: { 'blog-console': ['*'] } });
    });

    it('should refuse a client permission list that is not a list', async () => {
        await expect(new RoleProvisioningRelationsValidator().run(
            { clientPermissions: { 'blog-console': 'post_read' } } as never,
            { group: ValidatorGroup.PROVISIONING },
        )).rejects.toThrow();
    });

    it('should refuse client permissions on a global role', async () => {
        await expect(new RootProvisioningValidator().run(
            {
                roles: [{
                    attributes: { name: 'operator' },
                    relations: { clientPermissions: { 'blog-console': ['*'] } },
                }],
            },
            { group: ValidatorGroup.PROVISIONING },
        )).rejects.toThrow();
    });

    it('should keep a global role without client permissions', async () => {
        const output = await new RootProvisioningValidator().run(
            {
                roles: [{
                    attributes: { name: 'operator' },
                    relations: { globalPermissions: ['*'] },
                }],
            },
            { group: ValidatorGroup.PROVISIONING },
        );

        expect(output.roles![0]!.relations).toEqual({ globalPermissions: ['*'] });
    });
});

describe('core/provisioning/entities/client globalScopes', () => {
    const run = (globalScopes: string[]) => new ClientProvisioningRelationsValidator().run(
        { globalScopes } as ClientProvisioningRelations,
        { group: ValidatorGroup.PROVISIONING },
    );

    it('should refuse the old name of the profile scope and name the new one', async () => {
        const error = await run(['openid', 'identity']).then(() => undefined, (e: unknown) => e);

        expect(isValidupError(error)).toBe(true);
        expect(flattenIssueItems((error as any).issues).map((issue) => issue.message).join()).toContain('use profile');
    });

    it('should accept the profile scope', async () => {
        expect((await run(['openid', 'profile'])).globalScopes).toEqual(['openid', 'profile']);
    });
});
