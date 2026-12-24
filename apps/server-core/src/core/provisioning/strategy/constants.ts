/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

export enum ProvisioningEntityStrategyType {
    REPLACE = 'replace',
    MERGE = 'merge',
    CREATE_ONLY = 'createOnly',
    ABSENT = 'absent',
}

/**
 * What a strategy asks for once it is known whether the row exists.
 */
export enum ProvisioningEntityStrategyAction {
    CREATE = 'create',
    MERGE = 'merge',
    REPLACE = 'replace',
    KEEP = 'keep',
    REMOVE = 'remove',
}
