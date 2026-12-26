/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AuthorizationCheckPermissions, AuthorizationCheckTargetRealms } from '@authup/access';
import { BuiltInPolicyType, PolicyData, evaluateRecord } from '@authup/access';
import type { AuthorizationCheckPayload } from '@authup/core-http-kit';
import { createFakeClient } from '@authup/core-http-kit/testing';
import { createPinia, defineStore } from 'pinia';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { createStore, createStoreDispatcher } from '../../../../src/core/store/index.ts';
import {
    AUTHORIZATION_REALM,
    AUTHORIZATION_SUBJECT,
    buildAuthorizationCheck,
    buildAuthorizationGrants,
} from '../../../utils/authorization.ts';

const INTROSPECTION = {
    active: true,
    exp: 9999999999,
    sub: AUTHORIZATION_SUBJECT,
    sub_kind: 'user',
    name: 'admin',
    realm_id: AUTHORIZATION_REALM,
    realm_name: 'master',
    scope: 'global openid',
    permissions: buildAuthorizationGrants(),
};

type CheckAnswer = {
    permissions: AuthorizationCheckPermissions | null,
    maxAge?: number,
};

type CheckCall = {
    targetRealms: AuthorizationCheckTargetRealms | undefined,
    authorization: string | undefined,
};

/**
 * `user_read` reaches every realm (an `any` grant), `user_update` the own
 * realm only. The session's own answer is the default fixture.
 */
function answerFor(targetRealms: AuthorizationCheckTargetRealms | undefined) : CheckAnswer {
    if (Array.isArray(targetRealms)) {
        return { permissions: [{ name: 'user_read', targetRealms: [...targetRealms] }] };
    }

    return {
        permissions: [
            ...buildAuthorizationCheck(),
            { name: 'user_update', targetRealms: [AUTHORIZATION_REALM] },
        ],
    };
}

function buildStore(
    answer: (targetRealms: AuthorizationCheckTargetRealms | undefined) => CheckAnswer | Promise<CheckAnswer> = answerFor,
    cookieSession = false,
    realmName = INTROSPECTION.realm_name,
) {
    const httpClient = createFakeClient({
        handlers: {
            'POST /token': () => ({
                access_token: 'xyz',
                token_type: 'Bearer',
                expires_in: 3600,
                refresh_token: 'abc',
            }),
            'POST /token/introspect': () => ({ ...INTROSPECTION, realm_name: realmName }),
            'GET /sessions/@me/introspect': () => ({ ...INTROSPECTION }),
            'POST /token/revoke': () => ({}),
        },
    });

    const calls : CheckCall[] = [];

    // The fake client answers no headers, so the max-age is stubbed on the
    // one method that reads it.
    httpClient.authorization.checkWithMaxAge = async (payload?: AuthorizationCheckPayload, options?) => {
        calls.push({
            targetRealms: payload?.targetRealms,
            authorization: options?.authorizationHeader && typeof options.authorizationHeader === 'object' ?
                `${options.authorizationHeader.type} ${'token' in options.authorizationHeader ? options.authorizationHeader.token : ''}` :
                undefined,
        });

        const { permissions, maxAge } = await answer(payload?.targetRealms);

        if (!permissions) {
            throw Object.assign(new Error('Not Found'), { response: { status: 404, data: {} } });
        }

        return { data: permissions, ...(typeof maxAge === 'number' ? { maxAge } : {}) };
    };

    // Through pinia, as an app holds it: the store object is reactive there,
    // so what the evaluator reads off itself arrives as proxies.
    const storeFactory = defineStore('auth-record-realm', () => createStore({
        httpClient,
        dispatcher: createStoreDispatcher(),
        cookieSession,
    }));
    const store = storeFactory(createPinia());

    const foreignCalls = () => calls.filter((call) => Array.isArray(call.targetRealms));

    return {
        store,
        calls,
        foreignCalls,
    };
}

function realm(value: string | null | (string | null)[]) {
    return new PolicyData({ [BuiltInPolicyType.REALM_MATCH]: value });
}

