/*
 * Copyright (c) 2023.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    AuthorizationCheckPermissions,
    AuthorizationCheckTargetRealms,
    IPermissionEvaluator,
    IdentityPolicyData,
} from '@authup/access';
import {
    AUTHORIZATION_CHECK_GRANTED,
    RealmScope,
    createAuthorizationCheckEvaluator,
} from '@authup/access';
import { OAuth2Error, OAuth2SubKind, getOAuth2TokenGrantExpiresIn } from '@authup/specs';
import { computed, markRaw, ref } from 'vue';
import type {
    OAuth2TokenGrantResponse,
    OAuth2TokenIntrospectionResponse,
} from '@authup/specs';
import { REALM_MASTER_NAME } from '@authup/core-kit';
import { CookieName, isClientErrorDueOutage, isClientErrorEndingSession } from '@authup/core-http-kit';
import { base64URLDecode } from '@authup/kit';
import { extractErrorContext } from '../error/index.ts';
import { buildHTTPClient } from '../http-client/build.ts';
import { isServerRuntime } from '../hydration/value.ts';
import { StoreAuthOrigin, StoreAuthStatus } from './constants.ts';
import { StoreDispatcherEventName } from './dispatcher/index.ts';
import { StorePermissionEvaluator, createDenyAllPermissionEvaluator } from './permission-evaluator.ts';
import { createStorePreferenceSync } from './preferences.ts';
import { buildRefreshLockName, runWithRefreshLock } from './refresh-lock.ts';
import type {
    RealmMinimal,
    StoreCreateContext,
    StoreLoginContext,
    StoreLogoutOptions,
    StorePreferenceRecord,
    StoreSetUserOptions,
    StoreTokenGrantAcquisition,
    UserMinimal,
} from './types.ts';

type InputFn = (...args: any[]) => Promise<any>;
type OutputFn<F extends InputFn> = (...args: Parameters<F>) => Promise<Awaited<ReturnType<F>>>;

type StagedAuthorization = {
    // the check-backed evaluator, or null for the name-only view
    evaluator: IPermissionEvaluator | null,
    // the verdicts it was built from, unless it denies everything
    permissions?: AuthorizationCheckPermissions,
    // the memoized answer it was built from
    source: Promise<AuthorizationCheckPermissions | null>,
    // the canonical form of what it decides with
    verdicts: string,
    // the identity the verdicts belong to and the memo key they were loaded
    // under, which keys the answers for other realms too
    identity: IdentityPolicyData,
    key: string,
};

function createPromiseShareWrapperFn<F extends InputFn>(
    fn: F,
) : OutputFn<F> {
    let promise : Promise<Awaited<ReturnType<F>>> | undefined;

    return (...args: Parameters<F>) => {
        if (promise) {
            return promise;
        }

        promise = new Promise<Awaited<ReturnType<F>>>(
            (resolve, reject) => {
                fn(...args)
                    .then((r) => resolve(r))
                    .catch((e) => reject(e));
            },
        );

        // not .finally(): the derived promise it returns would reject
        // unobserved whenever the shared promise rejects (unhandledrejection
        // on every failed refresh/resolve).
        const clear = () => {
            setTimeout(() => {
                promise = undefined;
            }, 0);
        };

        promise.then(clear, clear);

        return promise;
    };
}

export function createStore(context: StoreCreateContext) {
    const client = buildHTTPClient(context);
    const refreshLockName = buildRefreshLockName(context.cookiePrefix);

    // State rather than a local flag, so a server-side cookie read is carried
    // to the client in the pinia payload and not repeated there.
    const cookiesRead = ref<boolean>(false);

    // --------------------------------------------------------------------

    const accessToken = ref<string | null>(null);
    const setAccessToken = (input: string | null) => {
        accessToken.value = input;

        context.dispatcher.emit(
            StoreDispatcherEventName.ACCESS_TOKEN_UPDATED,
            input,
        );
    };

    // --------------------------------------------------------------------

    const accessTokenExpireDate = ref<Date | null>(null);
    const setAccessTokenExpireDate = (input: Date | number | string | null) => {
        if (typeof input === 'number' || typeof input === 'string') {
            accessTokenExpireDate.value = new Date(input); // verify microseconds or seconds
        } else {
            accessTokenExpireDate.value = input;
        }

        context.dispatcher.emit(
            StoreDispatcherEventName.ACCESS_TOKEN_EXPIRE_DATE_UPDATED,
            accessTokenExpireDate.value,
        );
    };

    // --------------------------------------------------------------------

    const refreshToken = ref<string | null>(null);
    const setRefreshToken = (input: string | null) => {
        refreshToken.value = input;

        context.dispatcher.emit(
            StoreDispatcherEventName.REFRESH_TOKEN_UPDATED,
            input,
        );

        if (input) {
            observeStoredRefreshToken();
        }
    };

    // --------------------------------------------------------------------

    // The OIDC id_token from the last grant response. Retained (+ stored in
    // the browser) so a downstream RP logout can pass it as `id_token_hint` to
    // the authup `end_session_endpoint` — otherwise every kit RP degrades to
    // the click-gated confirm page.
    const idToken = ref<string | null>(null);
    const setIdToken = (input: string | null) => {
        idToken.value = input;

        context.dispatcher.emit(
            StoreDispatcherEventName.ID_TOKEN_UPDATED,
            input,
        );
    };

    // --------------------------------------------------------------------

    /**
     * The token's subject, narrowed to what a consumer renders: the id every
     * owner-scoped query filters on, the name / display name the account chip
     * and the authorize page's "continue as" label read, and the address an
     * avatar hash is derived from. A full `User` was held here once, at the
     * cost of a `/userinfo` round-trip per restore.
     */
    const user = ref<UserMinimal | null>(null);
    const userId = computed<string | null>(() => (user.value ? user.value.id : null));

    // Narrowed at the sink like `setRealmManagement`: callers hand over whole
    // entity rows (the account console re-seeds it from the profile form's
    // response), and the ref is what the SSR payload carries.
    // A user seeded from the browser's storage: shown until the session
    // resolves, then replaced by the token's subject whatever its id.
    let userProvisional = false;

    const setUser = (input: (UserMinimal & StorePreferenceRecord) | null, options: StoreSetUserOptions = {}) => {
        userProvisional = false;

        user.value = input ? {
            id: input.id,
            name: input.name,
            displayName: input.displayName,
            email: input.email,
        } : null;

        if (input) {
            preferenceSync.apply(input, options.saved);
        }

        context.dispatcher.emit(StoreDispatcherEventName.USER_UPDATED, user.value);
    };

    /**
     * Show the user the last session of this browser held while the session
     * resolves. Nothing is emitted and no preference applied: the record is
     * as old as that session.
     */
    const seedUser = (input: UserMinimal) => {
        user.value = {
            id: input.id,
            name: input.name,
            displayName: input.displayName,
            email: input.email,
        };

        userProvisional = true;
    };

    // --------------------------------------------------------------------

    // The id of the session backing the current access token. Sourced from the
    // token introspection response so the UI can mark "this device" and avoid a
    // confusing silent self-logout on the current row.
    const sessionId = ref<string | null>(null);

    // The achieved OIDC acr of the current session's token (urn:authup:pwd |
    // urn:authup:mfa), sourced from introspection. Lets the hosted authorize
    // ladder skip a redundant second-factor prompt right after a login whose
    // grant already verified the factor (otp param / MFA-pending ticket).
    const acr = ref<string | null>(null);


    // --------------------------------------------------------------------

    const realm = ref<RealmMinimal | null>(null);
    const realmId = computed<string | undefined>(() => (realm.value ? realm.value.id : undefined));
    const realmName = computed<string | undefined>(() => (realm.value ? realm.value.name : undefined));
    const realmIsRoot = computed<boolean>(() => {
        if (realm.value) {
            return realm.value.name === REALM_MASTER_NAME;
        }

        return false;
    });

    // Narrowed at the sink, not at the call sites: the management realm is
    // cookie-persisted, and callers hand over whole entity rows (the realm
    // switcher passes the table row straight through), so the free-text
    // `description` column would ride the header of every request. The
    // display name is the one label the chrome renders, so it stays.
    const pickRealm = (input: RealmMinimal) : RealmMinimal => ({
        id: input.id,
        name: input.name,
        ...(typeof input.displayName !== 'undefined' ? { displayName: input.displayName } : {}),
    });

    const realmManagement = ref<RealmMinimal | null>(null);
    const realmManagementId = computed<string | undefined>(() => (realmManagement.value ? realmManagement.value.id : realmId.value));
    const realmManagementName = computed<string | undefined>(() => (realmManagement.value ? realmManagement.value.name : realmName.value));

    const setRealmManagement = (input: RealmMinimal | null) => {
        realmManagement.value = input ? pickRealm(input) : null;

        context.dispatcher.emit(
            StoreDispatcherEventName.REALM_MANAGEMENT_UPDATED,
            realmManagement.value,
        );
    };

    // --------------------------------------------------------------------

    // Raw: pinia makes the store object reactive, and an evaluator read
    // through it would hand its verdicts on as proxies, which the evaluator
    // built from them cannot clone.
    const permissionEvaluator = markRaw(new StorePermissionEvaluator());

    // --------------------------------------------------------------------

    const preferenceSync = createStorePreferenceSync({
        client,
        preferences: context.preferences ?? {},
        userId: () => user.value?.id,
        accessToken: () => (context.cookieSession ? undefined : accessToken.value ?? undefined),
    });

    // --------------------------------------------------------------------

    // Marks an interactive login()/exchangeAuthorizationCode() in flight —
    // status reads AUTHENTICATING for its whole duration, so consumers never
    // have to interpret the intermediate token/realm/user writes.
    const interactionInFlight = ref<StoreAuthOrigin.LOGIN | StoreAuthOrigin.EXCHANGE | null>(null);

    // How the current session became authenticated in THIS app instance.
    // Stamped by login()/exchangeAuthorizationCode() on success and by a
    // resolve() that finds a session while no origin is set (cookie restore);
    // a later resolve() never overwrites an interactive origin.
    const lastAuthOrigin = ref<`${StoreAuthOrigin}` | null>(null);

    // Presence-derived on purpose: reachable from cookie hydration and
    // from @pinia/nuxt payload hydration alike (an internal "resolved" flag
    // would desync from the transferred refs). AUTHENTICATED = the state is
    // complete, not "server-validated" — validation is resolve()'s job.
    const status = computed<StoreAuthStatus>(() => {
        if (interactionInFlight.value) {
            return StoreAuthStatus.AUTHENTICATING;
        }

        if (context.cookieSession) {
            // There is no token to derive presence from — the credential is an
            // opaque `HttpOnly` cookie this code cannot read, so the session is
            // exactly what the last resolve() brought back. RESTORING is
            // therefore unreachable, which is load-bearing: a consumer that
            // treats a settled RESTORING as a failed resolve (the account
            // console's router guard does) would sign every cookie session out.
            return realm.value && user.value ?
                StoreAuthStatus.AUTHENTICATED :
                StoreAuthStatus.UNAUTHENTICATED;
        }

        if (!accessToken.value) {
            // A surviving refresh token is session presence too: the
            // access-token cookie expires via maxAge while the refresh-token
            // cookie is a session cookie, so an RT-only hydration is a normal
            // restorable state — it must read RESTORING for the whole restore
            // instead of flapping unauthenticated → restoring mid-resolve().
            return refreshToken.value ?
                StoreAuthStatus.RESTORING :
                StoreAuthStatus.UNAUTHENTICATED;
        }

        return realm.value && user.value ?
            StoreAuthStatus.AUTHENTICATED :
            StoreAuthStatus.RESTORING;
    });

    // Bumped by cleanup(). An interaction/revalidation captures the value when
    // it starts staging and its commit aborts when it changed — a logout that
    // interleaved with the staged network round-trips must not be undone by a
    // late commit (zombie-commit guard).
    const tokenGeneration = ref(0);

    // The current session has been validated (introspected) once in this app
    // instance. Not returned: per-instance bookkeeping, deliberately NOT part
    // of the hydration payload — a fresh instance always revalidates.
    const validated = ref(false);

    // A token refresh landed since the last commit: status stays
    // authenticated, but the next resolve() runs an AWAITED revalidation
    // (failure keeps routing into the navigation guards' catch).
    const resolutionStale = ref(false);

    // The memoized answer `POST /authorization/check` serves, and the store's
    // ONLY authorization source. This store is always a browser client acting
    // AS the actor, and that route is the one built for it: no permission gate
    // and no login gate, answering the caller's own verdicts.
    //
    // `GET /authorization` is deliberately NOT consulted. It is the
    // resource-server surface -- an identity-free catalog read once with a
    // client credential to decide for many actors -- and it is gated on
    // `PERMISSION_READ` / `_UPDATE` / `_DELETE`, which a browser client's user
    // may or may not hold. Asking it first made the rung depend on the actor:
    // one console control was gated by locally evaluated policy trees for an
    // administrator and by server verdicts for everyone else, after a wasted
    // 403. Asking it as a FALLBACK is worse than pointless, since the check
    // answers every caller, so nothing could ever reach it.
    //
    // It is per IDENTITY and per GRANT SET, so cleanup() alone cannot key it.
    // A revalidation never cleans up (the credential is active), and it
    // carries a fresh introspection, so both halves of that key can move under
    // a memo that only cleanup() clears: the subject, since the two consoles
    // share one cookie session on one origin and signing in as someone else in
    // another tab would gate this one on the previous subject's verdicts; and
    // the grants, since the answer BAKES THEM IN server-side. Keyed on both,
    // the memo is fresh whenever the introspection's own authorization inputs
    // move and reused when they do not, so an unchanged session asks once and
    // a role bound or removed mid-session is picked up on the next resolve.
    //
    // It is also per INSTANT. A date or time policy settles against the
    // server's clock, so the server says when its answer may change
    // (`Cache-Control: max-age`) and the memo stops being current then:
    // `checkDeadline` is that moment on THIS clock (receipt time plus the
    // relative max-age, so a skewed client clock does not matter).
    let checkPromise : Promise<AuthorizationCheckPermissions | null> | undefined;
    let checkKey : string | undefined;
    let checkDeadline : number | undefined;

    // An idle tab resolves nothing, so a deadline alone would only be noticed
    // on the next navigation: the timer refetches the verdicts when it passes
    // and swaps what `permissionEvaluator` delegates to. A bearer session is
    // not revalidated per navigation either, so its resolve refetches an
    // expired memo too, for a timer that sleep or background throttling held
    // back. `permissionRevision` is bumped whenever the verdicts of a running
    // session CHANGE, by that swap or by a commit, because nothing else about
    // the session moves and a consumer keyed on `status` would never
    // re-evaluate. An answer equal to the committed one does not bump it:
    // every cookie-mode navigation commits, the timer refetches at every
    // deadline, and each recompute briefly reads the fail-closed default.
    let checkTimer : ReturnType<typeof setTimeout> | undefined;
    const permissionRevision = ref(0);

    // The canonical form of the verdicts the committed evaluator was built from.
    let committedVerdicts : string | undefined;

    // The introspection the current session was committed from: the timer
    // rebuilds the verdicts for exactly that session, and a commit that
    // replaced it (a revalidation, another subject) supersedes the refetch.
    let committedIntrospection : OAuth2TokenIntrospectionResponse | undefined;

    const clearCheckTimer = () => {
        if (!(typeof checkTimer !== 'undefined')) {
            return;
        }

        clearTimeout(checkTimer);
        checkTimer = undefined;
    };

    const resetCheck = () => {
        checkPromise = undefined;
        checkKey = undefined;
        checkDeadline = undefined;
    };

    // --------------------------------------------------------------------

    // Returns the generation it bumped to: a caller staging a session MUST use
    // that value (not a later tokenGeneration read) — the bump happens before
    // the awaited revoke round-trips, so a concurrent interaction's cleanup()
    // may bump again before this one resumes, and reading the ref afterwards
    // would let both commits pass the guard (the loser's committed tokens
    // would be clobbered without revocation).
    const cleanup = async (options: { revokeTokens?: boolean } = {}) : Promise<number> => {
        const tempAccessToken = accessToken.value;
        const tempRefreshToken = refreshToken.value;

        setAccessToken(null);
        setAccessTokenExpireDate(null);
        setRefreshToken(null);
        setIdToken(null);
        setUser(null);
        sessionId.value = null;
        acr.value = null;
        realm.value = null;
        setRealmManagement(null);

        lastAuthOrigin.value = null;

        permissionEvaluator.reset();
        resetCheck();
        resetRealmChecks();
        clearCheckTimer();
        checkRetryDelay = CHECK_RETRY_DELAY;
        committedIntrospection = undefined;
        committedVerdicts = undefined;
        preferenceSync.reset();

        validated.value = false;
        resolutionStale.value = false;
        tokenGeneration.value += 1;

        const generation = tokenGeneration.value;

        if (options.revokeTokens === false) {
            return generation;
        }

        try {
            if (tempAccessToken) {
                await client.token.revoke({ token: tempAccessToken });
            }
        } catch {
            // ...
        }

        try {
            if (tempRefreshToken) {
                await client.token.revoke({ token: tempRefreshToken });
            }
        } catch {
            // ...
        }

        return generation;
    };

    // --------------------------------------------------------------------

    // Pure fetchers — they take the token explicitly and mutate nothing, so a
    // session can be STAGED across multiple round-trips and committed in one
    // synchronous block (no consumer ever observes a half-built store).

    /**
     * The `active` check is the point of the wrapper. The endpoint answers 200
     * with the full payload for a token it will not honour - revoked, or past
     * its expiry - so reading the claims alone commits a dead token as a live
     * session: identity set, permissions set, validated true, right up until
     * the next protected call 401s.
     *
     * Rejecting instead of returning a flag hands both staging sites the path
     * they already have for an introspection that failed outright: a stale
     * restore falls through to `refreshSession()`, and a fresh grant reverts
     * and revokes what it staged.
     */
    const fetchTokenIntrospection = async (
        token: string,
    ) : Promise<OAuth2TokenIntrospectionResponse> => {
        const response = await client.token.introspect<OAuth2TokenIntrospectionResponse>(
            { token },
            {
                authorizationHeader: {
                    type: 'Bearer',
                    token,
                },
            },
        );

        if (!response.active) {
            throw new OAuth2Error('The access token is not active.');
        }

        return response;
    };

    /**
     * The verdicts for the global definitions, the ones owned by this
     * session's realm or client, and the ones owned by whatever realm or
     * client the session holds a grant of (`granted`), so a user of one realm
     * granted a permission another realm owns gets that entry too. Each is
     * asked about the two target realms this session knows at staging: its
     * own and the global rows, which is the reach a realm administrator's
     * reads are held at and what a console gates on. A
     * realm the request never named is fail-closed in the evaluator, so a
     * surface that later asks about a third realm needs its own call rather
     * than a wider answer here.
     *
     * A `404` (a server predating the route) memoizes as null and lands on the
     * name-only view, so a console newer than its server keeps working. Any
     * other failure rejects and clears the memo, so the next resolve retries.
     */
    const fetchCheck = async (
        token?: string,
        targetRealms: AuthorizationCheckTargetRealms = RealmScope.OWN_OR_NULL,
    ) : Promise<{
        permissions: AuthorizationCheckPermissions | null,
        maxAge?: number
    }> => {
        try {
            const { data, maxAge } = await client.authorization.checkWithMaxAge(
                {
                    realms: AUTHORIZATION_CHECK_GRANTED,
                    clients: AUTHORIZATION_CHECK_GRANTED,
                    targetRealms,
                },
                token ? { authorizationHeader: { type: 'Bearer', token } } : undefined,
            );

            return { permissions: data, maxAge };
        } catch (e) {
            const { status } = extractErrorContext(e);

            if (status === 404) {
                return { permissions: null };
            }

            throw e;
        }
    };

    const isCheckExpired = () => typeof checkDeadline !== 'undefined' &&
        Date.now() >= checkDeadline;

    const loadCheck = (key: string, token?: string) : Promise<AuthorizationCheckPermissions | null> => {
        if (!checkPromise || checkKey !== key || isCheckExpired()) {
            const promise : Promise<AuthorizationCheckPermissions | null> = fetchCheck(token).then((result) => {
                if (checkPromise === promise) {
                    checkDeadline = typeof result.maxAge === 'number' ?
                        Date.now() + (result.maxAge * 1000) :
                        undefined;
                }

                return result.permissions;
            }).catch((e) => {
                if (checkPromise === promise) {
                    resetCheck();
                }

                throw e;
            });

            checkPromise = promise;
            checkKey = key;
            checkDeadline = undefined;
        }

        return checkPromise;
    };

    // The answers for resource realms the session's verdicts do not cover,
    // one request per realm, keyed like the session's own memo: an answer
    // belongs to the identity and grants it was computed for, so a memo whose
    // key moved is dropped whole. A mounted check re-evaluates on nothing but
    // `permissionRevision`, so every completed request compares its answer
    // with the realm's last one and bumps it when they differ, whoever asked.
    // An answer with a `max-age` is asked again by a timer at its deadline,
    // and a failed request retries with backoff, since the answer a mounted
    // check settled on (a denial, for a failure) is otherwise never revisited.
    type RealmCheck = {
        promise: Promise<AuthorizationCheckPermissions | null>,
        deadline?: number
    };

    // the last answer per realm in canonical form, '' after a failure
    let realmChecks = new Map<string, RealmCheck>();
    let realmAnswers = new Map<string, string>();
    let realmTimers = new Map<string, ReturnType<typeof setTimeout>>();
    let realmRetryDelays = new Map<string, number>();
    let realmChecksKey : string | undefined;

    const dropRealmChecks = () => {
        realmTimers.forEach((timer) => clearTimeout(timer));

        realmChecks = new Map();
        realmAnswers = new Map();
        realmTimers = new Map();
        realmRetryDelays = new Map();
    };

    const resetRealmChecks = () => {
        dropRealmChecks();
        realmChecksKey = undefined;
    };

    const armRealmCheckTimer = (key: string, realm: string, delay: number) => {
        if (isServerRuntime()) {
            return;
        }

        const existing = realmTimers.get(realm);

        if (typeof existing !== 'undefined') {
            clearTimeout(existing);
        }

        const timers = realmTimers;

        timers.set(realm, setTimeout(() => {
            timers.delete(realm);

            if (realmChecksKey !== key || realmTimers !== timers) {
                return;
            }

            // A delay past what a timer holds was capped: wait out the rest.
            const entry = realmChecks.get(realm);

            if (entry && typeof entry.deadline === 'number' && Date.now() < entry.deadline) {
                armRealmCheckTimer(key, realm, entry.deadline - Date.now());

                return;
            }

            loadRealmCheck(key, realm).catch(() => { /* retried by the failure path */ });
        }, Math.min(Math.max(0, delay), 2 ** 31 - 1)));
    };

    const loadRealmCheck = (
        key: string,
        realm: string,
    ) : Promise<AuthorizationCheckPermissions | null> => {
        if (realmChecksKey !== key) {
            dropRealmChecks();
            realmChecksKey = key;
        }

        const cached = realmChecks.get(realm);

        if (
            cached &&
            (typeof cached.deadline === 'undefined' || Date.now() < cached.deadline)
        ) {
            return cached.promise;
        }

        let token : string | undefined;

        if (!context.cookieSession) {
            if (!accessToken.value) {
                return Promise.resolve(null);
            }

            token = accessToken.value;
        }

        const memo = realmChecks;
        const isCurrent = () => realmChecks === memo && memo.get(realm) === entry;

        const entry : RealmCheck = {
            promise: fetchCheck(token, [realm]).then((result) => {
                if (!isCurrent()) {
                    return result.permissions;
                }

                const answer = JSON.stringify(result.permissions);
                const previous = realmAnswers.get(realm);

                realmAnswers.set(realm, answer);
                realmRetryDelays.delete(realm);

                if (typeof previous !== 'undefined' && previous !== answer) {
                    permissionRevision.value += 1;
                }

                if (typeof result.maxAge === 'number') {
                    entry.deadline = Date.now() + (result.maxAge * 1000);
                    armRealmCheckTimer(key, realm, result.maxAge * 1000);
                }

                return result.permissions;
            }).catch((e) => {
                if (isCurrent()) {
                    memo.delete(realm);
                    realmAnswers.set(realm, '');

                    const delay = realmRetryDelays.get(realm) ?? CHECK_RETRY_DELAY;

                    realmRetryDelays.set(realm, Math.min(delay * 2, CHECK_RETRY_MAX_DELAY));
                    armRealmCheckTimer(key, realm, delay);
                }

                throw e;
            }),
        };

        memo.set(realm, entry);

        return entry.promise;
    };

    /**
     * What the memoized answer depends on and the introspection can tell us
     * about: the subject it is derived for, the token's scope (the server
     * withholds the identity from a bearer holding no `global` scope, so a
     * scope-restricted one is answered a denying set) and the grant list the
     * answer was computed over. The grants are compared by value rather than
     * by count or identity, so a changed `realmScope` or junction policy is a
     * different key; the comparison can only ever over-refetch (a server
     * reordering rows spends one request), never reuse an answer whose inputs
     * moved.
     */
    const buildCheckKey = (
        introspection: OAuth2TokenIntrospectionResponse,
        identity: IdentityPolicyData,
    ) : string => JSON.stringify([
        identity.id,
        identity.type,
        identity.realmId ?? null,
        introspection.scope ?? null,
        introspection.permissions ?? [],
    ]);

    /**
     * What a committed evaluator decides with, in a form two answers can be
     * compared by: the identity it evaluates realm matches against, and the
     * verdicts, sorted, or the introspection's grants for the name-only view
     * a 404 lands on. A malformed answer builds the deny-all evaluator and is
     * compared verbatim.
     */
    const buildVerdictsKey = (
        identity: IdentityPolicyData,
        permissions: AuthorizationCheckPermissions | null,
        introspection: OAuth2TokenIntrospectionResponse,
    ) : string => {
        let verdicts : unknown = ['names', introspection.permissions ?? []];

        if (permissions) {
            try {
                verdicts = permissions
                    .map((entry) => JSON.stringify([
                        entry.name,
                        entry.realmId ?? null,
                        entry.clientId ?? null,
                        [...entry.targetRealms].sort((x, y) => String(x).localeCompare(String(y))),
                    ]))
                    .sort();
            } catch {
                verdicts = ['invalid', permissions];
            }
        }

        return JSON.stringify([
            identity.id,
            identity.realmId ?? null,
            identity.realmName ?? null,
            verdicts,
        ]);
    };

    const buildIdentity = (
        introspection: OAuth2TokenIntrospectionResponse,
    ) : IdentityPolicyData => {
        if (
            !introspection.sub ||
            (
                introspection.sub_kind !== OAuth2SubKind.USER &&
                introspection.sub_kind !== OAuth2SubKind.CLIENT
            )
        ) {
            throw new OAuth2Error('The introspection names no subject.');
        }

        return {
            id: introspection.sub,
            type: introspection.sub_kind,
            realmId: introspection.realm_id ?? undefined,
            realmName: introspection.realm_name ?? undefined,
            // A client subject IS its own client, the way `toIdentityPolicyData`
            // resolves it server-side; a user is never one, since no user row
            // carries a client. Deliberately NOT the response's `client_id`
            // claim, which is the client the TOKEN was issued to: reading it
            // would tell an identity policy that every console user is the
            // console's own client, and on the server the same mistake made
            // the grant narrowing drop every global permission.
            clientId: introspection.sub_kind === OAuth2SubKind.CLIENT ?
                introspection.sub :
                null,
        };
    };

    /**
     * The session's evaluator, staged like the introspection and committed
     * with it: the verdicts `POST /authorization/check` answers for the
     * identity the introspection names.
     *
     * That route is the ONLY authorization source here, and the store asks it
     * for every session rather than choosing a source per actor. It carries no
     * permission gate and no login gate, so it answers every caller the same
     * way, which is what a console needs: its gating must not depend on
     * whether the signed-in user happens to hold the permission family
     * `GET /authorization` is gated on. Nothing is lost by not consulting that
     * catalog. Every question a consumer asks here is a name-only
     * `preEvaluateOneOf`, which the verdicts answer at least as precisely,
     * having been evaluated server-side against the identity's own realm and
     * the global rows, where a realm-less pre-gate over the catalog
     * neutral-passes reach and would pass a `realmScope: none` grant.
     *
     * A server that serves no such route answers 404, which memoizes as null
     * and lands the caller on the name-only view.
     *
     * A build that fails commits a DENY-ALL evaluator and never rejects: the
     * credential is valid, only the authorization data is not, and a rejection
     * here reverts the staged session, revokes its grant and reaches the
     * console guards as a logout. A failure to FETCH still rejects, since
     * nothing is known about the answer, and the next resolve retries.
     */
    const buildAuthorization = async (
        introspection: OAuth2TokenIntrospectionResponse,
        token?: string,
    ) : Promise<StagedAuthorization> => {
        const identity = buildIdentity(introspection);
        const key = buildCheckKey(introspection, identity);

        const source = loadCheck(key, token);
        const permissions = await source;
        const verdicts = buildVerdictsKey(identity, permissions, introspection);

        if (!permissions) {
            return {
                evaluator: null,
                source,
                verdicts,
                identity,
                key,
            };
        }

        try {
            return {
                evaluator: await createAuthorizationCheckEvaluator({ permissions, identity }),
                permissions,
                source,
                verdicts,
                identity,
                key,
            };
        } catch {
            return {
                evaluator: createDenyAllPermissionEvaluator(),
                source,
                verdicts,
                identity,
                key,
            };
        }
    };

    /**
     * The introspected token's subject, built from the response itself: the
     * introspection endpoint resolves the identity server-side and answers
     * with its OpenID claims (`name`, `email`, and `displayName` under
     * `nickname`), so a second `/userinfo` round-trip fetched a whole entity
     * to restate fields the store already had in hand.
     *
     * Deriving it also settles the identity question the predecessor had to ask
     * separately: the held user cannot drift from the token, because it IS the
     * token's subject on every commit. A non-user subject yields null rather
     * than a failed lookup: `/userinfo` refuses a client subject, which would
     * take the whole `resolve()` down with it.
     */
    const buildUser = (
        introspection: OAuth2TokenIntrospectionResponse,
    ) : UserMinimal | null => {
        if (
            introspection.sub_kind !== OAuth2SubKind.USER ||
            !introspection.sub
        ) {
            return null;
        }

        const {
            name,
            nickname,
            email,
        } = introspection;

        return {
            id: introspection.sub,
            name: name || '',
            displayName: nickname || null,
            email: email || '',
        };
    };

    type SessionCommitContextBase = {
        // tokenGeneration captured when staging started
        generation: number,
        // tokens to apply — absent for a revalidation of the current token
        grant?: OAuth2TokenGrantResponse,
        introspection: OAuth2TokenIntrospectionResponse,
        // the check-backed evaluator (null for the name-only view) and what it
        // was built from
        authorization: StagedAuthorization,
        // login/exchange stamp explicitly; a restore stamps only when unset
        origin?: StoreAuthOrigin.LOGIN | StoreAuthOrigin.EXCHANGE,
    };

    /**
     * `tokenless` is an EXPLICIT discriminator, not a derived one. Cookie mode
     * commits a session that has no token at all, and the guards below ask
     * "is this still the current token" — left to `ctx.token ===
     * accessToken.value` that comparison would be decided by an
     * `undefined === null` accident and answer false forever, permanently
     * skipping the `resolutionStale` clear.
     */
    type SessionCommitContext = SessionCommitContextBase & (
        {
            tokenless?: false,
            // the token introspection ran against
            token: string,
        } | {
            tokenless: true,
            token?: undefined,
        }
    );

    // Retried after a failed timer refetch: the failure is left alone (the
    // previous verdicts stay and the next resolve may retry too), but an idle
    // tab would otherwise never ask again.
    // It backs off, doubling up to five minutes, and starts over once a
    // refetch succeeds.
    const CHECK_RETRY_DELAY = 30_000;
    const CHECK_RETRY_MAX_DELAY = 300_000;

    // setTimeout overflows past a signed 32-bit delay and fires at once; a
    // longer wait is re-armed in steps instead.
    const CHECK_TIMER_MAX_DELAY = 2 ** 31 - 1;

    let checkRetryDelay = CHECK_RETRY_DELAY;

    /**
     * Install what a staged authorization evaluates with, and tell mounted
     * consumers when the verdicts differ from the committed ones. The first
     * commit of a session flips `status`, which re-evaluates on its own.
     */
    const applyAuthorization = (
        authorization: StagedAuthorization,
        introspection: OAuth2TokenIntrospectionResponse,
    ) => {
        if (authorization.evaluator) {
            const {
                permissions,
                identity,
                key,
            } = authorization;

            permissionEvaluator.setEvaluator(
                authorization.evaluator,
                permissions ?
                    {
                        key,
                        identity,
                        permissions,
                        load: (realm) => loadRealmCheck(key, realm),
                    } :
                    undefined,
            );
        } else {
            permissionEvaluator.setPermissions(introspection.permissions ?? []);
        }

        if (committedIntrospection && committedVerdicts !== authorization.verdicts) {
            permissionRevision.value += 1;
        }

        committedVerdicts = authorization.verdicts;
    };

    const armCheckTimer = (delay?: number) => {
        clearCheckTimer();

        if (isServerRuntime()) {
            return;
        }

        let wait = delay;

        if (typeof wait === 'undefined') {
            if (typeof checkDeadline === 'undefined') {
                return;
            }

            wait = Math.max(0, checkDeadline - Date.now());
        }

        checkTimer = setTimeout(() => {
            checkTimer = undefined;
            refreshCheck();
        }, Math.min(wait, CHECK_TIMER_MAX_DELAY));
    };

    /**
     * Rebuild the verdicts of the committed session once its answer expired.
     * Nothing else of the session is touched, and a failure never signs the
     * user out: the credential is fine, only a snapshot of its authorization
     * aged, so the old evaluator stays until a later attempt succeeds.
     */
    const refreshCheck = async () : Promise<void> => {
        const introspection = committedIntrospection;

        if (!introspection) {
            return;
        }

        // A timer fires on this clock at the earliest, but it may also have
        // been clamped to the maximum delay, so it can be early. A memo a
        // failed refetch dropped is the retry, and carries no deadline.
        if (checkPromise && !isCheckExpired()) {
            armCheckTimer();

            return;
        }

        const generation = tokenGeneration.value;

        let token : string | undefined;

        if (!context.cookieSession) {
            if (!accessToken.value) {
                return;
            }

            token = accessToken.value;
        }

        const retry = () => {
            if (!(committedIntrospection === introspection &&
                generation === tokenGeneration.value)) {
                return;
            }

            armCheckTimer(checkRetryDelay);
            checkRetryDelay = Math.min(checkRetryDelay * 2, CHECK_RETRY_MAX_DELAY);
        };

        let authorization : StagedAuthorization;

        try {
            authorization = await buildAuthorization(introspection, token);
        } catch {
            retry();

            return;
        }

        // A logout or another commit landed meanwhile: that commit carries
        // verdicts of its own and armed its own timer.
        if (
            committedIntrospection !== introspection ||
            generation !== tokenGeneration.value
        ) {
            return;
        }

        // The memo moved on while this answer was in flight (a resolve with
        // other grants replaced it): the load that replaced it commits its
        // own, newer verdicts, and installing these would be installing
        // stale ones. A replacement that failed left no memo and commits
        // nothing, so this one retries.
        if (checkPromise !== authorization.source) {
            if (!checkPromise) {
                retry();
            }

            return;
        }

        checkRetryDelay = CHECK_RETRY_DELAY;
        applyAuthorization(authorization, introspection);
        armCheckTimer();
    };

    // The single synchronous write path for a staged session. The write order
    // is load-bearing (expire date before access token — the cookie listener
    // derives the token cookie's maxAge from the already-written expire date)
    // and nothing in here may await. Atomicity holds for the reactive layer;
    // dispatcher subscribers (cookie sync, auth hook) still observe the
    // individual setter events synchronously, exactly as before.
    const commitSession = (ctx: SessionCommitContext) : boolean => {
        if (ctx.generation !== tokenGeneration.value) {
            return false;
        }

        if (ctx.grant) {
            applyTokenGrantResponse(ctx.grant);
        }

        // A tokenless commit is always current: nothing can rotate a token
        // that does not exist.
        const tokenIsCurrent = ctx.tokenless ?
            true :
            ctx.token === accessToken.value;

        // A background hook refresh may have rotated the token while a
        // revalidation's introspection was in flight — never re-arm the
        // expire date (and thus the refresh timer) from a superseded token.
        // Cookie mode never arms it at all: an expire date would start a
        // refresh timer with no refresh token behind it.
        if (tokenIsCurrent && !ctx.tokenless && ctx.introspection.exp) {
            setAccessTokenExpireDate(new Date(ctx.introspection.exp * 1000));
        }

        if (ctx.introspection.session_id) {
            sessionId.value = ctx.introspection.session_id;
        }

        acr.value = ctx.introspection.acr ?? null;

        if (
            ctx.introspection.realm_id &&
            ctx.introspection.realm_name
        ) {
            // Not persisted: a realm cookie would open a pre-resolve
            // staleness surface.
            realm.value = {
                id: ctx.introspection.realm_id,
                name: ctx.introspection.realm_name,
            };

            if (!realmManagement.value) {
                setRealmManagement(realm.value);
            }
        }

        // Only the subject IDENTITY is authoritative here. A held user with the
        // same id is at least as fresh as these claims — the account console
        // re-seeds it from its own profile-form response — and a commit staged
        // before such a save would otherwise revert the name it just wrote. The
        // predecessor kept it for the same reason: `isTokenSubject` skipped the
        // fetch on an id match. A user seeded from storage is the exception:
        // it is as old as the session that wrote it.
        const subject = buildUser(ctx.introspection);

        if (userProvisional || !user.value || user.value.id !== subject?.id) {
            setUser(subject);
        }

        preferenceSync.seed(ctx.introspection);

        applyAuthorization(ctx.authorization, ctx.introspection);
        committedIntrospection = ctx.introspection;
        armCheckTimer();

        validated.value = true;

        // A background hook refresh that rotated the token mid-staging set the
        // flag for the NEW token — clearing it for a superseded commit would
        // skip the promised awaited revalidation on the next resolve().
        if (tokenIsCurrent) {
            resolutionStale.value = false;
        }

        if (ctx.origin) {
            lastAuthOrigin.value = ctx.origin;
        } else if (!lastAuthOrigin.value) {
            lastAuthOrigin.value = StoreAuthOrigin.RESTORE;
        }

        return true;
    };

    // A staged grant that will never be committed (failure or abort) must be
    // revoked best-effort: the tokens were never written to any ref or cookie,
    // so no later logout() could reach them — without this, a transient
    // introspection failure orphans a live server session.
    const revokeStagedGrant = async (response: OAuth2TokenGrantResponse) => {
        try {
            await client.token.revoke({ token: response.access_token });
        } catch {
            // best-effort
        }

        if (response.refresh_token) {
            try {
                await client.token.revoke({ token: response.refresh_token });
            } catch {
                // best-effort
            }
        }
    };

    // --------------------------------------------------------------------

    const applyTokenGrantResponse = (
        response: OAuth2TokenGrantResponse,
    ) => {
        // An unknown expiry arms no refresh timer: the 401 renewal path
        // refreshes once the token is refused.
        const expiresIn = getOAuth2TokenGrantExpiresIn(response);

        setAccessTokenExpireDate(typeof expiresIn === 'number' ?
            new Date(Date.now() + expiresIn * 1000) :
            null);
        setAccessToken(response.access_token);

        if (response.refresh_token) {
            setRefreshToken(response.refresh_token);
        } else {
            setRefreshToken(null);
        }

        // A refresh grant response carries no id_token — keep the retained one
        // rather than clearing it (the session is unchanged).
        if (response.id_token) {
            setIdToken(response.id_token);
        }

        // A bare token apply leaves the identity data (realm/user/permissions)
        // unrefreshed — the next resolve() runs an awaited revalidation.
        // commitSession() clears the flag again right after it applies a
        // grant, so only token-only updates (refresh grants) stay stale.
        resolutionStale.value = true;
    };

    // --------------------------------------------------------------------

    /**
     * The grant another tab already rotated the presented token into, read
     * from the stored session, or undefined when there is none to adopt.
     */
    const readStoredRefreshToken = () : string | undefined => {
        const value = context.readStored ?
            context.readStored(CookieName.REFRESH_TOKEN) :
            undefined;

        return typeof value === 'string' && value ? value : undefined;
    };

    // Whether this instance ever saw the stored refresh token. A host that
    // stores none (a memory-only store) never does, and for it a missing
    // entry says nothing.
    let storedObserved = false;

    const observeStoredRefreshToken = () : string | undefined => {
        const value = readStoredRefreshToken();

        if (value) {
            storedObserved = true;
        }

        return value;
    };

    /**
     * Whether the stored refresh token of the session this instance holds is
     * gone: another tab signed out.
     */
    const isStoredSessionGone = () : boolean => {
        if (
            !context.readStored ||
            isServerRuntime() ||
            !refreshToken.value ||
            observeStoredRefreshToken()
        ) {
            return false;
        }

        return storedObserved;
    };

    /**
     * End a session another tab signed out of. The token this instance still
     * holds in memory is never presented again, since a refresh would write a
     * new pair back into the storage and undo that logout. It is revoked
     * instead, for a logout whose own revocation got no answer.
     */
    const endSessionWithoutStored = async () : Promise<void> => {
        await cleanup();

        context.dispatcher.emit(StoreDispatcherEventName.SESSION_EXPIRED);
    };

    /**
     * The grant this instance holds, or undefined when it holds none.
     */
    const readCurrentGrant = () : OAuth2TokenGrantResponse | undefined => {
        if (!accessToken.value || !refreshToken.value) {
            return undefined;
        }

        const grant : OAuth2TokenGrantResponse = {
            access_token: accessToken.value,
            refresh_token: refreshToken.value,
            token_type: 'Bearer',
        };

        if (accessTokenExpireDate.value) {
            const expireTime = new Date(accessTokenExpireDate.value).getTime();

            grant.expires_in = Math.max(1, Math.floor((expireTime - Date.now()) / 1000));
        }

        return grant;
    };

    const readAdoptableGrant = (presented?: string) : OAuth2TokenGrantResponse | undefined => {
        if (!context.readStored) {
            return undefined;
        }

        const storedRefreshToken = context.readStored(CookieName.REFRESH_TOKEN);
        const storedAccessToken = context.readStored(CookieName.ACCESS_TOKEN);
        const storedExpireDate = context.readStored(CookieName.ACCESS_TOKEN_EXPIRE_DATE);

        if (
            typeof storedRefreshToken !== 'string' ||
            !storedRefreshToken ||
            storedRefreshToken === presented ||
            typeof storedAccessToken !== 'string' ||
            !storedAccessToken
        ) {
            return undefined;
        }

        // No stored expire date: the grant's expiry is unknown, which
        // applyTokenGrantResponse derives from the access token again.
        if (!storedExpireDate) {
            return {
                access_token: storedAccessToken,
                refresh_token: storedRefreshToken,
                token_type: 'Bearer',
            };
        }

        const expireTime = (
            typeof storedExpireDate === 'string' ||
            typeof storedExpireDate === 'number' ||
            storedExpireDate instanceof Date
        ) ?
            new Date(storedExpireDate).getTime() :
            NaN;

        // A lapsed access token is not adopted: its introspection answers
        // inactive, which would end the session. The stored refresh token is
        // exchanged instead.
        if (Number.isNaN(expireTime) || expireTime <= Date.now()) {
            return undefined;
        }

        return {
            access_token: storedAccessToken,
            refresh_token: storedRefreshToken,
            expires_in: Math.max(1, Math.floor((expireTime - Date.now()) / 1000)),
            token_type: 'Bearer',
        };
    };

    /**
     * Whether the grant's access token names another subject than the
     * user this instance holds. An unreadable token is no evidence of one.
     */
    const isForeignGrant = (response: OAuth2TokenGrantResponse) : boolean => {
        if (!user.value) {
            return false;
        }

        const [, payload] = response.access_token.split('.');

        if (!payload) {
            return false;
        }

        let subject : unknown;

        try {
            subject = JSON.parse(base64URLDecode(payload)).sub;
        } catch {
            return false;
        }

        return typeof subject === 'string' && subject !== user.value.id;
    };

    /**
     * Turn a refresh token into a grant and apply it, holding the
     * origin-wide refresh lock (#3925). A token another tab already rotated
     * is adopted from the stored session instead of being presented again,
     * which strict replay detection would answer by revoking the session.
     * The grant is applied before the lock is released, so the next holder
     * reads the rotated tokens.
     */
    const acquireTokenGrant = async (
        presented: string,
        exchange: (refreshToken: string) => Promise<OAuth2TokenGrantResponse>,
    ) : Promise<StoreTokenGrantAcquisition> => {
        // Captured before the wait: a logout while another holder refreshes
        // must stop this one from presenting a token it already revoked.
        const generation = tokenGeneration.value;

        return runWithRefreshLock(refreshLockName, async () => {
            if (generation !== tokenGeneration.value) {
                throw new OAuth2Error('The session was torn down before the token could be refreshed.');
            }

            // Another refresh of this instance landed while this one waited:
            // its grant is the current one.
            if (refreshToken.value !== presented) {
                const current = readCurrentGrant();

                if (!current) {
                    throw new OAuth2Error('The session was torn down before the token could be refreshed.');
                }

                return { response: current, applied: true };
            }

            let adopted = readAdoptableGrant(presented);

            if (!adopted && isStoredSessionGone()) {
                await endSessionWithoutStored();

                throw new OAuth2Error('The session was ended in another tab.');
            }

            // A tab that slept through another tab's rotation, after the
            // access token lapsed, has nothing to adopt but must still never
            // present its consumed token: the storage holds the current one.
            let response = adopted;

            if (!response) {
                const exchanged = readStoredRefreshToken() || presented;

                try {
                    response = await exchange(exchanged);
                } catch (e) {
                    // The refusal is about the exchanged token alone. Another
                    // tab that stored a newer pair meanwhile (a login takes no
                    // lock) holds a live session, which ending this one would
                    // delete from the storage.
                    if (
                        isClientErrorEndingSession(e) &&
                        generation === tokenGeneration.value &&
                        refreshToken.value === presented
                    ) {
                        adopted = readAdoptableGrant(exchanged);
                    }

                    if (!adopted) {
                        throw e;
                    }

                    response = adopted;
                }
            }

            // Zombie-commit guard (same contract as commitSession): a logout
            // that landed while the round-trip was in flight stays final, and
            // a session that replaced this one keeps its tokens. The dropped
            // grant was never written, so nothing else could revoke it. An
            // adopted grant is the stored current session and never dropped.
            if (
                !adopted &&
                (generation !== tokenGeneration.value || refreshToken.value !== presented)
            ) {
                await revokeStagedGrant(response);

                return { response, applied: false };
            }

            if (generation !== tokenGeneration.value) {
                return { response, applied: false };
            }

            // The storage holds another user's session (another tab signed out
            // and in again): follow it, but never as a bare token update,
            // which would send that user's bearer under this user's identity
            // and permissions. Its tokens belong to the other tab's live
            // session, so a failed staging revokes nothing.
            if (isForeignGrant(response)) {
                let introspection : OAuth2TokenIntrospectionResponse;
                let authorization : StagedAuthorization;

                try {
                    introspection = await fetchTokenIntrospection(response.access_token);
                    authorization = await buildAuthorization(introspection, response.access_token);
                } catch (e) {
                    // A grant exchanged here rotated the stored refresh token,
                    // and this response holds its only replacement. It is kept
                    // unvalidated, under no identity, so the next resolve
                    // validates it rather than present the consumed token.
                    // An adopted grant is still stored and needs nothing.
                    if (!adopted && generation === tokenGeneration.value) {
                        await cleanup({ revokeTokens: false });
                        applyTokenGrantResponse(response);
                    }

                    throw e;
                }

                // The held id token is the previous subject's: the stored one
                // belongs to the adopted session, and with none there is none.
                const storedIdToken = context.readStored ?
                    context.readStored(CookieName.ID_TOKEN) :
                    undefined;
                const adoptIdToken = typeof storedIdToken === 'string' &&
                    storedIdToken.length > 0 &&
                    !response.id_token;
                const grant : OAuth2TokenGrantResponse = adoptIdToken ?
                    { ...response, id_token: storedIdToken } :
                    response;

                const applied = commitSession({
                    generation,
                    token: response.access_token,
                    grant,
                    introspection,
                    authorization,
                });

                if (applied) {
                    if (!grant.id_token) {
                        setIdToken(null);
                    }

                    lastAuthOrigin.value = StoreAuthOrigin.RESTORE;
                }

                return { response, applied };
            }

            applyTokenGrantResponse(response);

            return { response, applied: true };
        });
    };

    const refreshSession = createPromiseShareWrapperFn(
        async (): Promise<void> => {
            if (!refreshToken.value) {
                throw new OAuth2Error('The access token can not be renewed.');
            }

            const generation = tokenGeneration.value;

            let acquisition : StoreTokenGrantAcquisition;

            try {
                acquisition = await acquireTokenGrant(
                    refreshToken.value,
                    (token) => client.token.createWithRefreshToken({ refresh_token: token }),
                );
            } catch (e) {
                // Only a refusal of the grant ends the session. An outage, or
                // an answer refusing nothing (a 403 from a WAF, a 404 from an
                // ingress without a route), keeps the tokens for a later
                // resolve and rejects with the failure.
                // A cleanup() that interleaved with the round-trip already
                // tore the state down — don't tear it down a second time.
                if (isClientErrorEndingSession(e) && generation === tokenGeneration.value) {
                    await cleanup();
                }

                throw e;
            }

            if (!acquisition.applied && generation !== tokenGeneration.value) {
                throw new OAuth2Error('The session was torn down before the token could be refreshed.');
            }
        },
    );

    // --------------------------------------------------------------------

    // Stage the introspection for the current token and commit. Returns
    // silently when the commit was aborted
    // by an interleaved cleanup() — the caller's post-state (unauthenticated) is
    // already what the user asked for.
    const revalidate = async () : Promise<void> => {
        const generation = tokenGeneration.value;
        const token = accessToken.value;

        if (!token) {
            return;
        }

        const introspection = await fetchTokenIntrospection(token);
        const authorization = await buildAuthorization(introspection, token);

        commitSession({
            generation,
            token,
            introspection,
            authorization,
        });
    };

    /**
     * Cookie mode's counterpart to `revalidate()`. The session context comes
     * from `GET /sessions/@me/introspect`, which answers the same projection the
     * introspection endpoint builds for a bearer — so `commitSession` needs no
     * shape of its own.
     *
     * There is nothing to renew here: the credential either still names a live
     * session or it does not. A 401 means the session is gone and clears stale
     * identity state; other failures still propagate to the caller.
     */
    const revalidateCookieSession = async () : Promise<void> => {
        const generation = tokenGeneration.value;

        let introspection : OAuth2TokenIntrospectionResponse;

        try {
            introspection = await client.account.getSession();
        } catch (e) {
            if (extractErrorContext(e).status !== 401) {
                throw e;
            }

            if (generation === tokenGeneration.value && (user.value || realm.value)) {
                await cleanup();
            }

            return;
        }

        if (generation !== tokenGeneration.value) {
            return;
        }

        if (!introspection.active) {
            // The credential is gone, or its session ended server-side. Drop
            // whatever this instance still holds so the app renders signed out
            // rather than a stale identity.
            if (user.value || realm.value) {
                await cleanup();
            }

            return;
        }

        const authorization = await buildAuthorization(introspection);

        commitSession({
            generation,
            tokenless: true,
            introspection,
            authorization,
        });
    };

    /**
     * Take over a session another tab signed in to, the counterpart of
     * `isStoredSessionGone()`. An instance holding no session reads the stored
     * one through the emitting setters, so the authentication hook carries its
     * bearer, and the resolve that follows validates it (or refreshes it,
     * when its access token lapsed). An instance holding another subject's
     * session adopts the stored grant through the refresh path, which commits
     * a foreign grant as a session of its own instead of a bare token update.
     * A readable stored rotation of this instance's own session is left to
     * the refresh that adopts it anyway.
     *
     * Returns a promise only when it refreshes, so a resolve with nothing to
     * adopt runs on in the same tick.
     */
    const adoptStoredSession = () : Promise<void> | undefined => {
        if (!context.readStored || isServerRuntime()) {
            return undefined;
        }

        const stored = readStoredRefreshToken();

        if (!stored || stored === refreshToken.value) {
            return undefined;
        }

        if (!refreshToken.value && !accessToken.value) {
            const grant = readAdoptableGrant();

            if (grant) {
                applyTokenGrantResponse(grant);
            } else {
                setRefreshToken(stored);
            }

            const storedIdToken = context.readStored(CookieName.ID_TOKEN);

            if (typeof storedIdToken === 'string' && storedIdToken) {
                setIdToken(storedIdToken);
            }

            validated.value = false;

            return undefined;
        }

        if (!refreshToken.value) {
            return undefined;
        }

        // A stored access token names the stored session's subject: adopted
        // only when that is another one. With none readable (it lapsed), the
        // refresh exchanges the stored refresh token and commits the subject
        // it names; adopting a lapsed token would answer inactive and end both
        // sessions.
        const grant = readAdoptableGrant(refreshToken.value);

        if (!grant || isForeignGrant(grant)) {
            return refreshSession();
        }

        return undefined;
    };

    // todo: rename to reload() ?
    const resolveInternal = async () : Promise<void> => {
        if (context.cookieSession) {
            // Unconditional, unlike the bearer branch below: the credential is
            // an opaque cookie this code cannot inspect, the authentication
            // hook is inert here and nothing pushes a revocation, so a
            // `validated` short-circuit would leave a session that ended
            // elsewhere (another tab's sign-out, an admin force-logout, a
            // lapsed row) rendering as signed in until a reload. One small
            // GET /sessions/@me/introspect per navigation is the price of
            // noticing that on the next one.
            await revalidateCookieSession();

            if (user.value && !lastAuthOrigin.value) {
                lastAuthOrigin.value = StoreAuthOrigin.RESTORE;
            }


            return;
        }

        // A server render never refreshes (#3925): two renders of one browser
        // session would present the same refresh token and the second trips
        // replay detection, and a rotated token written after the response is
        // committed never reaches the browser. The store stays RESTORING and
        // the browser refreshes after hydration.
        const isServer = isServerRuntime();

        const adopting = adoptStoredSession();

        if (adopting) {
            await adopting;
        }

        if (isStoredSessionGone()) {
            await endSessionWithoutStored();

            return;
        }

        if (
            !accessToken.value &&
            refreshToken.value
        ) {
            if (isServer) {
                return;
            }

            await refreshSession();
        }

        if (
            accessToken.value &&
            (!validated.value || resolutionStale.value)
        ) {
            try {
                await revalidate();
            } catch (e) {
                if (isServer && refreshToken.value) {
                    return;
                }

                // the token was not refused: it is kept for the next resolve
                if (isClientErrorDueOutage(e)) {
                    throw e;
                }

                // a still-valid refresh token may recover the session
                if (refreshToken.value) {
                    await refreshSession();
                    await revalidate();
                } else {
                    throw e;
                }
            }
        } else if (
            accessToken.value &&
            validated.value &&
            isCheckExpired()
        ) {
            // Nothing else revalidates a validated bearer session, so an
            // expired answer is only noticed by the timer, which sleep or
            // background throttling may hold back past the deadline. The
            // refetch never throws and keeps the previous verdicts on failure.
            await refreshCheck();
        }

        // A session found by resolve() with no origin set is a restore
        // (cookie hydration); never overwrite an interactive
        // origin — a later resolve() on a logged-in session is a no-op here.
        if (accessToken.value && !lastAuthOrigin.value) {
            lastAuthOrigin.value = StoreAuthOrigin.RESTORE;
        }
    };

    const resolve = createPromiseShareWrapperFn(resolveInternal);

    // Stage the introspection for a fresh grant, then replace whatever
    // session this instance holds with it in one synchronous block, and only
    // then revoke the replaced one: a login that fails leaves the previous
    // session as it was. On failure or an aborted commit the staged tokens
    // are revoked best-effort — nothing was written, so nothing else could.
    // `generation` is captured by the caller BEFORE its first round-trip, so
    // a logout anywhere in the staged window aborts the commit.
    const establishSession = async (
        response: OAuth2TokenGrantResponse,
        origin: StoreAuthOrigin.LOGIN | StoreAuthOrigin.EXCHANGE,
        generation: number,
    ) : Promise<void> => {
        let committed = false;

        let previousAccessToken : string | null = null;
        let previousRefreshToken : string | null = null;

        try {
            const introspection = await fetchTokenIntrospection(response.access_token);
            const authorization = await buildAuthorization(introspection, response.access_token);

            if (generation === tokenGeneration.value) {
                previousAccessToken = accessToken.value;
                previousRefreshToken = refreshToken.value;

                // What the commit below does not overwrite on its own. The
                // bump drops whatever the replaced session still has in
                // flight (a refresh, a revalidation).
                if (!response.id_token) {
                    setIdToken(null);
                }

                sessionId.value = null;
                realm.value = null;
                realmManagement.value = null;
                preferenceSync.reset();
                checkRetryDelay = CHECK_RETRY_DELAY;
                tokenGeneration.value += 1;

                // the held user is the replaced session's: the new subject's
                // claims win, also under the same id
                userProvisional = true;

                committed = commitSession({
                    generation: tokenGeneration.value,
                    token: response.access_token,
                    grant: response,
                    introspection,
                    authorization,
                    origin,
                });

                if (!realmManagement.value) {
                    setRealmManagement(null);
                }
            }
        } finally {
            if (!committed) {
                await revokeStagedGrant(response);
            }
        }

        if (!committed) {
            throw new OAuth2Error('The session was torn down before the login could be established.');
        }

        for (const token of [previousAccessToken, previousRefreshToken]) {
            if (!token || token === response.access_token || token === response.refresh_token) {
                continue;
            }

            try {
                await client.token.revoke({ token });
            } catch {
                // best-effort
            }
        }
    };

    const login = async (ctx: StoreLoginContext) => {
        interactionInFlight.value = StoreAuthOrigin.LOGIN;

        try {
            const generation = tokenGeneration.value;

            const response = await client.token.createWithPassword({
                username: ctx.name,
                password: ctx.password,
                ...(ctx.realmId ? { realm_id: ctx.realmId } : {}),
                ...(ctx.otp ? { otp: ctx.otp } : {}),
            });

            await establishSession(response, StoreAuthOrigin.LOGIN, generation);
        } finally {
            interactionInFlight.value = null;
        }
    };

    // Establish a session from an out-of-band grant response — the MFA-pending
    // ticket completion (issue #3242): the challenge verify returns the full
    // grant, and applying it here keeps login semantics (AUTHENTICATING
    // status, lastAuthOrigin = login) identical to a
    // password-grant login.
    const loginWithTokenGrant = async (response: OAuth2TokenGrantResponse) => {
        interactionInFlight.value = StoreAuthOrigin.LOGIN;

        try {
            await establishSession(response, StoreAuthOrigin.LOGIN, tokenGeneration.value);
        } finally {
            interactionInFlight.value = null;
        }
    };

    const exchangeAuthorizationCode = async (
        code: string,
        params: {
            code_verifier?: string,
            redirect_uri?: string,
            client_id?: string,
            realm_id?: string
        } = {},
    ) => {
        interactionInFlight.value = StoreAuthOrigin.EXCHANGE;

        try {
            const generation = tokenGeneration.value;

            const response = await client.token.createWithAuthorizationCode({
                code,
                ...params,
            });

            await establishSession(response, StoreAuthOrigin.EXCHANGE, generation);
        } finally {
            interactionInFlight.value = null;
        }
    };

    /**
     * `revoke` (default true) decides whether a cookie-mode logout ENDS the
     * server-side session or merely tears down this instance.
     *
     * It exists because the two are no longer the same act. With a bearer the
     * teardown was always local, so a caller that logged out on a failed
     * `resolve()` — the account console's router guard does — lost nothing a
     * reload could not restore. In cookie mode the same call revokes the
     * `auth_sessions` row, so a transient failure (a 5xx, an aborted request,
     * a proxy hiccup) would DESTROY a healthy session rather than re-read it.
     * A failed resolve is not an intent to sign out; pass `revoke: false`
     * there and keep the default for a real sign-out.
     *
     * `revokeTokens` (default true) is separate on purpose: dropping a token
     * pair from the browser without revoking it would leave a live refresh
     * token nothing holds. Only a caller that never owned the pair, and so
     * cannot drop it, passes false: a server render reading the browser's
     * cookies.
     */
    const logout = async (options: StoreLogoutOptions = {}) => {
        const revoke = options.revoke ?? true;


        if (revoke && context.cookieSession) {
            // The credential lives server-side, so the local teardown below
            // cannot reach it: the session has to be ended over the wire.
            // Best effort — a failed call must still leave this instance
            // signed out, and the cookie stops resolving the moment the
            // server drops the handle.
            try {
                await client.account.deleteSession();
            } catch {
                // ...
            }
        }

        await cleanup({ revokeTokens: options.revokeTokens });
    };

    return {
        cookiesRead,

        permissionEvaluator,
        permissionRevision,

        login,
        loginWithTokenGrant,
        logout,
        status,
        lastAuthOrigin,
        resolve,
        exchangeAuthorizationCode,

        applyTokenGrantResponse,
        acquireTokenGrant,
        accessToken,
        accessTokenExpireDate,
        refreshToken,

        idToken,

        realm,
        realmId,
        realmIsRoot,
        realmName,

        realmManagement,
        realmManagementId,
        realmManagementName,
        setRealmManagement,

        user,
        userId,
        setUser,
        seedUser,
        observeStoredRefreshToken,

        sessionId,
        acr,
    };
}
