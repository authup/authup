/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { InjectionKey } from 'vue';
import { inject, provide } from 'vue';
import type { AttributesRulesContext } from './types.ts';

const AttributesRulesContextKey : InjectionKey<AttributesRulesContext> = Symbol('AttributesRulesContext');

export function provideAttributesRulesContext(context: AttributesRulesContext) : void {
    provide(AttributesRulesContextKey, context);
}

export function injectAttributesRulesContext() : AttributesRulesContext {
    const context = inject(AttributesRulesContextKey);

    if (!context) {
        throw new Error('The attributes rules context is not provided.');
    }

    return context;
}
