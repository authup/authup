/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { AuthupError } from '@authup/errors';
import type { Key } from '@authup/core-kit';
import { KeyStatus  } from '@authup/core-kit';
import { arrayBufferToBase64, createNanoID, isUUID } from '@authup/kit';
import {
    AsymmetricKey,
    CryptoAsymmetricAlgorithm,
    type ISymmetricCipher,
    type Logger,
    createAsymmetricKeyPair,
} from '@authup/server-kit';
import type { EntityRepositoryLockMode } from 'repoly';
import { JWKType, JWKUse, JWTAlgorithm } from '@authup/specs';
import type { DataSource, EntityManager, Repository } from 'typeorm';
import { Like } from 'typeorm';
import { getRandomValues } from 'uncrypto';
import {
    ClientEntity,
    IdentityProviderAttributeEntity,
    KeyEntity,
    RealmEntity,
    UserAuthenticatorEntity,
} from '../../../../../adapters/database/index.ts';
import type { IKeyRepository, IKeyStore } from '../../../../../core/index.ts';
import {
    REALM_CIPHER_BLOB_VERSION,
    isWrappedKeyMaterial,
    unwrapKeyMaterial,
    wrapKeyMaterial,
} from '../../../../../core/index.ts';
import { EntityRepositoryAdapter } from '../entity/index.ts';
import { createRealmNameResolver } from '../realm/repository.ts';

export type KeyRepositoryAdapterOptions = {
    /**
     * Optional KEK (config secretsEncryptionKey) — when present, key
     * material is persisted wrapped and unwrapped transparently on read.
     */
    secretsCipher?: ISymmetricCipher | null,
    logger?: Logger,
};

/**
 * One adapter, two ports: the entity CRUD surface (IKeyRepository) for the
 * key management API and the material-resolving store (IKeyStore) for the
 * signer / verifier / realm cipher. Entity reads never select
 * decryptionKey; only the IKeyStore surface hands out (unwrapped) material.
 */
export class KeyRepositoryAdapter extends EntityRepositoryAdapter<KeyEntity> implements IKeyRepository, IKeyStore {
    protected secretsCipher : ISymmetricCipher | null;

    protected logger? : Logger;

    /**
     * In-flight mints keyed `<realmId>:<use>` — see {@link mintExclusive}.
     */
    protected mints : Map<string, Promise<Key>> = new Map();

    constructor(dataSource: DataSource | EntityManager, options: KeyRepositoryAdapterOptions = {}) {
        super(dataSource.getRepository(KeyEntity), {
            alias: 'keyEntity',
            target: KeyEntity,
            entity: 'key',
            realmRepository: createRealmNameResolver(dataSource.getRepository(RealmEntity)),
        });

        this.secretsCipher = options.secretsCipher ?? null;
        this.logger = options.logger;
    }

    // ------------------------------------------------------------------
    // IKeyStore — material resolution (signer / verifier / realm cipher)
    // ------------------------------------------------------------------

    protected findActiveKey(realmId: string, use: `${JWKUse}`) : Promise<KeyEntity | null> {
        return this.repository.findOne({
            select: {
                id: true,
                name: true,
                type: true,
                use: true,
                status: true,
                signatureAlgorithm: true,
                encryptionKey: true,
                decryptionKey: true,
                realmId: true,
            },
            where: {
                realmId,
                use,
                status: KeyStatus.ACTIVE,
            },
            // createdAt + id break priority ties deterministically, so key
            // selection stays stable whenever a realm holds several active
            // keys (a rotation in progress, or a cross-process mint race).
            order: {
                priority: 'DESC',
                createdAt: 'DESC',
                id: 'ASC',
            },
        });
    }

    async resolveOrCreate(realmId: string, use: `${JWKUse}`): Promise<Key> {
        const entity = await this.findActiveKey(realmId, use);

        if (entity) {
            return this.afterLoad(this.repository, entity);
        }

        return this.mintExclusive(realmId, use);
    }

