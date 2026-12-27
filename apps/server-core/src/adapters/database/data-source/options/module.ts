/*
 * Copyright (c) 2022-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { AuthupError } from '@authup/errors';
import path from 'node:path';
import type { DataSourceOptions } from 'typeorm';
import {
    CodeTransformation,
    OptionsError,
    assertEnvDataSourceOptions,
    isCodeTransformation,
    pinTimezone,
    readDataSourceOptionsFromEnv,
} from 'typeorm-extension';
import {
    ClientCertificateIdentityEntity,
    ClientCertificateIdentitySubscriber,
    ClientEntity,
    ClientPermissionEntity,
    ClientPermissionSubscriber,
    ClientRoleEntity,
    ClientRoleSubscriber,
    ClientScopeEntity,
    ClientScopeSubscriber,
    ClientSubscriber,
    ClientTokenExchangeCapabilityEntity,
    ClientTokenExchangeCapabilitySubscriber,
    ConsentEntity,
    ConsentEntitySubscriber,
    EventAggregateEntity,
    EventEntity,
    EventReferenceEntity,
    IdentityProviderAccountEntity,
    IdentityProviderAccountSubscriber,
    IdentityProviderAttributeEntity,
    IdentityProviderAttributeMappingEntity,
    IdentityProviderAttributeSubscriber,
    IdentityProviderEntity,
    IdentityProviderPermissionMappingEntity,
    IdentityProviderRoleMappingEntity,
    IdentityProviderRoleSubscriber,
    IdentityProviderSubscriber,
    KeyEntity,
    PathEntity,
    PathSubscriber,
    PermissionEntity,
    PermissionPolicyEntity,
    PermissionPolicySubscriber,
    PermissionSubscriber,
    PolicyAttributeEntity,
    PolicyAttributeSubscriber,
    PolicyEntity,
    PolicySubscriber,
    RealmAttributeEntity,
    RealmEntity,
    RealmSubscriber,
    RoleAttributeEntity,
    RoleAttributeSubscriber,
    RoleEntity,
    RolePermissionEntity,
    RolePermissionSubscriber,
    RoleSubscriber,
    ScopeEntity,
    ScopeSubscriber,
    SessionEntity,
    SessionRevocationEntity,
    SessionTokenEntity,
    TrustAnchorEntity,
    UserAttributeEntity,
    UserAttributeSubscriber,
    UserAuthenticatorEntity,
    UserEntity,
    UserPermissionEntity,
    UserPermissionSubscriber,
    UserRoleEntity,
    UserRoleSubscriber,
    UserSubscriber,
} from '../../domains/index.ts';
import { PrimaryKeySubscriber } from '../../subscriber/index.ts';
import { DIST_PATH, SRC_PATH } from '../../../../path.ts';

const DATABASE_TYPE_HINT = 'Set DB_TYPE to "postgres" or "mysql", together with DB_HOST, DB_PORT, DB_USERNAME, DB_PASSWORD and DB_DATABASE.';

const NO_DATABASE_CONFIGURED = `No database is configured. ${DATABASE_TYPE_HINT}`;

/**
 * typeorm qualifies its own tables with a postgres `schema` (`DB_SCHEMA`) but
 * never sets the search_path, so every unqualified migration statement would
 * land in `public` while the entities read the schema (#3849). The schema
 * goes first on the search_path, `public` after it for the `uuid-ossp`
 * functions. A search_path the caller set wins. It runs after the timezone
 * pin, which moves the startup options in effect into `extra.options`.
 */
function applySchemaSearchPath(options: DataSourceOptions): DataSourceOptions {
    if (options.type !== 'postgres' || !options.schema) {
        return options;
    }

    const extra: Record<string, unknown> = options.extra ?? {};
    const current = typeof extra.options === 'string' ? extra.options : '';

    if (current.includes('search_path')) {
        return options;
    }

    // pg splits startup options on whitespace; a backslash keeps a space.
    const schema = `"${options.schema.replaceAll('"', '""')}"`.replaceAll(' ', '\\ ');

    return {
        ...options,
        extra: {
            ...extra,
            options: `${current} -c search_path=${schema},public`.trim(),
        },
    };
}

export class DataSourceOptionsBuilder {
    buildWithEnv() {
        const options = readDataSourceOptionsFromEnv();

        if (!options) {
            throw new AuthupError(NO_DATABASE_CONFIGURED);
        }

        return this.normalize(options);
    }

