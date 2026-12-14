/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { SchemaInput } from '../types.ts';
import { createSchemaPathGetter } from './getter.ts';

/**
 * Run every entry's `resolve` over already-merged data, so a key derived from
 * other keys is computed once, by the registry that declares it, for every
 * service that reads the document.
 *
 * This is the pass that makes normalization a property of the DOCUMENT rather
 * than of whichever service happens to run first. Before it, a derived value
 * (the issuer url, the canonicalized trusted origins, a console's own url)
 * was produced by server-core and handed to the consoles, so a console
 * started on its own got a half-normalized document and no error to show for
 * it.
 *
 * Resolution is LAZY and memoized rather than topologically sorted: a
 * resolver asks for what it needs and gets it resolved, so the declaration
 * order of a registry never matters and a section can be composed into
 * another service's selection without re-ordering anything. A cycle throws,
 * naming the chain, because the alternative is a value that is silently
 * undefined.
 */
export function resolveSchemaData<T>(
    schema: SchemaInput<T>,
    data: Partial<T>,
) : Partial<T> {
    const {
        output,
        paths,
        get,
    } = createSchemaPathGetter(schema, data);

    for (const path of paths) {
        get(path);
    }

    return output as Partial<T>;
}
