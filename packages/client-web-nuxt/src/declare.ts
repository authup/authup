/*
 * Copyright (c) 2024-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 *
 * Released together with the other @authup packages, at one version.
 */

import type { HookResult } from '@nuxt/schema';
import type {
    MiddlewareHookPayload,
    PublicRuntimeOptions,
    ServerRuntimeOptions,
} from './runtime/types';

declare module '#app' {
    interface RuntimeNuxtHooks {
        'authup:middleware:start': (data: MiddlewareHookPayload) => HookResult,
        'authup:middleware:redirect': (data: MiddlewareHookPayload) => HookResult,
        'authup:middleware:end': (data: MiddlewareHookPayload) => HookResult,
    }
}

declare module '@nuxt/schema' {
    interface PublicRuntimeConfig {
        authup: PublicRuntimeOptions
    }

    // Always declared by the module, empty when unset.
    interface RuntimeConfig {
        authup: Required<ServerRuntimeOptions>
    }
}