    /**
     * Minting is check-then-act (read, count, insert), and the callers are
     * hot paths — the token signer resolves a signature key for EVERY
     * issuance, the realm cipher an encryption key for every MFA seed — so
     * a freshly created realm routinely takes several simultaneous calls
     * and each one would insert its own key. Concurrent mints for one
     * (realm, use) therefore share a single in-flight promise.
     *
     * The map is per adapter instance, and the store is a DI singleton, so
     * it is scoped to one application: two applications in one process
     * (the test suite) never share mint state. Separate PROCESSES can still
     * race, which is why the duplicate stays tolerable rather than fatal —
     * both keys are published in JWKS and verify, and `findActiveKey`
     * orders deterministically, so a duplicate costs a redundant row, not
     * a broken token.
     */
    protected mintExclusive(realmId: string, use: `${JWKUse}`) : Promise<Key> {
        const cacheKey = `${realmId}:${use}`;

        const inFlight = this.mints.get(cacheKey);

        if (inFlight) {
            return inFlight;
        }

        const promise = this.mint(realmId, use);

        this.mints.set(cacheKey, promise);

        return promise.finally(() => {
            this.mints.delete(cacheKey);
        });
    }

    protected async mint(realmId: string, use: `${JWKUse}`) : Promise<Key> {
        const { repository } = this;

        // Re-read under the guard: the caller's lookup may predate a mint
        // that has since completed and left the map, so the in-flight
        // check alone would not see it.
        const entity = await this.findActiveKey(realmId, use);

        if (entity) {
            return this.afterLoad(repository, entity);
        }

        const total = await repository.countBy({ realmId, use });

        if (total > 0) {
            // an admin who disabled every key meant it — do not silently
            // re-mint around the kill switch.
            throw new AuthupError(
                `No active ${use} key is available for realm ${realmId} ` +
                `(${total} key(s) exist, none active).`,
            );
        }

        if (use === JWKUse.ENCRYPTION) {
            return this.createEncryptionKey(repository, realmId);
        }

        return this.createSignatureKey(repository, realmId);
    }

    async resolveById(id: string): Promise<Key | null> {
        const { repository } = this;

        // `id` reaches here from an attacker-controlled JWT `kid` header on the
        // token-verification hot path. A non-UUID value binds against a
        // postgres `uuid` column as a driver-level type error (500) instead of
        // a clean miss — short-circuit to "not found" so a garbage kid is a
        // plain verification failure.
        if (!isUUID(id)) {
            return null;
        }

        const entity = await repository.findOne({
            select: {
                id: true,
                name: true,
                type: true,
                use: true,
                status: true,
                signatureAlgorithm: true,
                encryptionKey: true,
                decryptionKey: true,
                realmId: true,
            },
            where: { id },
        });

        if (!entity) {
            return null;
        }

        return this.afterLoad(repository, entity);
    }

    protected async createSignatureKey(
        repository: Repository<KeyEntity>,
        realmId: string,
    ) : Promise<Key> {
        const keyPair = await createAsymmetricKeyPair({ name: CryptoAsymmetricAlgorithm.RSASSA_PKCS1_V1_5 });

        const privateKeyContainer = new AsymmetricKey(keyPair.privateKey);
        const publicKeyContainer = new AsymmetricKey(keyPair.publicKey);

        const material = await privateKeyContainer.toBase64();

        const entity = repository.create({
            name: this.generateName(JWKUse.SIGNATURE),
            type: JWKType.RSA,
            use: JWKUse.SIGNATURE,
            status: KeyStatus.ACTIVE,
            decryptionKey: await this.protect(material),
            encryptionKey: await publicKeyContainer.toBase64(),
            realmId,
            signatureAlgorithm: `${JWTAlgorithm.RS256}`,
        });

        await repository.save(entity);

        // hand the caller usable material regardless of the persisted form.
        entity.decryptionKey = material;

        return entity;
    }

    protected async createEncryptionKey(
        repository: Repository<KeyEntity>,
        realmId: string,
    ) : Promise<Key> {
        const raw = new Uint8Array(32);

        getRandomValues(raw);

        const material = arrayBufferToBase64(raw.buffer);

        const entity = repository.create({
            name: this.generateName(JWKUse.ENCRYPTION),
            type: JWKType.OCT,
            use: JWKUse.ENCRYPTION,
            status: KeyStatus.ACTIVE,
            decryptionKey: await this.protect(material),
            encryptionKey: null,
            realmId,
            signatureAlgorithm: null,
        });

        await repository.save(entity);

        entity.decryptionKey = material;

        return entity;
    }

