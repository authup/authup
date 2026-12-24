/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isClientErrorEndingSession } from '@authup/core-http-kit';
import {
    type Store,
    StoreAuthStatus,
    type StoreToRefs,
    clearAuthorizationRequest,
    injectStore,
    loadAuthorizationRequest,
    storeToRefs,
} from '@authup/client-web-kit';
import { hasOwnProperty, omitRecord } from '@authup/kit';
import type { RouteLocationAsPathGeneric, RouteLocationNormalized } from 'vue-router';
import type { Pinia } from 'pinia';
import { BuiltInPolicyType, type IdentityPolicyData, PolicyData } from '@authup/access';
import type { NuxtApp } from '#app';
import { RouteMetaKey } from '../constants';
import type { RoutePermissionRequirement } from '../types';

/**
 * Base for resolving a post-login destination. Any origin works; it exists
 * only so a relative path resolves and an absolute one is visibly not this.
 */
const DESTINATION_BASE = 'http://localhost';

export class RoutingInterceptor {
    protected store : Store;

    protected storeRefs : StoreToRefs<Store>;

    protected homeRoute: string;

    protected loginRoute : string;

    constructor(nuxtApp: NuxtApp) {
        this.store = injectStore(nuxtApp.$pinia as Pinia | undefined, nuxtApp.vueApp);
        this.storeRefs = storeToRefs(this.store);

        const runtimeOptions = nuxtApp.$config.public.authup;

        this.homeRoute = runtimeOptions.homeRoute || '/';
        this.loginRoute = runtimeOptions.loginRoute || '/login';
    }

