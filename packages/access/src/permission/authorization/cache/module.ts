/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IPermissionEvaluator } from '../../evaluator/index.ts';
import { isAuthorizationCatalogStaleError } from '../check.ts';
import { buildAuthorizationSnapshot, createAuthorizationEvaluator } from '../module.ts';
import type { AuthorizationEvaluatorInput, AuthorizationGrant, AuthorizationSnapshot } from '../types.ts';
import type { AuthorizationCatalogCacheOptions, IAuthorizationCatalogCache } from './types.ts';

type Catalog = AuthorizationEvaluatorInput['catalog'];

/**
 * 60 seconds: the backstop the server's own tagged read cache keeps for
 * the catalog reads, so a resource server lags a policy edit no longer
 * than the server can, and a busy one reads the catalog once a minute.
 */
export const AUTHORIZATION_CATALOG_CACHE_MAX_AGE = 60_000;

/**
 * The authorization catalog of a resource server, read once per `maxAge`.
 * A stale catalog is dropped only by the caller that found it stale on the
 * read it used, so concurrent stale callers share one refetch.
 */
export class AuthorizationCatalogCache implements IAuthorizationCatalogCache {
    protected options: AuthorizationCatalogCacheOptions;

    protected current: Promise<Catalog> | undefined;

    /**
     * When the current read resolved; undefined while it is pending, which
     * never expires.
     */
    protected readAt: number | undefined;

    protected maxAge: number;

    constructor(options: AuthorizationCatalogCacheOptions) {
        const maxAge = options.maxAge ?? AUTHORIZATION_CATALOG_CACHE_MAX_AGE;

        if (
            typeof maxAge !== 'number' ||
            Number.isNaN(maxAge) ||
            maxAge < 0
        ) {
            throw new TypeError('The catalog cache maxAge must be a number of milliseconds >= 0, or Infinity.');
        }

        this.options = options;
        this.maxAge = maxAge;
    }

    get(): Promise<Catalog> {
        if (
            this.current &&
            typeof this.readAt !== 'undefined' &&
            Date.now() - this.readAt >= this.maxAge
        ) {
            this.current = undefined;
        }

        if (!this.current) {
            const read = this.options.read();

            this.current = read;
            this.readAt = undefined;

            read.then(() => {
                if (this.current === read) {
                    this.readAt = Date.now();
                }
            }, () => {
                if (this.current === read) {
                    this.current = undefined;
                }
            });
        }

        return this.current;
    }

    invalidate(): void {
        this.current = undefined;
    }

    async withCatalog<T>(use: (catalog: Catalog) => Promise<T>): Promise<T> {
        const read = this.get();

        try {
            return await use(await read);
        } catch (e) {
            if (!isAuthorizationCatalogStaleError(e)) {
                throw e;
            }
        }

        if (this.current === read) {
            this.current = undefined;
        }

        return use(await this.get());
    }

    createEvaluator(input: Omit<AuthorizationEvaluatorInput, 'catalog'>): Promise<IPermissionEvaluator> {
        return this.withCatalog((catalog) => this.createEvaluatorOver(catalog, input));
    }

    createEvaluatorOver(catalog: Catalog, input: Omit<AuthorizationEvaluatorInput, 'catalog'>): Promise<IPermissionEvaluator> {
        return createAuthorizationEvaluator({ ...input, catalog }, this.options.evaluator);
    }

    buildSnapshot(catalog: Catalog, grants: AuthorizationGrant[]): Promise<AuthorizationSnapshot> {
        return buildAuthorizationSnapshot({ catalog, grants }, { validators: this.options.evaluator?.validators });
    }
}
