/*
 * Copyright (c) 2026-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IScopeRepository } from '../../../entities/index.ts';
import type { ScopeProvisioningEntity } from '../../entities/index.ts';
import { ProvisioningEntityStrategyAction, normalizeEntityProvisioningStrategy } from '../../strategy/index.ts';
import { BaseProvisioningSynchronizer } from '../base.ts';
import type { ScopeProvisioningSynchronizerContext } from './types.ts';

export class ScopeProvisioningSynchronizer extends BaseProvisioningSynchronizer<ScopeProvisioningEntity> {
    protected repository : IScopeRepository;

    constructor(ctx: ScopeProvisioningSynchronizerContext) {
        super();

        this.repository = ctx.repository;
    }

    async synchronize(input: ScopeProvisioningEntity): Promise<ScopeProvisioningEntity> {
        this.canonicalizeName(input.attributes);

        const strategy = normalizeEntityProvisioningStrategy(input.strategy);

        const plan = this.planStrategy(strategy, await this.repository.findOneBy({
            name: input.attributes.name,
            realmId: input.attributes.realmId || null,
        }));

        if (plan.action === ProvisioningEntityStrategyAction.REMOVE) {
            return {
                ...input,
                attributes: await this.applyRemoval(this.repository, plan) || input.attributes,
            };
        }

        const attributes = await this.applyWrite(this.repository, plan, input.attributes);

        return {
            ...input,
            attributes,
        };
    }
}
