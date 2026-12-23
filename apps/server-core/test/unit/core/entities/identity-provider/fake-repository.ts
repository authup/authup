/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IdentityProvider, IdentityProviderProtocol } from '@authup/core-kit';
import { IDENTITY_PROVIDER_PROPERTY_NAMES, IDENTITY_PROVIDER_PROPERTY_NAMES_ALL } from '@authup/core-kit';
import type { FiltersBuildInput, ICondition } from '@rapiq/core';
import { MemoryEntityRepository } from '@repoly/memory';
import type {
    IIdentityProviderRepository,
    IdentityProviderSaveOptions,
} from '../../../../../src/core/entities/identity-provider/types.ts';

export class FakeIdentityProviderRepository extends MemoryEntityRepository<IdentityProvider> implements IIdentityProviderRepository {
    constructor() {
        super({ scopeProperties: ['realmId'] });
    }

    public saveCalls: { entity: IdentityProvider, options?: IdentityProviderSaveOptions }[] = [];

    /**
     * Like the adapter, the read a write loads through carries the columns
     * only, never the settings.
     */
    override async findOneBy(where: FiltersBuildInput<IdentityProvider> | ICondition): Promise<IdentityProvider | null> {
        const entity = await super.findOneBy(where);

        if (!entity) {
            return null;
        }

        const output : Record<string, any> = { ...entity };

        for (const name of IDENTITY_PROVIDER_PROPERTY_NAMES_ALL) {
            delete output[name];
        }

        return output as IdentityProvider;
    }

    override async findOneById(id: string): Promise<IdentityProvider | null> {
        return this.getAll().find((entity) => entity.id === id) ?? null;
    }

    /**
     * Like the adapter, a setting the write does not carry is kept, except
     * across a protocol switch.
     */
    override async save(entity: IdentityProvider, options?: IdentityProviderSaveOptions): Promise<IdentityProvider> {
        this.saveCalls.push({ entity: { ...entity }, options });

        const stored = entity.id ? await this.findOneById(entity.id) : null;
        const kept : Record<string, any> = {};

        if (stored) {
            const names : readonly string[] = options?.protocolSwitch && entity.protocol ?
                IDENTITY_PROVIDER_PROPERTY_NAMES[entity.protocol] :
                IDENTITY_PROVIDER_PROPERTY_NAMES_ALL;

            for (const name of names) {
                if (name in stored) {
                    kept[name] = (stored as Record<string, any>)[name];
                }
            }
        }

        if (stored) {
            // a save keeps what the entity leaves out: a dropped setting would stay
            await this.remove(stored);
        }

        return super.save({ ...kept, ...entity } as IdentityProvider);
    }

    async findByProtocol(protocol: IdentityProviderProtocol): Promise<IdentityProvider[]> {
        return this.getAll().filter((entity) => entity.protocol === protocol);
    }
}
