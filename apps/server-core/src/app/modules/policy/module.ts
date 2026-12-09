/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IContainer } from 'eldin';
import type { IModule } from 'orkos';
import { PolicyTypeRegistry } from '../../../core/index.ts';
import { ModuleName } from '../constants.ts';
import { PolicyTypeRegistryInjectionKey } from './constants.ts';

/**
 * Registers the process's policy types before anything builds an engine,
 * validates options or projects a tree. A pre-registered registry wins
 * (the test seam).
 */
export class PolicyModule implements IModule {
    readonly name: string;

    readonly dependencies: string[];

    constructor() {
        this.name = ModuleName.POLICY;
        this.dependencies = [ModuleName.CONFIG];
    }

    async setup(container: IContainer): Promise<void> {
        if (container.has(PolicyTypeRegistryInjectionKey)) {
            return;
        }

        container.register(PolicyTypeRegistryInjectionKey, { useValue: new PolicyTypeRegistry() });
    }
}
