/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client, User } from '@authup/core-kit';
import { OAuth2SubKind } from '@authup/specs';
import { describe, expect, it } from 'vitest';
import { OAuth2OpenIDClaimsBuilder } from '../../../../../src/core/oauth2/openid/claims.ts';

describe('OAuth2OpenIDClaimsBuilder', () => {
    const builder = new OAuth2OpenIDClaimsBuilder();

    describe('fromIdentity', () => {
        it('should dispatch to fromClient for CLIENT type', () => {
            const client = { name: 'test-client' } as Client;
            const result = builder.fromIdentity({
                type: OAuth2SubKind.CLIENT,
                data: client,
            });

            expect(result.name).toBe('test-client');
        });

        it('should dispatch to fromUser for USER type', () => {
            const user = {
                name: 'test-user',
                email: 'test@example.com',
            } as User;
            const result = builder.fromIdentity({
                type: OAuth2SubKind.USER,
                data: user,
            });

            expect(result.name).toBe('test-user');
            expect(result.email).toBe('test@example.com');
        });
    });

    // The two reserved attributes reach the builder flattened onto the user
    // by the attribute store. An absent row is an absent own property, so the
    // claim is omitted rather than answered as null (the #3518 rule).
    describe('fromUser preferences', () => {
        it('should serve the two reserved attributes as locale and color_mode', () => {
            // the rows land on the user object exactly this way: as own
            // properties the entity type never declared
            const result = builder.fromUser(Object.assign({ name: 'test-user' } as User, {
                locale: 'fr-CA',
                colorMode: 'dark',
            }));

            expect(result.locale).toBe('fr-CA');
            expect(result.color_mode).toBe('dark');
        });

        it('should omit both when the user holds neither row', () => {
            const result = builder.fromUser({ name: 'test-user' } as User);

            expect(result).not.toHaveProperty('locale');
            expect(result).not.toHaveProperty('color_mode');
        });
    });

    describe('fromClient', () => {
        it('should map name to name, nickname, and preferred_username', () => {
            const client = { name: 'my-client' } as Client;
            const result = builder.fromClient(client);

            expect(result.name).toBe('my-client');
            expect(result.nickname).toBe('my-client');
            expect(result.preferred_username).toBe('my-client');
        });

        it('should transform string updated_at to unix timestamp in seconds per OIDC §5.1', () => {
            const dateStr = '2025-01-15T12:00:00Z';
            const client = {
                name: 'c',
                updatedAt: dateStr,
            } as Client;
            const result = builder.fromClient(client);

            expect(result.updated_at).toBe(Math.floor(new Date(dateStr).getTime() / 1000));
        });

        it('should skip missing attributes', () => {
            const client = {} as Client;
            const result = builder.fromClient(client);

            expect(result).not.toHaveProperty('name');
            expect(result).not.toHaveProperty('updated_at');
        });

        it('should not have email or family_name', () => {
            const client = { name: 'c' } as Client;
            const result = builder.fromClient(client);

            expect(result).not.toHaveProperty('email');
            expect(result).not.toHaveProperty('family_name');
            expect(result).not.toHaveProperty('given_name');
        });
    });

    describe('fromUser', () => {
        it('should map all user fields', () => {
            const user = {
                name: 'jdoe',
                firstName: 'John',
                lastName: 'Doe',
                displayName: 'John Doe',
                email: 'john@example.com',
                emailVerified: true,
                active: true,
            } as User;

            const result = builder.fromUser(user);

            expect(result.name).toBe('jdoe');
            expect(result.given_name).toBe('John');
            expect(result.family_name).toBe('Doe');
            expect(result.nickname).toBe('John Doe');
            expect(result.preferred_username).toBe('John Doe');
            expect(result.email).toBe('john@example.com');
            expect(result.email_verified).toBe(true);
        });

        // #3519: `active` is the account's enable flag. It is set true by
        // registration with verification off (the default) and by every
        // federated/provisioned create, so reading it as the email claim
        // asserted a verification that never happened.
        it('should derive email_verified from emailVerified, never from active', () => {
            const user = {
                name: 'jdoe',
                email: 'john@example.com',
                emailVerified: false,
                active: true,
            } as User;

            const result = builder.fromUser(user);

            expect(result.email_verified).toBe(false);
        });

        // #3518: OIDC models an unavailable claim as an omitted key. A nullable
        // column passed through as `null` is not a claim value, and it landed in
        // every id_token as one.
        it('should omit a claim whose column is null rather than emitting null', () => {
            const user = {
                name: 'jdoe',
                firstName: null,
                lastName: null,
                displayName: null,
                email: 'john@example.com',
                emailVerified: false,
            } as unknown as User;

            const result = builder.fromUser(user);

            expect(result).not.toHaveProperty('given_name');
            expect(result).not.toHaveProperty('family_name');
            expect(result).not.toHaveProperty('nickname');
            expect(result).not.toHaveProperty('preferred_username');
            expect(result.name).toBe('jdoe');
            expect(result.email_verified).toBe(false);
        });

        it('should transform string updated_at to unix timestamp in seconds per OIDC §5.1', () => {
            const dateStr = '2025-03-01T10:30:00Z';
            const user = {
                name: 'u',
                updatedAt: dateStr,
            } as User;
            const result = builder.fromUser(user);

            expect(result.updated_at).toBe(Math.floor(new Date(dateStr).getTime() / 1000));
        });

        it('should pass through non-string updated_at', () => {
            const user = {
                name: 'u',
                updatedAt: 1234567890,
            } as unknown as User;
            const result = builder.fromUser(user);

            expect(result.updated_at).toBe(1234567890);
        });

        it('should skip missing attributes', () => {
            const user = { name: 'u' } as User;
            const result = builder.fromUser(user);

            expect(result.name).toBe('u');
            expect(result).not.toHaveProperty('email');
            expect(result).not.toHaveProperty('family_name');
            expect(result).not.toHaveProperty('given_name');
        });
    });
});