describe('core/store (record realm)', () => {
    it('asks the server about a realm the session verdicts do not cover', async () => {
        const { store, foreignCalls } = buildStore();

        await store.login({ name: 'admin', password: 'start123' });

        await expect(store.permissionEvaluator.preEvaluateOneOf({
            name: 'user_read',
            data: realm('realm-2'),
        })).resolves.toBeUndefined();
        await expect(store.permissionEvaluator.preEvaluateOneOf({
            name: 'user_update',
            data: realm('realm-2'),
        })).rejects.toThrow();

        expect(foreignCalls()).toEqual([{ targetRealms: ['realm-2'], authorization: 'Bearer xyz' }]);
    });

    it('asks about a foreign realm whose id the own realm is named after', async () => {
        const foreign = '0195a000-0000-7000-8000-00000000000b';
        const { store, foreignCalls } = buildStore(answerFor, false, foreign);

        await store.login({ name: 'admin', password: 'start123' });

        await expect(store.permissionEvaluator.preEvaluateOneOf({
            name: 'user_read',
            data: realm(foreign),
        })).resolves.toBeUndefined();

        expect(foreignCalls()).toHaveLength(1);
    });

    it('answers the own realm and null without a request', async () => {
        const { store, foreignCalls } = buildStore();

        await store.login({ name: 'admin', password: 'start123' });

        await expect(store.permissionEvaluator.preEvaluateOneOf({
            name: 'user_update',
            data: realm(AUTHORIZATION_REALM),
        })).resolves.toBeUndefined();
        await expect(store.permissionEvaluator.preEvaluateOneOf({
            name: 'user_update',
            data: realm('master'),
        })).resolves.toBeUndefined();
        await expect(store.permissionEvaluator.preEvaluateOneOf({
            name: 'user_update',
            data: realm(null),
        })).rejects.toThrow();

        expect(foreignCalls()).toHaveLength(0);
    });

    it('serves every name of one realm from one request, and asks once per realm', async () => {
        const { store, foreignCalls } = buildStore();

        await store.login({ name: 'admin', password: 'start123' });

        await Promise.allSettled([
            store.permissionEvaluator.preEvaluateOneOf({ name: 'user_read', data: realm('realm-2') }),
            store.permissionEvaluator.preEvaluateOneOf({ name: 'user_update', data: realm('realm-2') }),
        ]);
        await store.permissionEvaluator.preEvaluateOneOf({ name: 'user_read', data: realm('realm-2') });
        await store.permissionEvaluator.preEvaluateOneOf({ name: 'user_read', data: realm('realm-3') });

        expect(foreignCalls().map((call) => call.targetRealms)).toEqual([['realm-2'], ['realm-3']]);
    });

    it('needs every realm of a record spanning several', async () => {
        const { store } = buildStore();

        await store.login({ name: 'admin', password: 'start123' });

        await expect(store.permissionEvaluator.preEvaluate({
            name: 'user_read',
            data: realm([AUTHORIZATION_REALM, 'realm-2']),
        })).resolves.toBeUndefined();
        await expect(store.permissionEvaluator.preEvaluate({
            name: 'user_update',
            data: realm([AUTHORIZATION_REALM, 'realm-2']),
        })).rejects.toThrow();
    });

    it('decides evaluateRecord on the store evaluator as the server would', async () => {
        const { store } = buildStore();

        await store.login({ name: 'admin', password: 'start123' });

        await expect(evaluateRecord(store.permissionEvaluator, {
            name: 'user_read',
            realm: 'realm-2',
        })).resolves.toBeUndefined();
        await expect(evaluateRecord(store.permissionEvaluator, {
            name: 'user_update',
            realm: 'realm-2',
        })).rejects.toThrow();
    });

    it('denies a realm the server answers nothing for', async () => {
        const { store } = buildStore((targetRealms) => (Array.isArray(targetRealms) ?
            { permissions: null } :
            answerFor(targetRealms)));

        await store.login({ name: 'admin', password: 'start123' });

        await expect(store.permissionEvaluator.preEvaluateOneOf({
            name: 'user_read',
            data: realm('realm-2'),
        })).rejects.toThrow();
    });

    it('asks anew after a failed request', async () => {
        let down = true;

        const { store, foreignCalls } = buildStore((targetRealms) => {
            if (down && Array.isArray(targetRealms)) {
                throw Object.assign(new Error('Service Unavailable'), { response: { status: 503, data: {} } });
            }

            return answerFor(targetRealms);
        });

        await store.login({ name: 'admin', password: 'start123' });

        await expect(store.permissionEvaluator.preEvaluateOneOf({
            name: 'user_read',
            data: realm('realm-2'),
        })).rejects.toThrow();

        down = false;

        await expect(store.permissionEvaluator.preEvaluateOneOf({
            name: 'user_read',
            data: realm('realm-2'),
        })).resolves.toBeUndefined();
        expect(foreignCalls()).toHaveLength(2);
    });

    it('asks nothing for the name-only view of a server without the route', async () => {
        const { store, foreignCalls } = buildStore(() => ({ permissions: null }));

        await store.login({ name: 'admin', password: 'start123' });

        // decided from the introspected grants, as before
        await store.permissionEvaluator.preEvaluateOneOf({
            name: 'user_read',
            data: realm('realm-2'),
        }).catch(() => undefined);
        expect(foreignCalls()).toHaveLength(0);
    });

    it('forgets the answers with the session', async () => {
        const { store, foreignCalls } = buildStore();

        await store.login({ name: 'admin', password: 'start123' });
        await store.permissionEvaluator.preEvaluateOneOf({ name: 'user_read', data: realm('realm-2') });

        await store.logout();

        await expect(store.permissionEvaluator.preEvaluateOneOf({
            name: 'user_read',
            data: realm('realm-2'),
        })).rejects.toThrow();
        expect(foreignCalls()).toHaveLength(1);

        await store.login({ name: 'admin', password: 'start123' });
        await store.permissionEvaluator.preEvaluateOneOf({ name: 'user_read', data: realm('realm-2') });

        expect(foreignCalls()).toHaveLength(2);
    });

    it('denies an answer that lands after the session ended', async () => {
        const { promise: gate, resolve: release } = Promise.withResolvers<void>();

        const { store, foreignCalls } = buildStore(async (targetRealms) => {
            if (Array.isArray(targetRealms)) {
                await gate;
            }

            return answerFor(targetRealms);
        });

        await store.login({ name: 'admin', password: 'start123' });

        const inflight = store.permissionEvaluator.preEvaluateOneOf({ name: 'user_read', data: realm('realm-2') });

        await new Promise((resolve) => {
            setTimeout(resolve, 0);
        });
        expect(foreignCalls()).toHaveLength(1);

        // the logout lands while the realm answer is in flight
        await store.logout();
        release();

        await expect(inflight).rejects.toThrow();
    });

    it('keeps an answer that lands across a revalidation of the same session', async () => {
        const { promise: gate, resolve: release } = Promise.withResolvers<void>();

        const { store } = buildStore(async (targetRealms) => {
            if (Array.isArray(targetRealms)) {
                await gate;
            }

            return answerFor(targetRealms);
        }, true);

        await store.resolve();

        const inflight = store.permissionEvaluator.preEvaluateOneOf({ name: 'user_read', data: realm('realm-2') });

        await new Promise((resolve) => {
            setTimeout(resolve, 0);
        });

        // a cookie session revalidates on every resolve, committing again
        await store.resolve();
        release();

        await expect(inflight).resolves.toBeUndefined();
    });

    describe('with a max-age', () => {
        beforeEach(() => {
            vi.useFakeTimers();
            vi.setSystemTime(new Date('2026-12-21T10:00:00Z'));
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it('asks again once the answer for a realm expired', async () => {
            const { store, foreignCalls } = buildStore((targetRealms) => ({
                ...answerFor(targetRealms),
                ...(Array.isArray(targetRealms) ? { maxAge: 60 } : {}),
            }));

            await store.login({ name: 'admin', password: 'start123' });

            await store.permissionEvaluator.preEvaluateOneOf({ name: 'user_read', data: realm('realm-2') });
            vi.setSystemTime(new Date('2026-12-21T10:00:59Z'));
            await store.permissionEvaluator.preEvaluateOneOf({ name: 'user_read', data: realm('realm-2') });

            expect(foreignCalls()).toHaveLength(1);

            vi.setSystemTime(new Date('2026-12-21T10:01:00Z'));
            await store.permissionEvaluator.preEvaluateOneOf({ name: 'user_read', data: realm('realm-2') });

            expect(foreignCalls()).toHaveLength(2);
        });

        it('asks again at the deadline and tells mounted checks when the answer changed', async () => {
            let granted = true;

            const { store, foreignCalls } = buildStore((targetRealms) => {
                if (!Array.isArray(targetRealms)) {
                    return answerFor(targetRealms);
                }

                return {
                    permissions: granted ? [{ name: 'user_read', targetRealms: [...targetRealms] }] : [],
                    maxAge: 60,
                };
            });

            await store.login({ name: 'admin', password: 'start123' });
            await store.permissionEvaluator.preEvaluateOneOf({ name: 'user_read', data: realm('realm-2') });

            const revision = store.permissionRevision;

            // an unchanged answer moves nothing
            await vi.advanceTimersByTimeAsync(60_000);

            expect(foreignCalls()).toHaveLength(2);
            expect(store.permissionRevision).toEqual(revision);

            granted = false;
            await vi.advanceTimersByTimeAsync(60_000);

            expect(foreignCalls()).toHaveLength(3);
            expect(store.permissionRevision).toEqual(revision + 1);
            await expect(store.permissionEvaluator.preEvaluateOneOf({
                name: 'user_read',
                data: realm('realm-2'),
            })).rejects.toThrow();
        });

        it('tells mounted checks when a direct check refreshed an expired answer', async () => {
            let granted = true;

            const { store } = buildStore((targetRealms) => {
                if (!Array.isArray(targetRealms)) {
                    return answerFor(targetRealms);
                }

                return {
                    permissions: granted ? [{ name: 'user_read', targetRealms: [...targetRealms] }] : [],
                    maxAge: 60,
                };
            });

            await store.login({ name: 'admin', password: 'start123' });
            await store.permissionEvaluator.preEvaluateOneOf({ name: 'user_read', data: realm('realm-2') });

            const revision = store.permissionRevision;

            granted = false;
            // the clock passes the deadline before the timer runs
            vi.setSystemTime(new Date('2026-12-21T10:01:00Z'));

            await expect(store.permissionEvaluator.preEvaluateOneOf({
                name: 'user_read',
                data: realm('realm-2'),
            })).rejects.toThrow();
            expect(store.permissionRevision).toEqual(revision + 1);
        });

        it('retries a failed deadline request until it recovers', async () => {
            let down = false;
            let granted = true;

            const { store, foreignCalls } = buildStore((targetRealms) => {
                if (!Array.isArray(targetRealms)) {
                    return answerFor(targetRealms);
                }

                if (down) {
                    throw Object.assign(new Error('Service Unavailable'), { response: { status: 503, data: {} } });
                }

                return {
                    permissions: granted ? [{ name: 'user_read', targetRealms: [...targetRealms] }] : [],
                    maxAge: 60,
                };
            });

            await store.login({ name: 'admin', password: 'start123' });
            await store.permissionEvaluator.preEvaluateOneOf({ name: 'user_read', data: realm('realm-2') });

            const revision = store.permissionRevision;

            down = true;
            granted = false;
            await vi.advanceTimersByTimeAsync(60_000);

            expect(foreignCalls()).toHaveLength(2);

            down = false;
            await vi.advanceTimersByTimeAsync(30_000);

            expect(foreignCalls()).toHaveLength(3);
            expect(store.permissionRevision).toBeGreaterThan(revision);
            await expect(store.permissionEvaluator.preEvaluateOneOf({
                name: 'user_read',
                data: realm('realm-2'),
            })).rejects.toThrow();
        });

        it('waits out a max-age longer than a timer can hold', async () => {
            const days = 30;

            const { store, foreignCalls } = buildStore((targetRealms) => ({
                ...answerFor(targetRealms),
                ...(Array.isArray(targetRealms) ? { maxAge: days * 24 * 60 * 60 } : {}),
            }));

            await store.login({ name: 'admin', password: 'start123' });
            await store.permissionEvaluator.preEvaluateOneOf({ name: 'user_read', data: realm('realm-2') });

            await vi.advanceTimersByTimeAsync(2 ** 31);

            expect(foreignCalls()).toHaveLength(1);

            await vi.advanceTimersByTimeAsync((days * 24 * 60 * 60 * 1000) - (2 ** 31));

            expect(foreignCalls()).toHaveLength(2);
        });

        it('stops asking once the session ended', async () => {
            const { store, foreignCalls } = buildStore((targetRealms) => ({
                ...answerFor(targetRealms),
                ...(Array.isArray(targetRealms) ? { maxAge: 60 } : {}),
            }));

            await store.login({ name: 'admin', password: 'start123' });
            await store.permissionEvaluator.preEvaluateOneOf({ name: 'user_read', data: realm('realm-2') });
            await store.logout();

            await vi.advanceTimersByTimeAsync(120_000);

            expect(foreignCalls()).toHaveLength(1);
        });
    });
});
