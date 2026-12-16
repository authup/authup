/*
 * Copyright (c) 2026-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    Client,
    ClientPermission,
    ClientRole,
    ClientScope,
    Permission,
    Role,
    Scope,
} from '@authup/core-kit';
import { AuthupError } from '@authup/errors';
import { isBCryptHash, pickRecord } from '@authup/kit';
import { ClientCredentialsService } from '../../../authentication/credential/entities/client/module.ts';
import { assertSecretModeExclusive } from '../../../entities/client/service.ts';
import { removeClientOwnedDefinitions } from '../../../entities/client/owned.ts';
import type { IClientRepository, IPermissionRepository, IPolicyRepository } from '../../../entities/index.ts';
import { ensurePath } from '../../../entities/path/helpers.ts';
import type { IPathRepository } from '../../../entities/path/types.ts';
import { isRealmCipherBlob } from '../../../key/realm-cipher.ts';
import type { IRealmCipher } from '../../../key/types.ts';
import type { ClientProvisioningEntity } from '../../entities/client/index.ts';
import type { ClientCertificateIdentityProvisioningEntity } from '../../entities/client-certificate-identity/index.ts';
import type { ClientTokenExchangeCapabilityProvisioningEntity } from '../../entities/client-token-exchange-capability/index.ts';
import type { PermissionProvisioningEntity } from '../../entities/permission/index.ts';
import type { RoleProvisioningEntity } from '../../entities/role/index.ts';
import { ProvisioningEntityStrategyType, normalizeEntityProvisioningStrategy } from '../../strategy/index.ts';
import type { IProvisioningSynchronizer, ProvisioningSynchronizeContext } from '../../types.ts';
import { BaseProvisioningSynchronizer } from '../base.ts';
import { ProvisioningEntityResolver } from '../entity-resolver.ts';
import { ProvisioningJunctionSynchronizer } from '../junction-synchronizer.ts';
import type { ClientProvisioningSynchronizerContext } from './types.ts';

export class ClientProvisioningSynchronizer extends BaseProvisioningSynchronizer<ClientProvisioningEntity> {
    protected clientRepository: IClientRepository;

    protected pathRepository?: IPathRepository;

    protected cipher?: IRealmCipher;

    protected permissionRepository: IPermissionRepository;

    protected policyRepository?: IPolicyRepository;

    protected permissionResolver: ProvisioningEntityResolver<Permission>;

    protected roleResolver: ProvisioningEntityResolver<Role>;

    protected scopeResolver: ProvisioningEntityResolver<Scope>;

    protected permissionJunction: ProvisioningJunctionSynchronizer<ClientPermission>;

    protected roleJunction: ProvisioningJunctionSynchronizer<ClientRole>;

    protected scopeJunction: ProvisioningJunctionSynchronizer<ClientScope>;

    protected policySynchronizer?: ClientProvisioningSynchronizerContext['policySynchronizer'];

    protected permissionSynchronizer: IProvisioningSynchronizer<PermissionProvisioningEntity>;

    protected roleSynchronizer: IProvisioningSynchronizer<RoleProvisioningEntity>;

    protected certificateIdentitySynchronizer: IProvisioningSynchronizer<ClientCertificateIdentityProvisioningEntity>;

    protected tokenExchangeCapabilitySynchronizer: IProvisioningSynchronizer<ClientTokenExchangeCapabilityProvisioningEntity>;

    constructor(ctx: ClientProvisioningSynchronizerContext) {
        super();

        this.clientRepository = ctx.clientRepository;
        this.pathRepository = ctx.pathRepository;
        this.cipher = ctx.cipher;
        this.permissionRepository = ctx.permissionRepository;
        this.policyRepository = ctx.policyRepository;

        this.permissionResolver = new ProvisioningEntityResolver(ctx.permissionRepository);
        this.roleResolver = new ProvisioningEntityResolver(ctx.roleRepository);
        this.scopeResolver = new ProvisioningEntityResolver(ctx.scopeRepository, { clientScoped: false });

        this.permissionJunction = new ProvisioningJunctionSynchronizer({
            repository: ctx.clientPermissionRepository,
            ownerKey: 'clientId',
            ownerRealmKey: 'clientRealmId',
        });
        this.roleJunction = new ProvisioningJunctionSynchronizer({
            repository: ctx.clientRoleRepository,
            ownerKey: 'clientId',
            ownerRealmKey: 'clientRealmId',
        });
        this.scopeJunction = new ProvisioningJunctionSynchronizer({
            repository: ctx.clientScopeRepository,
            ownerKey: 'clientId',
            ownerRealmKey: 'clientRealmId',
        });

        this.policySynchronizer = ctx.policySynchronizer;
        this.permissionSynchronizer = ctx.permissionSynchronizer;
        this.roleSynchronizer = ctx.roleSynchronizer;
        this.certificateIdentitySynchronizer = ctx.certificateIdentitySynchronizer;
        this.tokenExchangeCapabilitySynchronizer = ctx.tokenExchangeCapabilitySynchronizer;
    }

    async synchronize(
        input: ClientProvisioningEntity,
        context?: ProvisioningSynchronizeContext,
    ): Promise<ClientProvisioningEntity> {
        const [output] = await this.synchronizeMany([input], context);

        return output!;
    }

    /**
     * The certificate identities of all clients are bound together, since a
     * subject may move from one client to another. They are bound for the
     * clients saved before one that fails as well, without the removals,
     * which no final step of a realm holds back when there is no context.
     */
    override async synchronizeMany(
        inputs: ClientProvisioningEntity[],
        context?: ProvisioningSynchronizeContext,
    ): Promise<ClientProvisioningEntity[]> {
        const output: ClientProvisioningEntity[] = [];
        const identities: ClientCertificateIdentityProvisioningEntity[] = [];

        const bindIdentities = async (children: ClientCertificateIdentityProvisioningEntity[]) => {
            if (children.length === 0) {
                return;
            }

            await this.bind(async () => {
                await this.certificateIdentitySynchronizer.synchronizeMany(children, context);
            }, context);
        };

        try {
            for (const input of inputs) {
                output.push(await this.synchronizeClient(input, identities, context));
            }
        } catch (e) {
            await bindIdentities(identities.filter((child) => child.strategy?.type !== ProvisioningEntityStrategyType.ABSENT));

            throw e;
        }

        await bindIdentities(identities);

        return output;
    }

    /**
     * Adds the certificate identities to bind to `identities`.
     */
    protected async synchronizeClient(
        input: ClientProvisioningEntity,
        identities: ClientCertificateIdentityProvisioningEntity[],
        context?: ProvisioningSynchronizeContext,
    ): Promise<ClientProvisioningEntity> {
        this.canonicalizeName(input.attributes);
        await this.protectSecret(input.attributes);

        const strategy = normalizeEntityProvisioningStrategy(input.strategy);

        let attributes = await this.clientRepository.findOneBy({
            name: input.attributes.name,
            realmId: input.attributes.realmId || null,
        });

        if (strategy.type === ProvisioningEntityStrategyType.ABSENT) {
            if (attributes) {
                if (this.policyRepository) {
                    await removeClientOwnedDefinitions(attributes, {
                        repository: this.clientRepository,
                        permissionRepository: this.permissionRepository,
                        policyRepository: this.policyRepository,
                    });
                }

                await this.clientRepository.remove(attributes);
            }

            return {
                ...input,
                attributes: attributes || input.attributes,
            };
        }

        let created = false;

        if (attributes) {
            switch (strategy.type) {
                case ProvisioningEntityStrategyType.MERGE: {
                    await this.resolvePath(input);

                    // Declaring `relations.path` IS the ask, so a selective
                    // merge carries the folder whether or not its list names
                    // `pathId` (#3632).
                    const keys = strategy.attributes && input.relations && input.relations.path ?
                        [...strategy.attributes, 'pathId' as const] :
                        strategy.attributes;

                    attributes = this.clientRepository.merge(
                        attributes,
                        keys ?
                            pickRecord(input.attributes, keys) :
                            input.attributes,
                    );
                    attributes = await this.clientRepository.save(attributes);

                    break;
                }
                case ProvisioningEntityStrategyType.REPLACE:
                    await this.resolvePath(input);
                    input.attributes.id = attributes.id;
                    attributes = await this.clientRepository.save(this.clientRepository.create(input.attributes));

                    break;
            }
        } else {
            created = true;
            await this.resolvePath(input);
            attributes = await this.clientRepository.save(this.clientRepository.create(input.attributes));
        }

        // createOnly leaves a row it did not create alone, and that includes
        // its role, permission and scope bindings and its certificate
        // identities, unless the row is built in: only provisioning writes
        // one, so its bindings are the file's to extend. The containers below
        // are the client's own roles and permissions and stay in sync.
        const bindRelations = created ||
            !!attributes.builtIn ||
            strategy.type !== ProvisioningEntityStrategyType.CREATE_ONLY;

        // Containers: a row a client owns lives in the client's realm.

        if (input.relations && input.relations.policies) {
            if (!this.policySynchronizer) {
                throw new Error('Provisioning: a policy synchronizer must be wired to provision client policies.');
            }

            const children = input.relations.policies.map((child) => {
                child.attributes.clientId = attributes.id;
                child.attributes.realmId = attributes.realmId;

                return child;
            });

            await this.policySynchronizer.synchronizeOwned(children);
        }

        if (input.relations && input.relations.permissions) {
            const children = input.relations.permissions.map((child) => {
                child.attributes.clientId = attributes.id;
                child.attributes.client = attributes;
                child.attributes.realmId = attributes.realmId;

                return child;
            });

            await this.permissionSynchronizer.synchronizeMany(children, context);
        }

        if (input.relations && input.relations.roles) {
            const children = input.relations.roles.map((child) => {
                child.attributes.clientId = attributes.id;
                child.attributes.client = attributes;
                child.attributes.realmId = attributes.realmId;

                return child;
            });

            await this.roleSynchronizer.synchronizeMany(children, context);
        }

        if (input.relations && input.relations.tokenExchangeCapabilities) {
            const children = input.relations.tokenExchangeCapabilities.map((child) => {
                child.attributes.clientId = attributes.id;
                child.attributes.realmId = attributes.realmId as string;

                return child;
            });

            await this.tokenExchangeCapabilitySynchronizer.synchronizeMany(children);
        }

        // Bound after the containers, so a relation may name them.
        if (bindRelations) {
            const client = attributes;

            await this.bind(() => this.synchronizeRelations(client, input), context);

            for (const child of input.relations?.certificateIdentities ?? []) {
                child.attributes.client = client;
                child.attributes.realm = input.attributes.realm;
                identities.push(child);
            }
        }

        return {
            ...input,
            attributes,
        };
    }

    protected async synchronizeRelations(attributes: Client, input: ClientProvisioningEntity): Promise<void> {
        // Permissions (Global, Realm & Client)
        const permissions = [
            ...await this.permissionResolver.resolveGlobal(
                input.relations && input.relations.globalPermissions,
            ),
            ...(attributes.realmId ?
                [
                    ...await this.permissionResolver.resolveRealm(
                        input.relations && input.relations.realmPermissions,
                        attributes.realmId,
                    ),
                    ...await this.permissionResolver.resolveClientOwned(
                        input.relations && input.relations.clientPermissions,
                        attributes.realmId,
                        this.clientRepository,
                    ),
                ] :
                []),
        ];

        if (permissions.length > 0) {
            await this.permissionJunction.synchronize(
                attributes,
                permissions,
                'permissionId',
                'permissionRealmId',
            );
        }

        // Roles (Global, Realm & Client)
        const roles = [
            ...await this.roleResolver.resolveGlobal(
                input.relations && input.relations.globalRoles,
            ),
            ...(attributes.realmId ?
                [
                    ...await this.roleResolver.resolveRealm(
                        input.relations && input.relations.realmRoles,
                        attributes.realmId,
                    ),
                    ...await this.roleResolver.resolveClientOwned(
                        input.relations && input.relations.clientRoles,
                        attributes.realmId,
                        this.clientRepository,
                    ),
                ] :
                []),
        ];

        if (roles.length > 0) {
            await this.roleJunction.synchronize(
                attributes,
                roles,
                'roleId',
                'roleRealmId',
            );
        }

        // Scopes (Global + Realm). The junction is the only source the
        // /authorize code-request verifier reads scopes from.
        const scopes = [
            ...await this.scopeResolver.resolveGlobal(
                input.relations && input.relations.globalScopes,
            ),
            ...(attributes.realmId ?
                await this.scopeResolver.resolveRealm(
                    input.relations && input.relations.realmScopes,
                    attributes.realmId,
                ) :
                []),
        ];

        if (scopes.length > 0) {
            await this.scopeJunction.synchronize(
                attributes,
                scopes,
                'scopeId',
                'scopeRealmId',
            );
        }
    }

    /**
     * A client is filed by the FULL path of its folder, so the chain is
     * created on demand and only the resolved id reaches the row.
     */
    protected async resolvePath(input: ClientProvisioningEntity): Promise<void> {
        if (!input.relations || !input.relations.path) {
            return;
        }

        if (!this.pathRepository) {
            throw new AuthupError('A client path relation needs the path repository, which is not wired here.');
        }

        const entity = await ensurePath(
            this.pathRepository,
            input.attributes.realmId as string,
            input.relations.path,
        );

        input.attributes.pathId = entity.id;
    }

    /**
     * The synchronizer writes attributes straight to the repository, so it
     * is the one client write path that bypasses the credential service. A
     * file declaring `secretHashed: true` carries either a plaintext or a
     * bcrypt hash (GitOps should not have to hold plaintext), which makes
     * this the ONE place that sniffs the input, and only for that mode.
     */
    protected async protectSecret(attributes: ClientProvisioningEntity['attributes']): Promise<void> {
        assertSecretModeExclusive(attributes);

        if (typeof attributes.secret !== 'string') {
            return;
        }

        const isProtected = attributes.secretHashed ?
            isBCryptHash(attributes.secret) :
            attributes.secretEncrypted && isRealmCipherBlob(attributes.secret);

        if (isProtected || !(attributes.secretHashed || attributes.secretEncrypted)) {
            return;
        }

        const credentialsService = new ClientCredentialsService({ cipher: this.cipher });

        attributes.secret = await credentialsService.protect(attributes.secret, attributes);
    }
}
