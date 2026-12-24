/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RouteRecordRaw, Router } from 'vue-router';
import { createMemoryHistory, createRouter } from 'vue-router';

/** Every record of the table, children included, each with its absolute path. */
export function flatten(records: RouteRecordRaw[], parent = '') : RouteRecordRaw[] {
    return records.flatMap((record) => {
        const path = record.path.startsWith('/') ?
            record.path :
            `${parent}/${record.path}`.replace(/\/$/, '');

        return [{ ...record, path }, ...flatten(record.children ?? [], path)];
    });
}

export function routerOf(routes: RouteRecordRaw[]) : Router {
    return createRouter({ history: createMemoryHistory(), routes });
}
