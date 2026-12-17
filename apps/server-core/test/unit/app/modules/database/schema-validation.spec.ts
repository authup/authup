/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { and, defineSchema, eq } from '@rapiq/core';
import { DataSource } from 'typeorm';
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
    ClientPermissionEntity,
    ClientRoleEntity,
    ClientScopeEntity,
    ClientTokenExchangeCapabilityEntity,
    ConsentEntity,
    EventEntity,
    EventReferenceEntity,
    IdentityProviderAccountEntity,
    IdentityProviderAttributeEntity,
    IdentityProviderAttributeMappingEntity,
    IdentityProviderEntity,
    IdentityProviderPermissionMappingEntity,
    IdentityProviderRoleMappingEntity,
    KeyEntity,
    PathEntity,
    PermissionEntity,
    PermissionPolicyEntity,
    PolicyAttributeEntity,
    PolicyEntity,
    RealmAttributeEntity,
    RealmEntity,
    RoleAttributeEntity,
    RoleEntity,
    RolePermissionEntity,
    ScopeEntity,
    SessionEntity,
    SessionTokenEntity,
    TrustAnchorEntity,
    UserAttributeEntity,
    UserAuthenticatorEntity,
    UserEntity,
    UserPermissionEntity,
    UserRoleEntity,
} from '../../../../../src/adapters/database/domains/index.ts';
import { assertSchemaMatchesEntity } from '@rapiq/adapter-typeorm';
import { assertSchemaFieldsCoverEntity, validateEntitySchemas } from '../../../../../src/app/modules/database/repositories/schema-validation.ts';

