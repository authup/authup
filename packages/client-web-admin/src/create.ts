/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AdminConsole, AdminConsoleOptions } from './console/types.ts';

/**
 * Boots a whole admin console. Loaded on demand, so an app that only mounts
 * the pages of this package never loads the shell.
 */
export async function createAdminConsole(options: AdminConsoleOptions) : Promise<AdminConsole> {
    const { createConsole } = await import('./console/module.ts');

    return createConsole(options);
}