    async execute(
        to: RouteLocationNormalized,
        from: RouteLocationNormalized,
    ) : Promise<RouteLocationAsPathGeneric | undefined> {
        const code = !this.hasIgnoreAuthorizationCodeCondition(to) && typeof to.query.code === 'string' ?
            to.query.code :
            undefined;

        if (code) {
            // The authorization-code exchange needs the PKCE `code_verifier`
            // persisted in sessionStorage, which exists only client-side.
            // Running it during SSR would exchange without a verifier —
            // rejected for public PKCE clients (the per-realm `web` client)
            // and burning the single-use code before the client can retry.
            // Defer entirely to the client pass; the callback route is
            // client-only (routeRules) so SSR never reaches here in practice.
            if (this.isServer()) {
                return undefined;
            }

            const request = loadAuthorizationRequest();

            // A destination is a site-relative path and nothing else. It
            // reaches us as URL input now rather than as same-origin state,
            // so anything that resolves somewhere else is dropped outright
            // rather than coerced into something that merely looks local: an
            // attacker-chosen path is no improvement over an attacker-chosen
            // host.
            //
            // The test is the resolved origin, never the leading characters.
            // `//evil.test/x` and `https://evil.test/x` are the obvious
            // cases, but the WHATWG parser also reads `\` as `/` under a
            // special scheme, so `/\evil.test/x` is an authority too and a
            // `startsWith('//')` check waves it through.
            const { redirect } = to.query;
            const destination = typeof redirect === 'string' ?
                this.resolveDestination(redirect) :
                undefined;

            try {
                // A code this browser did not ask for has no request to
                // match its state against, so it is dropped like a mismatch.
                if (!request) {
                    throw new Error('No authorization request is pending.');
                }

                const state = typeof to.query.state === 'string' ? to.query.state : undefined;

                if (request.state !== state) {
                    throw new Error('The authorization request state does not match.');
                }

                await this.store.exchangeAuthorizationCode(code, {
                    code_verifier: request.code_verifier,
                    redirect_uri: request.redirect_uri,
                    client_id: request.client_id,
                    realm_id: request.realm_id,
                });

                clearAuthorizationRequest();

                // The destination was carried back by the authorization server
                // next to `code` and `state`. Handing vue-router the raw
                // string would URL-encode its `?`/`#` into the pathname, so
                // pass the parsed parts.
                if (destination) {
                    // A repeated key is a list, not a last-one-wins scalar.
                    // `Object.fromEntries(searchParams.entries())` collapses
                    // `?tag=a&tag=b` to `{ tag: 'b' }`, silently narrowing
                    // what a destination can carry; vue-router's own
                    // parseQuery keeps both.
                    const query : Record<string, string | string[]> = {};

                    for (const key of new Set(destination.searchParams.keys())) {
                        const values = destination.searchParams.getAll(key);

                        query[key] = values.length > 1 ? values : values[0]!;
                    }

                    return {
                        path: destination.pathname,
                        query,
                        hash: destination.hash,
                    };
                }

                return this.withoutAuthorizationParams(to);
            } catch {
                clearAuthorizationRequest();

                // Code exchange failed — strip the authorization params from
                // the URL so a reload can't re-attempt the (already consumed)
                // code and loop.
                return this.withoutAuthorizationParams(to);
            }
        }

        try {
            await this.store.resolve();
        } catch (e) {
            // An outage, or an answer refusing nothing (a 403, a 404),
            // tears nothing down and sends nobody to the login
            // route, whose logged-out condition would end a session the
            // store still holds: the conditions below decide by that state.
            if (isClientErrorEndingSession(e)) {
                await this.store.logout();

                if (to.fullPath.startsWith(this.loginRoute)) {
                    return undefined;
                }

                return {
                    path: this.loginRoute,
                    query: {
                        ...(
                            !this.hasLoggedOutCondition(to) &&
                            !this.hasQueryRedirectProperty(to) ?
                                { redirect: to.fullPath } :
                                {}
                        ),
                    },
                };
            }
        }

        // A server render never refreshes (#3925), so a session that needs
        // one is still restoring here. Its guards belong to the browser's
        // pass, which refreshes first: deciding now would bounce a signed-in
        // user to the login route.
        if (
            this.isServer() &&
            this.storeRefs.status.value === StoreAuthStatus.RESTORING
        ) {
            return undefined;
        }

        let isValid = this.validateLoggedInCondition(to);

        if (!isValid) {
            return {
                path: this.loginRoute,
                query: {
                    ...(
                        !this.hasQueryRedirectProperty(to) ?
                            { redirect: to.fullPath } :
                            {}
                    ),
                },
            };
        }

        isValid = this.validateLoggedOutCondition(to);

        if (!isValid) {
            await this.store.logout();

            return undefined;
        }

        isValid = await this.validatePermissionCondition(to);

        if (!isValid) {
            if (from.path === to.path) {
                // Deliberately no `redirect`: the user was denied the route
                // they are already on, so carrying it into the login would
                // send them straight back into the same denial.
                await this.store.logout();

                return { path: this.loginRoute };
            }

            if (this.hasLoggedOutCondition(from)) {
                await this.store.logout();

                return this.backTo(from);
            }

            // A just-completed login arrives here from the callback route, and
            // sending the user back there is wrong twice over. That page's
            // only job is to bounce onward to the home route, so the denial
            // reads as "you were dropped somewhere random" rather than "you
            // may not open that page" — and `backTo` carries the query, so
            // the spent `code` would ride along and be re-exchanged. Name the
            // home route directly.
            if (typeof from.query.code === 'string') {
                return { path: this.homeRoute };
            }

            return this.backTo(from);
        }

        return undefined;
    }

    protected isServer() : boolean {
        return !!import.meta.server;
    }

    /**
     * Resolve a post-login destination, or undefined when the value is not a
     * site-relative path.
     *
     * The base is a fixed dummy origin, so a value that lands anywhere else
     * declared an authority of its own and is refused. That covers the whole
     * family in one comparison — `//host`, `https://host`, the `\`-for-`/`
     * variants a prefix check misses, and non-special schemes, which resolve
     * to the opaque `"null"` origin.
     */
    protected resolveDestination(value: string) : URL | undefined {
        if (!value) {
            return undefined;
        }

        let url : URL;

        try {
            url = new URL(value, DESTINATION_BASE);
        } catch {
            return undefined;
        }

        return url.origin === DESTINATION_BASE ? url : undefined;
    }

    protected withoutAuthorizationParams(
        route: RouteLocationNormalized,
    ) : RouteLocationAsPathGeneric {
        return {
            path: route.path,
            query: omitRecord(route.query, ['code', 'state', 'redirect']),
            hash: route.hash,
        };
    }

