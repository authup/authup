/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    BuiltInPolicyType,
    evaluateRecord,
} from '@authup/access';
import { EntityConflictError } from '@authup/errors';
import { ValidatorGroup } from '@authup/kit';
import { ClientScopeValidator, PermissionName } from '@authup/core-kit';
import type { ClientScope } from '@authup/core-kit';
import type { ActorContext } from '@authup/server-kit';
import { JunctionService } from '../junction-owner/index.ts';
import type { IClientScopeRepository, IClientScopeService } from './types.ts';
import { clientScopeSchema } from './schema.ts';

export type ClientScopeServiceContext = {
    repository: IClientScopeRepository;
};

export class ClientScopeService extends JunctionService<ClientScope, IClientScopeRepository> implements IClientScopeService {
    protected validator: ClientScopeValidator;

    constructor(ctx: ClientScopeServiceContext) {
        super({
            repository: ctx.repository,
            schema: clientScopeSchema,
            ownerRealmKey: 'clientRealmId',
            readPermissionNames: [
                PermissionName.CLIENT_SCOPE_READ,
                PermissionName.CLIENT_READ,
                PermissionName.CLIENT_UPDATE,
                PermissionName.CLIENT_DELETE,
            ],
            deletePermissionName: PermissionName.CLIENT_SCOPE_DELETE,
        });
        this.validator = new ClientScopeValidator();
    }

    async create(
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<ClientScope> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.CLIENT_SCOPE_CREATE });

        const validated = await this.validator.run(data, { group: ValidatorGroup.CREATE });

        await this.repository.validateRelations(validated);

        const existing = await this.repository.findOneBy({
            clientId: validated.clientId,
            scopeId: validated.scopeId,
        });

        if (existing) {
            throw new EntityConflictError({ entity: 'client-scope' });
        }

        if (validated.client) {
            validated.clientRealmId = validated.client.realmId;
        }

        if (validated.scope) {
            validated.scopeRealmId = validated.scope.realmId;
        }

        // Stamp the owner (client) realm so the realmScope factor gates cross-realm writes.
        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.CLIENT_SCOPE_CREATE,
            realm: this.junctionResourceRealm(validated),
            data: { [BuiltInPolicyType.ATTRIBUTES]: this.junctionAttributes(validated) },
        });

        let entity = this.repository.create(validated);

        entity = await this.repository.save(entity);

        return entity;
    }
}
