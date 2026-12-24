/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { useTranslation } from '@authup/client-web-kit';
import type { Ref } from 'vue';
import { ref } from 'vue';
import type { AdminLabel } from '../sections/types.ts';

/** Resolves through `inject()`: call it synchronously in `setup()`. */
export function useAdminLabel(label: AdminLabel) : Ref<string> {
    return typeof label === 'string' ? ref(label) : useTranslation({ ...label });
}
