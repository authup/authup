/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { aggregateGrants, buildPermissionKey } from '../grant/index.ts';
import type { Grant, PermissionGrants } from '../grant/types.ts';
import type { IPermissionProvider, PermissionGetOptions } from './types.ts';

export class PermissionMemoryProvider implements IPermissionProvider {
    protected items : Record<string, PermissionGrants> = {};

    constructor(items: Grant[] = []) {
        this.setMany(items);
    }

    async findOne(
        options: PermissionGetOptions,
    ): Promise<PermissionGrants | null> {
        const key = buildPermissionKey({
            name: options.name,
            clientId: options.clientId,
            realmId: options.realmId,
        });

        const entry = this.items[key];

        if (entry) {
            return entry;
        }

        return null;
    }

    setMany(input: Grant[]) {
        this.items = aggregateGrants(input)
            .reduce((prev, current) => {
                const key = buildPermissionKey(current.permission);

                prev[key] = current;

                return prev;
            }, {} as Record<string, PermissionGrants>);
    }
}
