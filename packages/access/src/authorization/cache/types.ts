/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { INarrowablePermissionEvaluator } from '../../actor/index.ts';
import type {
    AuthorizationEvaluatorInput,
    AuthorizationEvaluatorOptions,
} from '../types.ts';

export type AuthorizationCatalogCacheOptions = {
    /**
     * Reads the catalog `GET /authorization` serves, with the resource
     * server's own credential (e.g. `client.authorization.get()`).
     */
    read: () => Promise<AuthorizationEvaluatorInput['catalog']>,
    /**
     * How long a catalog read is served, in milliseconds (default
     * {@link AUTHORIZATION_CATALOG_CACHE_MAX_AGE}); the next caller after it
     * reads again. A policy edited on the server is not seen before. Pass
     * `Infinity` to keep the catalog until a stale grant or `invalidate()`.
     */
    maxAge?: number,
    /**
     * Handed to every `createAuthorizationEvaluator` call.
     */
    evaluator?: AuthorizationEvaluatorOptions,
};

export interface IAuthorizationCatalogCache {
    /**
     * The catalog, read once per `maxAge`. Concurrent callers share one
     * read; a failed read is not kept.
     */
    get(): Promise<AuthorizationEvaluatorInput['catalog']>;

    /**
     * Drop the cached catalog, so the next caller reads it again.
     */
    invalidate(): void;

    /**
     * Runs `use` over the cached catalog, with the options to hand to
     * whatever is built from it (`createAuthorizationEvaluator`,
     * `buildAuthorizationDefinitions`, `buildAuthorizationGrants`): the
     * cache's own `evaluator` options and the references known absent. When it
     * throws `AuthorizationCatalogStaleError` the catalog is read again and
     * `use` runs again over the new read. A reference that read still lacks
     * is remembered as absent for it, and its grant is dropped instead of
     * throwing, for every later caller of that read until `maxAge` or
     * `invalidate()` replaces it. Any other missing reference still refetches.
     */
    withCatalog<T>(
        use: (catalog: AuthorizationEvaluatorInput['catalog'], options: AuthorizationEvaluatorOptions) => Promise<T>,
    ): Promise<T>;

    /**
     * An evaluator over the cached catalog, whose definitions are resolved
     * once per read. A catalog the grants outdate
     * (`AuthorizationCatalogStaleError`) is read again once; a grant the
     * new read still lacks is dropped.
     */
    createEvaluator(input: Omit<AuthorizationEvaluatorInput, 'catalog'>): Promise<INarrowablePermissionEvaluator>;
}