    /**
     * Return to a route the user already had.
     *
     * Passing `fullPath` as `path` looks equivalent and is not: vue-router
     * runs it through `parseURL`, which keeps the path and silently discards
     * the query and hash, so a bounce off `/users?page=2#row-7` used to land
     * on a bare `/users`.
     */
    protected backTo(route: RouteLocationNormalized) : RouteLocationAsPathGeneric {
        return {
            path: route.path,
            query: route.query,
            hash: route.hash,
        };
    }

    protected hasIgnoreAuthorizationCodeCondition(route: RouteLocationNormalized) {
        return route.matched.some(
            (matched) => !!matched.meta[RouteMetaKey.IGNORE_AUTHORIZATION_CODE],
        );
    }

    protected hasLoggedInCondition(route: RouteLocationNormalized) {
        return route.matched.some(
            (matched) => !!matched.meta[RouteMetaKey.REQUIRE_LOGGED_IN],
        );
    }

    protected validateLoggedInCondition(route: RouteLocationNormalized) {
        if (!this.hasLoggedInCondition(route)) {
            return true;
        }

        return this.storeRefs.status.value === StoreAuthStatus.AUTHENTICATED;
    }

    protected hasLoggedOutCondition(route: RouteLocationNormalized) {
        return route.matched.some(
            (matched) => matched.meta[RouteMetaKey.REQUIRE_LOGGED_OUT],
        );
    }

    protected validateLoggedOutCondition(route: RouteLocationNormalized) {
        if (!this.hasLoggedOutCondition(route)) {
            return true;
        }

        return this.storeRefs.status.value !== StoreAuthStatus.AUTHENTICATED;
    }

    protected hasPermissionCondition(route: RouteLocationNormalized) {
        return route.matched.some(
            (matched) => !!matched.meta[RouteMetaKey.REQUIRE_PERMISSIONS],
        );
    }

    protected async validatePermissionCondition(route: RouteLocationNormalized) : Promise<boolean> {
        if (!this.hasPermissionCondition(route)) {
            return true;
        }

        let identity : IdentityPolicyData | undefined;

        if (this.storeRefs.userId.value) {
            identity = {
                type: 'user',
                id: this.storeRefs.userId.value,
            };
        }

        for (let i = 0; i < route.matched.length; i++) {
            const match = route.matched[i];

            if (!match || !match.meta || !hasOwnProperty(match.meta, RouteMetaKey.REQUIRE_PERMISSIONS)) {
                continue;
            }

            const value = match.meta[RouteMetaKey.REQUIRE_PERMISSIONS] as
                RoutePermissionRequirement | RoutePermissionRequirement[] | undefined;
            let requirements : RoutePermissionRequirement[] = [];

            if (Array.isArray(value)) {
                requirements = value;
            } else if (value) {
                requirements = [value];
            }

            if (requirements.length === 0) {
                continue;
            }

            // preEvaluateOneOf takes one owner per call, so the entries are
            // grouped by owner and any passing group admits the route.
            const groups = new Map<string, {
                realmId?: string | null,
                clientId?: string | null,
                names: string[]
            }>();

            for (const requirement of requirements) {
                const entry = typeof requirement === 'string' ? { name: requirement } : requirement;
                const key = `${entry.realmId || ''}:${entry.clientId || ''}`;
                let group = groups.get(key);

                if (!group) {
                    group = {
                        realmId: entry.realmId,
                        clientId: entry.clientId,
                        names: [],
                    };
                    groups.set(key, group);
                }

                group.names.push(entry.name);
            }

            let permitted = false;

            for (const group of groups.values()) {
                try {
                    await this.store.permissionEvaluator.preEvaluateOneOf({
                        name: group.names,
                        realmId: group.realmId,
                        clientId: group.clientId,
                        data: new PolicyData({ [BuiltInPolicyType.IDENTITY]: identity }),
                    });
                    permitted = true;

                    break;
                } catch {
                    // the next owner may still admit the route
                }
            }

            if (!permitted) {
                return false;
            }
        }

        return true;
    }

    protected hasQueryRedirectProperty(route: RouteLocationNormalized) {
        return route.query && !!route.query.redirect;
    }
}
