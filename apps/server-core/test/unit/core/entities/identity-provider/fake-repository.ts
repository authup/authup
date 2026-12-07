/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IdentityProvider, IdentityProviderProtocol } from '@authup/core-kit';
import { FakeEntityRepository } from '@authup/server-test-kit';
import type {
    IIdentityProviderRepository,
    IdentityProviderSaveOptions,
} from '../../../../../src/core/entities/identity-provider/types.ts';

export class FakeIdentityProviderRepository extends FakeEntityRepository<IdentityProvider> implements IIdentityProviderRepository {
    public saveCalls: { entity: IdentityProvider, options?: IdentityProviderSaveOptions }[] = [];

    override async save(entity: IdentityProvider, options?: IdentityProviderSaveOptions): Promise<IdentityProvider> {
        this.saveCalls.push({ entity: { ...entity }, options });

        return super.save(entity);
    }

    async checkUniqueness(): Promise<void> {
        // no-op
    }

    async findByProtocol(protocol: IdentityProviderProtocol): Promise<IdentityProvider[]> {
        return this.getAll().filter((entity) => entity.protocol === protocol);
    }
}
