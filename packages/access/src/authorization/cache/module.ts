/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { INarrowablePermissionEvaluator } from '../../actor/index.ts';
import { isAuthorizationCatalogStaleError } from '../error/index.ts';
import { createAuthorizationEvaluatorOver, resolveAuthorizationDefinitions } from '../resolved.ts';
import type { ResolvedAuthorizationCatalog } from '../resolved.ts';
import { parseAuthorizationCatalog, parseAuthorizationHolder } from '../schema.ts';
import type { AuthorizationEvaluatorInput, AuthorizationEvaluatorOptions } from '../types.ts';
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
 * read it used, so concurrent stale callers share one refetch. A reference
 * the refetched read still lacks is remembered as absent for that read and
 * its grant dropped, so a token naming a removed definition costs one
 * refetch per read, not one per request, while a reference no read has
 * confirmed absent (a definition created later) still triggers a refetch.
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

    protected absent: WeakMap<Promise<Catalog>, Set<string>>;

    /**
     * The definitions of each read, resolved once for every evaluator built
     * over it.
     */
    protected resolved: WeakMap<Promise<Catalog>, Promise<ResolvedAuthorizationCatalog>>;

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
        this.absent = new WeakMap();
        this.resolved = new WeakMap();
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

    withCatalog<T>(
        use: (catalog: Catalog, options: AuthorizationEvaluatorOptions) => Promise<T>,
    ): Promise<T> {
        return this.withRead(async (read, absent) => use(await read, {
            ...this.options.evaluator,
            catalogAbsent: absent,
        }));
    }

    async createEvaluator(input: Omit<AuthorizationEvaluatorInput, 'catalog'>): Promise<INarrowablePermissionEvaluator> {
        const holder = await parseAuthorizationHolder(input);

        return this.withRead(async (read, absent) => createAuthorizationEvaluatorOver(
            await this.resolve(read),
            holder,
            { ...this.options.evaluator, catalogAbsent: absent },
        ));
    }

    protected async withRead<T>(
        use: (read: Promise<Catalog>, absent: ReadonlySet<string>) => Promise<T>,
    ): Promise<T> {
        const read = this.get();

        try {
            return await use(read, this.absentOf(read));
        } catch (e) {
            if (!isAuthorizationCatalogStaleError(e)) {
                throw e;
            }
        }

        if (this.current === read) {
            this.current = undefined;
        }

        const next = this.get();
        const absent = this.absentOf(next);
        const confirmed = new Set<string>();

        // each pass confirms one more reference the refetched read lacks,
        // so the loop ends after at most one pass per grant; the set is
        // shared with concurrent callers, so progress is tracked per call
        while (true) {
            try {
                return await use(next, absent);
            } catch (e) {
                if (
                    !isAuthorizationCatalogStaleError(e) ||
                    !e.reference ||
                    confirmed.has(e.reference)
                ) {
                    throw e;
                }

                confirmed.add(e.reference);
                absent.add(e.reference);
            }
        }
    }

    protected resolve(read: Promise<Catalog>): Promise<ResolvedAuthorizationCatalog> {
        let resolved = this.resolved.get(read);

        if (!resolved) {
            resolved = read.then(async (input) => {
                const catalog = await parseAuthorizationCatalog(input);
                const definitions = await resolveAuthorizationDefinitions(catalog, this.options.evaluator?.validators);

                return { catalog, definitions };
            });
            this.resolved.set(read, resolved);
        }

        return resolved;
    }

    protected absentOf(read: Promise<Catalog>): Set<string> {
        let absent = this.absent.get(read);

        if (!absent) {
            absent = new Set();
            this.absent.set(read, absent);
        }

        return absent;
    }
}
