/*
 * Released together with the other @authup packages, at one version.
 */

import type { Plugin } from 'vue';
import { install } from './module.ts';
import type { Options } from './types.ts';

export * from './composables/index.ts';
export * from './core/index.ts';
export * from './utils/index.ts';
export * from './types.ts';

export { install };

export default { install } satisfies Plugin<Options | undefined>;

