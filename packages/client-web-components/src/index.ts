/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 *
 * Released together with the other @authup packages, at one version.
 */

import type { Plugin } from 'vue';
import { install } from './module.ts';
import type { Options } from './types.ts';

export * from './components/index.ts';
export * from './composables/index.ts';
export * from './core/index.ts';
export * from './types.ts';

export { install };

export default { install } satisfies Plugin<Options | undefined>;
