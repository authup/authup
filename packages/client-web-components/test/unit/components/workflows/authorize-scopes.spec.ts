/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client, Scope } from '@authup/core-kit';
import { ScopeName } from '@authup/core-kit';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AuthorizeScopes from '../../../../src/components/workflows/authorize/AuthorizeScopes.vue';
import { mountKitComponent } from '../../../utils/index.ts';

const now = new Date(0).toISOString();

function buildScope(input: Partial<Scope>) : Scope {
    return {
        id: 'scope-1',
        builtIn: true,
        name: ScopeName.OPEN_ID,
        displayName: null,
        description: null,
        realmId: null,
        realm: null,
        createdAt: now,
        updatedAt: now,
        ...input,
    };
}

const client = { id: 'client-1', name: 'web' } as Client;

describe('AuthorizeScopes', () => {
    it('lists a granted scope that has no row among the available ones', async () => {
        const { wrapper } = mountKitComponent(AuthorizeScopes, {
            client,
            scopesAvailable: [buildScope({})],
            scopesRequested: [ScopeName.OPEN_ID, 'reports'],
        });

        await flushPromises();

        const labels = wrapper.findAll('strong').map((element) => element.text());

        expect(labels).toContain('OpenID sign-in');
        expect(labels).toContain('reports');
    });

    it('lists a granted scope when no row is available at all', async () => {
        const { wrapper } = mountKitComponent(AuthorizeScopes, {
            client,
            scopesAvailable: [],
            scopesRequested: 'reports',
        });

        await flushPromises();

        expect(wrapper.findAll('strong').map((element) => element.text())).toContain('reports');
    });

    it('lists every granted scope once', async () => {
        const { wrapper } = mountKitComponent(AuthorizeScopes, {
            client,
            scopesAvailable: [
                buildScope({}),
                buildScope({ id: 'scope-2', name: ScopeName.GLOBAL }),
            ],
            scopesRequested: `${ScopeName.OPEN_ID} ${ScopeName.GLOBAL}`,
        });

        await flushPromises();

        // the client name of the intro and one label per scope
        expect(wrapper.findAll('strong')).toHaveLength(3);
    });

    it('renders nothing without a scope', async () => {
        const { wrapper } = mountKitComponent(AuthorizeScopes, {
            client,
            scopesAvailable: [],
            scopesRequested: [],
        });

        await flushPromises();

        expect(wrapper.findAll('strong')).toHaveLength(0);
    });
});