    // the application boot path: the `db` config key documents the
    // better-sqlite3 driver default, and DatabaseModule refuses that driver in
    // production downstream. buildWithEnv stays strict for the migration CLI
    // and the CI scripts, which apply no environment check and would otherwise
    // silently target sqlite and report nothing to do.
    buildWithEnvOrDefault() {
        const options = readDataSourceOptionsFromEnv();

        if (options) {
            return this.normalize(options);
        }

        // The default answers "nothing is configured", never a half-written
        // configuration: a non-empty `DB_HOST` or `DB_DATABASE` left without a `DB_TYPE`
        // would otherwise redirect every write to a local file, silently
        // outside production.
        try {
            assertEnvDataSourceOptions();
        } catch (e) {
            if (e instanceof OptionsError) {
                throw new AuthupError(`${e.message} ${DATABASE_TYPE_HINT}`);
            }

            throw e;
        }

        return this.normalize({ type: 'better-sqlite3', database: 'db.sqlite' });
    }

    buildWith(options: DataSourceOptions) {
        return this.normalize(options);
    }

    // ------------------------------------------------------------------

    protected normalize(options: DataSourceOptions) : DataSourceOptions {
        if (
            options.type !== 'mysql' &&
            options.type !== 'postgres' &&
            options.type !== 'better-sqlite3'
        ) {
            throw new AuthupError(`The database type ${options.type} is not supported.`);
        }

        options = {
            ...options,
            logging: false,
            entities: [
                ...(options.entities ? options.entities : []) as string[],
                KeyEntity,

                EventEntity,
                EventReferenceEntity,
                EventAggregateEntity,

                SessionEntity,
                SessionRevocationEntity,
                SessionTokenEntity,

                TrustAnchorEntity,

                ClientEntity,
                ClientCertificateIdentityEntity,
                ClientPermissionEntity,
                ClientRoleEntity,
                ClientScopeEntity,
                ClientTokenExchangeCapabilityEntity,

                ConsentEntity,

                IdentityProviderEntity,
                IdentityProviderAttributeEntity,
                IdentityProviderAccountEntity,
                IdentityProviderRoleMappingEntity,
                IdentityProviderPermissionMappingEntity,
                IdentityProviderAttributeMappingEntity,

                PathEntity,

                PermissionEntity,
                PermissionPolicyEntity,

                PolicyEntity,
                PolicyAttributeEntity,

                RealmEntity,


                RoleEntity,
                RealmAttributeEntity,
                RoleAttributeEntity,
                RolePermissionEntity,

                ScopeEntity,

                UserEntity,
                UserAttributeEntity,
                UserAuthenticatorEntity,
                UserPermissionEntity,
                UserRoleEntity,
            ],
            migrations: [],
            migrationsTransactionMode: 'each',
            subscribers: [
                ...(options.subscribers || []) as string[],
                PrimaryKeySubscriber,
                ClientSubscriber,
                ClientCertificateIdentitySubscriber,
                ClientPermissionSubscriber,
                ClientRoleSubscriber,
                ClientScopeSubscriber,
                ClientTokenExchangeCapabilitySubscriber,

                ConsentEntitySubscriber,

                IdentityProviderSubscriber,
                IdentityProviderAccountSubscriber,
                IdentityProviderAttributeSubscriber,
                IdentityProviderRoleSubscriber,

                PathSubscriber,

                PermissionSubscriber,
                PermissionPolicySubscriber,
                PolicySubscriber,
                PolicyAttributeSubscriber,

                RealmSubscriber,


                RoleSubscriber,
                RoleAttributeSubscriber,
                RolePermissionSubscriber,

                ScopeSubscriber,

                UserSubscriber,
                UserAttributeSubscriber,
                UserPermissionSubscriber,
                UserRoleSubscriber,
            ],
        };

        if (
            options.type === 'mysql' ||
            options.type === 'postgres'
        ) {
            const migrationRoot = isCodeTransformation(CodeTransformation.JUST_IN_TIME) ?
                SRC_PATH :
                DIST_PATH;
            const migrationPath = [
                migrationRoot.split(path.sep).join('/'),
                'adapters/database/migrations',
                options.type,
                '*.{ts,js,mjs}',
            ].join('/');

            Object.assign(options, {
                migrations: [migrationPath],
                migrationsTransactionMode: 'all',
            } as DataSourceOptions);
        }

        // The database stamps zone-less timestamps in its SESSION timezone
        // and the driver reads them in the PROCESS timezone, while the rest
        // of authup assumes UTC (#3641), so all three halves (session,
        // reader, Date writer) are pinned. A setting contradicting the pin
        // fails here rather than being half applied.
        return applySchemaSearchPath(pinTimezone(options, 'UTC'));
    }
}
