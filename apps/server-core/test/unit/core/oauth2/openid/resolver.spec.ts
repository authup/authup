/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Identity, Role, User } from '@authup/core-kit';
import { ScopeName } from '@authup/core-kit';
import { OAuth2SubKind } from '@authup/specs';
import { describe, expect, it } from 'vitest';
import { OAuth2OpenIDClaimsResolver } from '../../../../../src/core/oauth2/openid/resolver.ts';

const identity = {
    type: OAuth2SubKind.USER,
    data: {
        id: 'user-id',
        name: 'jdoe',
        firstName: 'John',
        lastName: 'Doe',
        displayName: 'John Doe',
        email: 'john@example.com',
        emailVerified: true,
        updatedAt: '2025-01-01T00:00:00.000Z',
        realmId: 'realm-a',
    } as User,
} as Identity;

const role = (name: string, clientId: string | null = null, realmId: string | null = null) => ({
    name,
    clientId,
    realmId,
} as Role);

const resolver = new OAuth2OpenIDClaimsResolver({
    identityRoleProvider: {
        getRolesFor: async () => [
            role('viewer'),
            role('editor', 'client-a'),
            role('viewer', 'client-a'),
            role('foreign', 'client-b'),
            role('realm-member', null, 'realm-a'),
            role('other-realm', null, 'realm-b'),
        ],
    },
});

const PROFILE = ['family_name', 'given_name', 'name', 'nickname', 'preferred_username', 'updated_at'];

describe('OAuth2OpenIDClaimsResolver', () => {
    it.each([
        [undefined, []],
        [ScopeName.OPEN_ID, []],
        ['openid email', ['email', 'email_verified']],
        ['openid profile', PROFILE],
        ['openid roles', ['roles']],
        ['openid address', []],
        ['global openid', ['email', 'email_verified', ...PROFILE]],
    ])('should answer the claims of the scope %s', async (scope, claims) => {
        const output = await resolver.resolve(identity, { scope });

        expect(Object.keys(output).sort()).toEqual(claims);
    });

    it('should name the global and realm roles and those of the own client', async () => {
        const output = await resolver.resolve(identity, { scope: ScopeName.ROLES, clientId: 'client-a' });

        expect(output.roles).toEqual(['editor', 'realm-member', 'viewer']);
    });

    it('should leave out every client-owned role of a token without a client', async () => {
        const output = await resolver.resolve(identity, { scope: ScopeName.ROLES });

        expect(output.roles).toEqual(['realm-member', 'viewer']);
    });
});