describe('app/modules/database/repositories/schema-validation', () => {
    let dataSource : DataSource;

    // metadata-only DataSource (no synchronize) — validation reads the
    // entity metadata, never the tables.
    beforeAll(async () => {
        dataSource = new DataSource({
            type: 'better-sqlite3',
            database: ':memory:',
            entities: [
                ClientEntity,
                ClientCertificateIdentityEntity,
                ClientPermissionEntity,
                ClientRoleEntity,
                ClientScopeEntity,
                ClientTokenExchangeCapabilityEntity,
                ConsentEntity,
                EventEntity,
                EventReferenceEntity,
                IdentityProviderAccountEntity,
                IdentityProviderAttributeEntity,
                IdentityProviderAttributeMappingEntity,
                IdentityProviderEntity,
                IdentityProviderPermissionMappingEntity,
                IdentityProviderRoleMappingEntity,
                KeyEntity,
                PathEntity,
                PermissionEntity,
                PermissionPolicyEntity,
                PolicyAttributeEntity,
                PolicyEntity,
                RealmAttributeEntity,
                RealmEntity,
                RoleAttributeEntity,
                RoleEntity,
                RolePermissionEntity,
                ScopeEntity,
                SessionEntity,
                SessionTokenEntity,
                TrustAnchorEntity,
                UserAttributeEntity,
                UserAuthenticatorEntity,
                UserEntity,
                UserPermissionEntity,
                UserRoleEntity,
            ],
        });
        await dataSource.initialize();
    });

    afterAll(async () => {
        await dataSource.destroy();
    });

    it('should accept every registered entity schema', () => {
        expect(() => validateEntitySchemas(dataSource)).not.toThrow();
    });

    it('should reject an allow-listed key unknown to the entity', () => {
        const schema = defineSchema({
            name: 'drifted',
            filters: { allowed: ['id', 'renamedAway'] },
        });

        expect(() => assertSchemaMatchesEntity(schema, dataSource.getMetadata(RoleEntity)))
            .toThrowError(/renamedAway/);
    });

    it('should accept dotted keys headed by a relation and reject others', () => {
        const valid = defineSchema({
            name: 'dotted-valid',
            sorts: { allowed: ['realm.name'] },
        });

        expect(() => assertSchemaMatchesEntity(valid, dataSource.getMetadata(RoleEntity)))
            .not.toThrow();

        const invalid = defineSchema({
            name: 'dotted-invalid',
            sorts: { allowed: ['unknownRelation.name'] },
        });

        expect(() => assertSchemaMatchesEntity(invalid, dataSource.getMetadata(RoleEntity)))
            .toThrowError(/unknownRelation.name/);
    });

    it('should validate the fields of a filters default condition tree', () => {
        const valid = defineSchema({
            name: 'filters-default-valid',
            filters: { default: and(eq('name', 'admin'), eq('realm.name', 'master')) },
        });

        expect(() => assertSchemaMatchesEntity(valid, dataSource.getMetadata(RoleEntity)))
            .not.toThrow();

        const invalid = defineSchema({
            name: 'filters-default-invalid',
            filters: { default: and(eq('name', 'admin'), eq('renamedAway', 'x')) },
        });

        expect(() => assertSchemaMatchesEntity(invalid, dataSource.getMetadata(RoleEntity)))
            .toThrowError(/renamedAway/);
    });

    it('should validate sort default keys', () => {
        const valid = defineSchema({
            name: 'sort-default-valid',
            sorts: { default: { updatedAt: 'DESC' } },
        });

        expect(() => assertSchemaMatchesEntity(valid, dataSource.getMetadata(RoleEntity)))
            .not.toThrow();

        const invalid = defineSchema({
            name: 'sort-default-invalid',
            sorts: { default: { renamedAway: 'DESC' } },
        });

        expect(() => assertSchemaMatchesEntity(invalid, dataSource.getMetadata(RoleEntity)))
            .toThrowError(/renamedAway/);
    });

    it('should accept relation names in the relations allow-list only', () => {
        const relation = defineSchema({
            name: 'relations-ok',
            relations: { allowed: ['realm'] },
        });

        expect(() => assertSchemaMatchesEntity(relation, dataSource.getMetadata(RoleEntity)))
            .not.toThrow();

        const field = defineSchema({
            name: 'relation-as-field',
            fields: { allowed: ['realm'] },
        });

        expect(() => assertSchemaMatchesEntity(field, dataSource.getMetadata(RoleEntity)))
            .toThrowError(/realm/);
    });

    it('should reject a schema whose fields omit a selectable column', () => {
        const schema = defineSchema({
            name: 'fields-incomplete',
            fields: {
                allowed: [
                    'id',
                    'name',
                    'displayName',
                    'target',
                    'description',
                    'clientId',
                    'createdAt',
                    'updatedAt',
                ],
            },
        });

        expect(() => assertSchemaFieldsCoverEntity('fields-incomplete', schema, dataSource.getMetadata(RoleEntity)))
            .toThrowError(/builtIn, realmId/);
    });

    it('should not require select:false columns to be declared', () => {
        const schema = defineSchema({
            name: 'fields-hidden-columns',
            fields: {
                default: [
                    'id',
                    'kind',
                    'name',
                    'parameters',
                    'confirmed',
                    'lastUsedAt',
                    'userId',
                    'realmId',
                    'createdAt',
                    'updatedAt',
                ],
            },
        });

        expect(() => assertSchemaFieldsCoverEntity('fields-hidden-columns', schema, dataSource.getMetadata(UserAuthenticatorEntity)))
            .not.toThrow();
    });

    /**
     * The index backing rule moved upstream in rapiq 2.1.0 (#902): it is
     * enforced by `assertSchemaMatchesEntity` itself, so these pin the
     * behaviour authup depends on rather than a local implementation.
     */
    it('should accept declared indexes backed by a primary key, unique or index prefix', () => {
        const schema = defineSchema({
            name: 'indexes-backed',
            // [id] = PK; [name, clientId] = leftmost prefix of
            // UNIQUE(name, clientId, realmId); [realmId] = single index
            indexes: [['id'], ['name', 'clientId'], ['realmId']],
        });

        expect(() => assertSchemaMatchesEntity(schema, dataSource.getMetadata(RoleEntity)))
            .not.toThrow();
    });

    it('should reject a declared index the entity does not back', () => {
        const schema = defineSchema({
            name: 'indexes-unbacked',
            // name + realmId skips the unique's middle column (clientId),
            // so no structure serves the combination as declared
            indexes: [['name', 'realmId'], ['description']],
        });

        expect(() => assertSchemaMatchesEntity(schema, dataSource.getMetadata(RoleEntity)))
            .toThrowError(/\(name, realmId\), \(description\)/);
    });
});
