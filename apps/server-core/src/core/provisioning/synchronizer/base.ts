/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { pickRecord } from '@authup/kit';
import { ProvisioningEntityStrategyAction, ProvisioningEntityStrategyType } from '../strategy/index.ts';
import type { ProvisioningEntityStrategy } from '../strategy/index.ts';
import type { IProvisioningSynchronizer, ProvisioningSynchronizeContext } from '../types.ts';
import type {
    ProvisioningPlan,
    ProvisioningRemovePlan,
    ProvisioningRemoveRepository,
    ProvisioningWritePlan,
    ProvisioningWriteRepository,
} from './types.ts';

export abstract class BaseProvisioningSynchronizer<T> implements IProvisioningSynchronizer<T> {
    // Sequential to avoid race conditions on concurrent upserts.
    // Can be switched to Promise.all() if callers guarantee unique inputs.
    async synchronizeMany(input: T[], context?: ProvisioningSynchronizeContext): Promise<T[]> {
        const output: T[] = [];

        for (const entity of input) {
            output.push(await this.synchronize(entity, context));
        }

        return output;
    }

    abstract synchronize(input: T, context?: ProvisioningSynchronizeContext): Promise<T>;

    /**
     * Bind relations now, or once every entity of the context's set exists.
     */
    protected async bind(task: () => Promise<void>, context?: ProvisioningSynchronizeContext): Promise<void> {
        if (context) {
            context.defer(task);

            return;
        }

        await task();
    }

    /**
     * Run now, or in the final step of the context's set.
     */
    protected async finalize(task: () => Promise<void>, context?: ProvisioningSynchronizeContext): Promise<void> {
        if (context) {
            context.finalize(task);

            return;
        }

        await task();
    }

    /**
     * What the strategy means for the row the lookup found. Nothing is
     * written here, so a caller can shape its payload by the answer.
     */
    protected planStrategy<E extends { id: string }>(
        strategy: ProvisioningEntityStrategy<E>,
        existing: E | null,
    ): ProvisioningPlan<E> {
        if (strategy.type === ProvisioningEntityStrategyType.ABSENT) {
            return { action: ProvisioningEntityStrategyAction.REMOVE, existing };
        }

        if (!existing) {
            return { action: ProvisioningEntityStrategyAction.CREATE };
        }

        switch (strategy.type) {
            case ProvisioningEntityStrategyType.MERGE:
                return {
                    action: ProvisioningEntityStrategyAction.MERGE,
                    existing,
                    keys: strategy.attributes,
                };
            case ProvisioningEntityStrategyType.REPLACE:
                return { action: ProvisioningEntityStrategyAction.REPLACE, existing };
            case ProvisioningEntityStrategyType.CREATE_ONLY:
            default:
                return { action: ProvisioningEntityStrategyAction.KEEP, existing };
        }
    }

    protected async applyRemoval<E extends { id: string }>(
        repository: ProvisioningRemoveRepository<E>,
        plan: ProvisioningRemovePlan<E>,
    ): Promise<E | null> {
        if (plan.existing) {
            await repository.remove(plan.existing);
        }

        return plan.existing;
    }

    /**
     * A replace stamps the id of the stored row on `attributes`.
     */
    protected async applyWrite<E extends { id: string }>(
        repository: ProvisioningWriteRepository<E>,
        plan: ProvisioningWritePlan<E>,
        attributes: Partial<E>,
    ): Promise<E> {
        switch (plan.action) {
            case ProvisioningEntityStrategyAction.CREATE:
                return repository.save(repository.create(attributes));
            case ProvisioningEntityStrategyAction.MERGE:
                return repository.save(repository.merge(
                    plan.existing,
                    plan.keys ? pickRecord(attributes, plan.keys) : attributes,
                ));
            case ProvisioningEntityStrategyAction.REPLACE:
                attributes.id = plan.existing.id;

                return repository.save(repository.create(attributes));
            case ProvisioningEntityStrategyAction.KEEP:
                break;
        }

        return plan.existing;
    }

    // canonical identifier form: provisioning sources may carry raw names.
    // The file source validates (and canonicalizes) with the PROVISIONING
    // group, but the default source and programmatic sources bypass that
    // validation entirely — defense in depth for lookups against canonically
    // stored rows and canonical persistence.
    protected canonicalizeName(attributes: { name?: string | null } | undefined): void {
        if (attributes && typeof attributes.name === 'string') {
            attributes.name = attributes.name.trim().toLowerCase();
        }
    }
}
