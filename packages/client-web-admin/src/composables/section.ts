/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { injectAdminContext } from '../context/index.ts';
import type { AdminSectionURLs } from '../sections/types.ts';

/**
 * The collection urls of a mounted section, under the admin base. Resolves
 * through `inject()`: call it synchronously in `setup()`.
 */
export function useSectionURLs(name: string) : AdminSectionURLs {
    return injectAdminContext().buildSectionURLs(name);
}
