/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IPermissionEvaluator } from '../../permission/evaluator/index.ts';
import type {
    AuthorizationEvaluatorInput,
    AuthorizationEvaluatorOptions,
    AuthorizationGrant,
    AuthorizationSnapshot,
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

/**
 * One catalog read, pinned, with the cache's own `evaluator` options:
 * everything built from a view decides by the same catalog whatever the
 * cache holds meanwhile.
 */
export type AuthorizationCatalogView = {
    catalog: AuthorizationEvaluatorInput['catalog'],
    /**
     * The storable snapshot of `grants` over the pinned catalog.
     */
    buildSnapshot: (grants: AuthorizationGrant[]) => Promise<AuthorizationSnapshot>,
    /**
     * An evaluator over the pinned catalog.
     */
    createEvaluator: (input: Omit<AuthorizationEvaluatorInput, 'catalog'>) => Promise<IPermissionEvaluator>,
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
     * Runs `use` over a pinned view of the cached catalog. When it throws
     * `AuthorizationCatalogStaleError` the catalog is read again and `use`
     * runs again over the new read. A reference that read still lacks is
     * remembered as absent for it, and its grant is dropped instead of
     * throwing, for every later caller of that read until `maxAge` or
     * `invalidate()` replaces it. Any other missing reference still refetches.
     */
    withCatalog<T>(use: (view: AuthorizationCatalogView) => Promise<T>): Promise<T>;

    /**
     * An evaluator over the cached catalog. A catalog the grants outdate
     * (`AuthorizationCatalogStaleError`) is read again once; a grant the
     * new read still lacks is dropped.
     */
    createEvaluator(input: Omit<AuthorizationEvaluatorInput, 'catalog'>): Promise<IPermissionEvaluator>;
}
