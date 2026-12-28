/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PermissionEvaluationContext } from '@authup/access';
import { BuiltInPolicyType, PolicyData } from '@authup/access';
import { createFakeClient } from '@authup/core-http-kit/testing';
import type { User } from '@authup/core-kit';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, defineStore, setActivePinia } from 'pinia';
import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { Ref } from 'vue';
import { defineComponent, h, ref } from 'vue';
import { usePermissionCheck, usePermissionCheckState } from '../../../../src/composables/index.ts';
import type { PermissionCheckContext, PermissionCheckState } from '../../../../src/core/permission-check/index.ts';
import { createStore, createStoreDispatcher, provideStoreFactory } from '../../../../src/core/store/index.ts';

const storeFactory = defineStore('auth-use-permission-check', () => createStore({
    httpClient: createFakeClient({ handlers: {} }),
    dispatcher: createStoreDispatcher(),
}));

/**
 * The verdict follows a reactive realm: granted for `realm-a` only.
 */
function mountWithGetter<T>(
    use: (ctx: () => PermissionEvaluationContext) => T,
    realmId: Ref<string>,
) : { result: () => T } {
    const pinia = createPinia();

    setActivePinia(pinia);

    const store = storeFactory(pinia);

    store.setUser({ id: 'user-id' } as User);

    vi.spyOn(store.permissionEvaluator, 'preEvaluateOneOf')
        .mockImplementation(async (ctx) => {
            if (ctx.realmId !== 'realm-a') {
                throw new Error('denied');
            }
        });

    let result!: T;

    const Child = defineComponent({
        setup() {
            // a getter, typed as one: no cast to the internal checker
            result = use(() => ({ name: 'realm_owned', realmId: realmId.value }));

            return () => h('div');
        },
    });

    mount(defineComponent({
        components: { Child },
        setup() {
            provideStoreFactory(storeFactory);

            return () => h(Child);
        },
    }), { global: { plugins: [pinia] } });

    return { result: () => result };
}

describe('composables/use-permission-check', () => {
    it('should re-evaluate usePermissionCheck when the getter changes', async () => {
        const realmId = ref('realm-a');
        const { result } = mountWithGetter<Ref<boolean>>((ctx) => usePermissionCheck(ctx), realmId);

        await flushPromises();
        expect(result().value).toBe(true);

        realmId.value = 'realm-b';
        await flushPromises();
        expect(result().value).toBe(false);
    });

    it('should re-evaluate usePermissionCheckState when the getter changes', async () => {
        const realmId = ref('realm-b');
        const { result } = mountWithGetter<PermissionCheckState>((ctx) => usePermissionCheckState(ctx), realmId);

        await flushPromises();
        expect(result().allowed.value).toBe(false);
        expect(result().settled.value).toBe(true);

        realmId.value = 'realm-a';
        await flushPromises();
        expect(result().allowed.value).toBe(true);
    });

    describe('a record realm', () => {
        function mountWithRealm(ctx: PermissionCheckContext) {
            const pinia = createPinia();

            setActivePinia(pinia);

            const store = storeFactory(pinia);

            store.setUser({ id: 'user-id' } as User);

            const seen : PermissionEvaluationContext[] = [];

            vi.spyOn(store.permissionEvaluator, 'preEvaluateOneOf')
                .mockImplementation(async (input) => {
                    seen.push(input);

                    if (input.data?.get(BuiltInPolicyType.REALM_MATCH) !== 'realm-a') {
                        throw new Error('denied');
                    }
                });

            let result!: Ref<boolean>;

            const Child = defineComponent({
                setup() {
                    result = usePermissionCheck(ctx);

                    return () => h('div');
                },
            });

            mount(defineComponent({
                components: { Child },
                setup() {
                    provideStoreFactory(storeFactory);

                    return () => h(Child);
                },
            }), { global: { plugins: [pinia] } });

            return { result: () => result, seen };
        }

        it('should check against the record realm, apart from the definition owner', async () => {
            const { result, seen } = mountWithRealm({ name: 'user_update', realm: 'realm-a' });

            await flushPromises();

            expect(result().value).toBe(true);
            expect(seen[0]).not.toHaveProperty('realm');
            expect(seen[0]?.realmId).toBeUndefined();
        });

        it('should pass a realm-less record as null', async () => {
            const { result, seen } = mountWithRealm({ name: 'user_update', realm: null });

            await flushPromises();

            expect(result().value).toBe(false);
            expect(seen[0]?.data?.get(BuiltInPolicyType.REALM_MATCH)).toBeNull();
        });

        it('should deny a realm passed as undefined', async () => {
            const { result, seen } = mountWithRealm({ name: 'user_update', realm: undefined });

            await flushPromises();

            expect(result().value).toBe(false);
            expect(seen).toHaveLength(0);
        });

        it('should leave the caller\'s policy data untouched', async () => {
            const data = new PolicyData({ attributes: { name: 'x' } });
            const { result, seen } = mountWithRealm({
                name: 'user_update',
                realm: 'realm-a',
                data,
            });

            await flushPromises();

            expect(result().value).toBe(true);
            expect(data.has(BuiltInPolicyType.REALM_MATCH)).toBe(false);
            expect(seen[0]?.data?.get(BuiltInPolicyType.ATTRIBUTES)).toEqual({ name: 'x' });
        });

        it('should deny a realm given twice', async () => {
            const data = new PolicyData({ [BuiltInPolicyType.REALM_MATCH]: 'realm-a' });
            const { result, seen } = mountWithRealm({
                name: 'user_update',
                realm: 'realm-a',
                data,
            });

            await flushPromises();

            expect(result().value).toBe(false);
            expect(seen).toHaveLength(0);
        });
    });
});
