/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { InjectionKey } from 'vue';
import { inject, provide } from 'vue';
import type { EntityCollectionViewContext } from './types.ts';

const ENTITY_COLLECTION_VIEW_CONTEXT_KEY : InjectionKey<EntityCollectionViewContext> = Symbol.for('AuthupEntityCollectionViewContext');

export function provideEntityCollectionViewContext(context: EntityCollectionViewContext) : void {
    provide(ENTITY_COLLECTION_VIEW_CONTEXT_KEY, context);
}

export function injectEntityCollectionViewContext() : EntityCollectionViewContext | undefined {
    return inject(ENTITY_COLLECTION_VIEW_CONTEXT_KEY, undefined);
}
