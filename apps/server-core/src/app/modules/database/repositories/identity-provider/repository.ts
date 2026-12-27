/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IdentityProvider, IdentityProviderProtocol, Realm } from '@authup/core-kit';
import type { EntityRepositoryLockMode } from 'repoly';
import type { EntityManager, Repository } from 'typeorm';
import { IDENTITY_PROVIDER_PROPERTY_NAMES } from '@authup/core-kit';
import type {
    IIdentityProviderRepository,
    IRealmCipher,
    IdentityProviderSaveOptions,
    RealmReadOptions,
} from '../../../../../core/index.ts';
import {
    IDENTITY_PROVIDER_SECRET_ATTRIBUTES,
    isRealmCipherBlob,
    isRealmCipherBlobError,
} from '../../../../../core/index.ts';
import { IdentityProviderEntity, RealmEntity } from '../../../../../adapters/database/domains/index.ts';
import { hydrateAttributeStore, saveWithAttributeStore } from '@repoly/typeorm';
import { IDENTITY_PROVIDER_ATTRIBUTE_STORE } from '../attribute/store.ts';
import { EntityRepositoryAdapter } from '../entity/index.ts';
import { createRealmNameResolver } from '../realm/repository.ts';

export type IdentityProviderRepositoryAdapterContext = {
    repository: Repository<IdentityProvider>,
    realmRepository: Repository<Realm>,
    /**
     * Encrypts the secret-bearing attributes
     * (`IDENTITY_PROVIDER_SECRET_ATTRIBUTES`) at rest under the provider
     * realm's encryption key. Without it the adapter writes them as given
     * and drops a stored blob it cannot decrypt.
     */
    cipher?: IRealmCipher,
};

export class IdentityProviderRepositoryAdapter extends EntityRepositoryAdapter<IdentityProvider>
    implements IIdentityProviderRepository {
    private readonly cipher?: IRealmCipher;

    constructor(ctx: IdentityProviderRepositoryAdapterContext) {
        super(ctx.repository, {
            alias: 'provider',
            target: IdentityProviderEntity,
            entity: 'identity provider',
            realmRepository: createRealmNameResolver(ctx.realmRepository),
            attributes: IDENTITY_PROVIDER_ATTRIBUTE_STORE,
        });

        this.cipher = ctx.cipher;
    }

    /**
     * A row read by id or name carries its settings, hydrated by the
     * base class, with the secrets decrypted.
     */
    protected override async extendOne(entity: IdentityProvider): Promise<void> {
        await this.reveal(entity);
    }

    /**
     * A list serves the settings a query asked for and the schema gate let
     * through: a secret among them is decrypted.
     */
    protected override async extendMany(entities: IdentityProvider[]): Promise<void> {
        for (const entity of entities) {
            await this.reveal(entity);
        }
    }

    /**
     * The secrets are encrypted for the write; the entity hands back the
     * stored settings, the secrets decrypted. A protocol switch deletes the
     * settings no key of the new protocol names.
     */
    override async save(entity: IdentityProvider, options: IdentityProviderSaveOptions = {}): Promise<IdentityProvider> {
        let replace : ((name: string) => boolean) | undefined;

        if (options.protocolSwitch) {
            const names : readonly string[] = entity.protocol ? IDENTITY_PROVIDER_PROPERTY_NAMES[entity.protocol] : [];

            replace = (name) => !names.includes(name);
        }

        return this.persist(() => this.saveRow(entity, replace));
    }

    protected override async saveRow(
        entity: IdentityProvider,
        replace?: (name: string) => boolean,
    ): Promise<IdentityProvider> {
        return this.writeProtected(entity, (row) => saveWithAttributeStore(
            this.repository,
            IDENTITY_PROVIDER_ATTRIBUTE_STORE,
            row,
            { replace },
        ));
    }

    protected override async insertRow(entity: IdentityProvider): Promise<IdentityProvider> {
        return this.writeProtected(entity, (row) => super.insertRow(row));
    }

    /**
     * Every write of a row passes here, the bulk ones included, so no secret
     * is stored as given.
     */
    private async writeProtected(
        entity: IdentityProvider,
        write: (entity: IdentityProvider) => Promise<IdentityProvider>,
    ): Promise<IdentityProvider> {
        await this.protect(entity);

        const saved = await write(entity);

        await this.reveal(saved);

        return saved;
    }

    async findByProtocol(
        protocol: IdentityProviderProtocol,
        options: RealmReadOptions = {},
    ): Promise<IdentityProvider[]> {
        const qb = this.repository.createQueryBuilder('provider');

        qb.where('provider.protocol = :protocol', { protocol });

        if (options.realmKey) {
            const realmId = await this.realmRepository?.resolveId(options.realmKey);

            if (!realmId) {
                return [];
            }

            qb.andWhere('provider.realmId = :realmId', { realmId });
        }

        const entities = await qb.getMany();

        await hydrateAttributeStore(this.repository.manager, IDENTITY_PROVIDER_ATTRIBUTE_STORE, entities);

        for (const entity of entities) {
            await this.reveal(entity);
        }

        return entities;
    }

    /**
     * Encrypt the secrets of an entity for storage. The input is never sniffed: every
     * value a caller writes is a plaintext (a read reveals, so nothing
     * echoes a blob back), and a secret that happens to start with the
     * blob prefix must round-trip like any other rather than be stored
     * raw and dropped by the next read. Without a cipher the value is
     * stored as given, which is the pre-plan-070 behaviour.
     */
    private async protect(entity: IdentityProvider): Promise<void> {
        if (!this.cipher) {
            return;
        }

        const record = entity as unknown as Record<string, unknown>;

        for (const name of IDENTITY_PROVIDER_SECRET_ATTRIBUTES) {
            const value = record[name];

            if (typeof value === 'string' && value.length > 0) {
                record[name] = await this.cipher.encrypt(value, entity.realmId);
            }
        }
    }

    /**
     * Decrypt the secret-bearing settings a read loaded onto the
     * entity. A legacy plaintext passes through untouched and is encrypted
     * by the next save. A blob the cipher cannot open (an unknown, disabled
     * or foreign key) is dropped: the provider stays readable, the secret is
     * not recoverable right now, and a login through it fails closed rather
     * than presenting ciphertext to the upstream.
     */
    private async reveal(entity: IdentityProvider): Promise<void> {
        const record = entity as unknown as Record<string, unknown>;

        for (const name of IDENTITY_PROVIDER_SECRET_ATTRIBUTES) {
            const value = record[name];

            if (typeof value !== 'string' || !isRealmCipherBlob(value)) {
                continue;
            }

            // a projection may leave the realm out, whose key the blob is bound to
            if (!this.cipher || !entity.realmId) {
                Reflect.deleteProperty(record, name);

                continue;
            }

            try {
                record[name] = await this.cipher.decrypt(value, entity.realmId);
            } catch (e) {
                if (!isRealmCipherBlobError(e)) {
                    throw e;
                }

                Reflect.deleteProperty(record, name);
            }
        }
    }

    override withManager(
        manager: EntityManager,
        lock: EntityRepositoryLockMode = this.options.lock ?? 'none',
    ): this {
        const instance = new IdentityProviderRepositoryAdapter({
            repository: manager.getRepository(IdentityProviderEntity),
            realmRepository: manager.getRepository(RealmEntity),
            cipher: this.cipher,
        }) as this;

        instance.options = { ...this.options, lock };

        return instance;
    }
}
