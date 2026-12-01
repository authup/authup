/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { App, Component } from 'vue';
import * as components from './components/entities/index.ts';
import type { Options } from './types.ts';

/**
 * Register the entity components globally: every one (`true`) or the named
 * ones. The kit's `install()` must run first; the components read its store,
 * HTTP client and translator.
 */
export function installComponents(app: App, input?: boolean | string[]) {
    if (typeof input === 'undefined' || input === false) {
        return;
    }

    Object.entries(components)
        .forEach(([componentName, component]) => {
            if (typeof input === 'boolean' || input.includes(componentName)) {
                app.component(componentName, component as Component);
            }
        });
}

export function install(app: App, options: Options = {}): void {
    installComponents(app, options.components);
}
