/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { PUBLIC_RUNTIME_OPTIONS_SCHEMAS, SERVER_RUNTIME_OPTIONS_SCHEMAS } from '../../src/schema';

describe('runtime option schemas', () => {
    it.each([
        '',
        'flame_',
        'app-1.v2_',
    ])('accepts the cookie prefix %j', (value) => {
        expect(PUBLIC_RUNTIME_OPTIONS_SCHEMAS.cookiePrefix.safeParse(value).success).toBe(true);
    });

    it.each([
        'flame:',
        'a b',
        'a;b',
        'ä_',
    ])('refuses the cookie prefix %j', (value) => {
        expect(PUBLIC_RUNTIME_OPTIONS_SCHEMAS.cookiePrefix.safeParse(value).success).toBe(false);
    });

    it.each([
        '',
        'https://auth.example.com',
        'http://authup:3000/api',
    ])('accepts the api url %j', (value) => {
        expect(PUBLIC_RUNTIME_OPTIONS_SCHEMAS.apiURL.safeParse(value).success).toBe(true);
        expect(SERVER_RUNTIME_OPTIONS_SCHEMAS.serverApiURL.safeParse(value).success).toBe(true);
    });

    it.each([
        'authup:3000',
        '/api',
        'ftp://auth.example.com',
        'mailto:admin@example.com',
    ])('refuses the api url %j', (value) => {
        expect(PUBLIC_RUNTIME_OPTIONS_SCHEMAS.apiURL.safeParse(value).success).toBe(false);
        expect(SERVER_RUNTIME_OPTIONS_SCHEMAS.serverApiURL.safeParse(value).success).toBe(false);
    });

    it.each([
        { a: 1 },
        ['https://auth.example.com'],
    ])('refuses the object or array %j', (value) => {
        for (const schema of Object.values(PUBLIC_RUNTIME_OPTIONS_SCHEMAS)) {
            expect(schema.safeParse(value).success).toBe(false);
        }
    });

    it('accepts a number for the timeout alone', () => {
        const { timeout, ...schemas } = PUBLIC_RUNTIME_OPTIONS_SCHEMAS;

        expect(timeout.safeParse(123).success).toBe(true);
        expect(timeout.safeParse(-1).success).toBe(false);

        for (const schema of Object.values(schemas)) {
            expect(schema.safeParse(123).success).toBe(false);
        }
    });
});
