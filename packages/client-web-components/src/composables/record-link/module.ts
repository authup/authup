/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityType } from '@authup/core-kit';
import type { InjectionKey } from 'vue';
import { hasInjectionContext, inject, provide } from 'vue';
import type { RecordLinkResolver } from './types.ts';

const RECORD_LINK_RESOLVER_KEY : InjectionKey<RecordLinkResolver> = Symbol.for('AuthupRecordLinkResolver');

/**
 * Where the record views below (or of the whole app) link a referenced
 * record. Without one every reference renders as plain text, so a host that
 * has no page for a record type simply answers undefined for it.
 */
export function provideRecordLinkResolver(resolver: RecordLinkResolver) : void {
    provide(RECORD_LINK_RESOLVER_KEY, resolver);
}

/** Resolves through `inject()`: call it synchronously in `setup()`. */
export function injectRecordLinkResolver() : (type: `${EntityType}`, id: string | null | undefined) => string | undefined {
    const resolver = hasInjectionContext() ?
        inject(RECORD_LINK_RESOLVER_KEY, undefined) :
        undefined;

    return (type, id) => (id && resolver ? resolver(type, id) : undefined);
}