    protected generateName(use: `${JWKUse}`) : string {
        return `${use}-${createNanoID(10)}`;
    }

    protected async afterLoad(
        repository: Repository<KeyEntity>,
        entity: KeyEntity,
    ) : Promise<Key> {
        if (!entity.decryptionKey) {
            return entity;
        }

        if (isWrappedKeyMaterial(entity.decryptionKey)) {
            entity.decryptionKey = await unwrapKeyMaterial(this.secretsCipher, entity.decryptionKey);

            return entity;
        }

        if (this.secretsCipher) {
            // lazy wrap-on-read: a KEK added to a running deployment
            // hardens existing rows without a migration step. Best-effort —
            // the material stays readable either way.
            const material = entity.decryptionKey;

            try {
                await repository.update(entity.id, { decryptionKey: await wrapKeyMaterial(this.secretsCipher, material) });
            } catch (e) {
                // Best-effort — the material stays readable and the next read
                // retries. Surface it though: a persistent failure (e.g. a
                // read-only replica) means the row is never hardened at rest.
                this.logger?.warn(`Failed to wrap key material at rest for key ${entity.id}.`, { error: e });
            }

            entity.decryptionKey = material;
        }

        return entity;
    }

    protected async protect(material: string) : Promise<string> {
        if (!this.secretsCipher) {
            return material;
        }

        return wrapKeyMaterial(this.secretsCipher, material);
    }

    // ------------------------------------------------------------------
    // IKeyRepository — entity CRUD surface (key management API)
    // ------------------------------------------------------------------

    protected override async saveRow(entity: KeyEntity): Promise<KeyEntity> {
        return this.writeProtected(entity, (row) => super.saveRow(row));
    }

    protected override async insertRow(entity: KeyEntity): Promise<KeyEntity> {
        return this.writeProtected(entity, (row) => super.insertRow(row));
    }

    /**
     * Write a key with its material wrapped, and hand it back usable.
     */
    private async writeProtected(
        entity: KeyEntity,
        write: (entity: KeyEntity) => Promise<KeyEntity>,
    ): Promise<KeyEntity> {
        const material = entity.decryptionKey;

        if (!material || isWrappedKeyMaterial(material)) {
            return write(entity);
        }

        entity.decryptionKey = await this.protect(material);

        const saved = await write(entity);

        saved.decryptionKey = material;

        return saved;
    }

    async countBlobReferences(keyId: string): Promise<number> {
        // every consumer of the realm cipher: the MFA seeds, the client
        // secrets stored in encrypted mode and the identity-provider
        // secrets (the OAuth2 client secret, the LDAP bind password).
        const prefix = `${REALM_CIPHER_BLOB_VERSION}.${keyId}.`;
        const pattern = Like(`${prefix}%`);
        const { manager } = this.repository;
        const [authenticators, clients, providerAttributes] = await Promise.all([
            manager.getRepository(UserAuthenticatorEntity).countBy({ secret: pattern }),
            manager.getRepository(ClientEntity).countBy({ secret: pattern }),
            // a legacy row (#4004) holds the secret JSON-quoted (#3671)
            manager.getRepository(IdentityProviderAttributeEntity)
                .createQueryBuilder('attribute')
                .where('attribute.value LIKE :raw OR attribute.value LIKE :quoted', {
                    raw: `${prefix}%`,
                    quoted: `"${prefix}%`,
                })
                .getCount(),
        ]);

        return authenticators + clients + providerAttributes;
    }

    async findHighestPriority(realmId: string, use: string): Promise<number | null> {
        return this.repository.maximum('priority', { realmId, use: use as `${JWKUse}` });
    }

    override withManager(
        manager: EntityManager,
        lock: EntityRepositoryLockMode = this.options.lock ?? 'none',
    ): this {
        const instance = new KeyRepositoryAdapter(manager, {
            secretsCipher: this.secretsCipher,
            logger: this.logger,
        }) as this;

        instance.options = { ...this.options, lock };

        return instance;
    }
}
