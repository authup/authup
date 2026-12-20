/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IPermissionEvaluator } from '../../permission/evaluator/index.ts';
import { isAuthorizationCatalogStaleError } from '../error/index.ts';
import { createAuthorizationEvaluator } from '../evaluator.ts';
import { buildAuthorizationSnapshot } from '../snapshot/module.ts';
import type { AuthorizationEvaluatorInput, AuthorizationGrant } from '../types.ts';
import type { AuthorizationCatalogCacheOptions, AuthorizationCatalogView, IAuthorizationCatalogCache } from './types.ts';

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

    async withCatalog<T>(use: (view: AuthorizationCatalogView) => Promise<T>): Promise<T> {
        const read = this.get();

        try {
            return await use(this.pin(await read, this.absentOf(read)));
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
                return await use(this.pin(await next, absent));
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

    createEvaluator(input: Omit<AuthorizationEvaluatorInput, 'catalog'>): Promise<IPermissionEvaluator> {
        return this.withCatalog((view) => view.createEvaluator(input));
    }

    protected absentOf(read: Promise<Catalog>): Set<string> {
        let absent = this.absent.get(read);

        if (!absent) {
            absent = new Set();
            this.absent.set(read, absent);
        }

        return absent;
    }

    protected pin(catalog: Catalog, absent: ReadonlySet<string>): AuthorizationCatalogView {
        return {
            catalog,
            buildSnapshot: (grants: AuthorizationGrant[]) => buildAuthorizationSnapshot(
                { catalog, grants },
                { validators: this.options.evaluator?.validators, catalogAbsent: absent },
            ),
            createEvaluator: (input) => createAuthorizationEvaluator(
                { ...input, catalog },
                { ...this.options.evaluator, catalogAbsent: absent },
            ),
        };
    }
}
