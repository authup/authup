/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/** A patch of query keys; `''`, `null` or `undefined` removes a key. */
export type RouteQueryPatch = Record<string, string | null | undefined>;
