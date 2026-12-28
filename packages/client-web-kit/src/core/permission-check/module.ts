/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IdentityPolicyData } from '@authup/access';
import { BuiltInPolicyType, PolicyData } from '@authup/access';
import { hasOwnProperty } from '@authup/kit';
import {
    onMounted,
    onUnmounted,
    ref,
    watch,
} from 'vue';
import { useHydratedValue } from '../hydration/index.ts';
import type { Store } from '../store/index.ts';
import { injectStore, storeToRefs } from '../store/index.ts';
import type {
    PermissionCheckContext,
    PermissionCheckState,
    PermissionCheckerReactiveFn,
    PermissionCheckerReactiveFnContext,
    PermissionCheckerReactiveFnCreateContext,
    PermissionCheckerReactiveStateFn,
} from './types.ts';

/**
 * Whether the caller names a record realm it does not have: the record is
 * not loaded yet, or a policy withholds its `realmId`.
 */
function isRealmUnknown(ctx: PermissionCheckContext) : boolean {
    return hasOwnProperty(ctx, 'realm') && typeof ctx.realm === 'undefined';
}

/**
 * Identity of a permission question, or undefined when it cannot be keyed.
 *
 * The actor is part of the key. A verdict is only ever a seed for the first
 * render, and keying it to the identity that produced it keeps an account
 * switch from adopting the previous actor's answer. A `PolicyData` bag is
 * per-call resource state rather than a stable identity, so those checks opt
 * out and keep evaluating from their fail-closed default.
 */
function buildPermissionHydrationKey(
    ctx: PermissionCheckContext,
    identity: { userId?: string | null, realmId?: string | null },
) : string | undefined {
    if (ctx.data || isRealmUnknown(ctx)) {
        return undefined;
    }

    const name = Array.isArray(ctx.name) ?
        [...ctx.name].sort().join(',') :
        ctx.name;

    return JSON.stringify([
        'authup:permission',
        identity.userId || '',
        identity.realmId || '',
        name,
        ctx.realmId || '',
        ctx.clientId || '',
        ...(typeof ctx.realm === 'undefined' ? [] : [ctx.realm]),
    ]);
}

export function createPermissionCheckerReactiveFn(
    ctx: PermissionCheckerReactiveFnCreateContext = {},
) : PermissionCheckerReactiveFn {
    const checkFn = createPermissionCheckerReactiveStateFn(ctx);

    return (input: PermissionCheckerReactiveFnContext) => checkFn(input).allowed;
}

/**
 * The checker with its settle state beside the verdict. A fail-closed
 * `false` reads the same before and after the evaluation, so a caller that
 * must tell "denied" from "not decided yet" reads `settled` (#3632).
 */
export function createPermissionCheckerReactiveStateFn(
    ctx: PermissionCheckerReactiveFnCreateContext = {},
) : PermissionCheckerReactiveStateFn {
    let store : Store;

    if (ctx.store) {
        store = ctx.store;
    } else {
        store = injectStore(ctx.pinia, ctx.app);
    }

    const storeRefs = storeToRefs(store);

    // The returned fn registers lifecycle hooks — call it ONCE during setup.
    // Pass a GETTER to make the evaluation context reactive: the checker
    // re-evaluates whenever the getter's dependencies (e.g. component props)
    // change, in addition to the login-state changes it always tracks.
    return (ctx: PermissionCheckerReactiveFnContext) : PermissionCheckState => {
        const resolveContext : () => PermissionCheckContext = typeof ctx === 'function' ?
            ctx :
            () => ctx;

        const data = ref(false);
        const settled = ref(false);

        // guards a recompute triggered while an earlier evaluation is still
        // in flight — only the latest evaluation may write the outcome (the
        // stale one ran against a superseded context or login state).
        let sequence = 0;

        const compute = async () => {
            let identity: IdentityPolicyData | undefined;

            if (storeRefs.userId.value) {
                identity = {
                    type: 'user',
                    id: storeRefs.userId.value,
                };

                if (storeRefs.realmId.value) {
                    identity.realmId = storeRefs.realmId.value;
                }

                if (storeRefs.realmName.value) {
                    identity.realmName = storeRefs.realmName.value;
                }
            }

            const context = resolveContext();

            if (isRealmUnknown(context)) {
                return false;
            }

            const { realm, ...evaluationContext } : PermissionCheckContext = context;

            let input = evaluationContext.data || new PolicyData();

            if (typeof realm !== 'undefined') {
                // the caller's bag is never written the record realm into
                if (evaluationContext.data) {
                    if (evaluationContext.data.has(BuiltInPolicyType.REALM_MATCH)) {
                        return false;
                    }

                    input = evaluationContext.data.clone();
                }

                input.set(BuiltInPolicyType.REALM_MATCH, realm);
            }

            input.set(BuiltInPolicyType.IDENTITY, identity);

            try {
                return await store.permissionEvaluator
                    .preEvaluateOneOf({
                        ...evaluationContext,
                        data: input,
                    })
                    .then(() => true)
                    .catch(() => false);
            } catch {
                return false;
            }
        };

        const recompute = () => {
            sequence++;

            const current = sequence;

            // fail closed while the replacement evaluation is pending — a
            // previously allowed outcome must not keep authorizing across a
            // context/login change.
            data.value = false;
            settled.value = false;

            return Promise.resolve()
                .then(() => compute())
                .then((outcome) => {
                    if (current === sequence) {
                        data.value = outcome;
                        settled.value = true;
                    }

                    return outcome;
                });
        };

        const pending = recompute();

        // The evaluation is async, so a server-rendered subtree shows the
        // verdict while the hydrating client is still at its fail-closed
        // default: a mismatch on everything gated by a permission. Seed the
        // first client render with what the render decided; `recompute` above
        // is already in flight and stays authoritative.
        const hydrationKey = buildPermissionHydrationKey(resolveContext(), {
            userId: storeRefs.userId.value,
            realmId: storeRefs.realmId.value,
        });

        if (hydrationKey) {
            useHydratedValue<boolean>({
                key: hydrationKey,
                resolve: () => pending,
                apply: (value) => {
                    data.value = value;
                    settled.value = true;
                },
            });
        }

        let removeListener: undefined | CallableFunction;

        onMounted(() => {
            // `status`, not the token-derived `loggedIn`: a cookie session
            // (plan 088) never holds an access token, so that flag never flips
            // and the verdict would latch at its fail-closed default. Both
            // flip in the same synchronous commit as the permissions, so bearer
            // mode re-evaluates at the same instant it did before.
            // `permissionRevision` moves when the verdicts of the same session
            // changed, where `status` does not flip.
            removeListener = watch(
                [storeRefs.status, storeRefs.permissionRevision, resolveContext],
                () => recompute(),
            );
        });

        onUnmounted(() => {
            if (typeof removeListener !== 'undefined') {
                removeListener();
            }
        });

        return {
            allowed: data,
            settled,
        };
    };
}
