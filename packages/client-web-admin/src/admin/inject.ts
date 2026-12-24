/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { App } from 'vue';
import { inject } from 'vue';
import type { IAdmin } from './types.ts';

// Registered globally: one process may load this package as dist and as source.
const sym = Symbol.for('AuthupAdmin');

export function provideAdmin(admin: IAdmin, app: App) {
    app.provide(sym, admin);
}

export function injectAdmin(): IAdmin {
    const admin = inject<IAdmin>(sym);

    if (!admin) {
        throw new Error('The admin definition has not been installed.');
    }

    return admin;
}
