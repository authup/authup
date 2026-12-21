/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { CookieName } from '@authup/core-http-kit';
import { describe, expect, it } from 'vitest';
import { resolveStorageSSR } from '../../src/runtime/helpers/storage';
import type { StorageSSRContext } from '../../src/runtime/types';

function build(context: Partial<StorageSSRContext> = {}, cookies: Record<string, string> = {}) : StorageSSRContext {
    return {
        server: false,
        serverRendered: false,
        hydrating: false,
        readCookie: (name) => cookies[name],
        ...context,
    };
}

describe('runtime/helpers/storage', () => {
    it('should take the configured value over what the response shows', () => {
        expect(resolveStorageSSR(build({
            configured: false, 
            server: true, 
            serverRendered: true, 
        }))).toBe(false);
        expect(resolveStorageSSR(build({ configured: true }))).toBe(true);
    });

    it('should read a server render and a hydrated page as server-rendered', () => {
        expect(resolveStorageSSR(build({ server: true }))).toBe(true);
        expect(resolveStorageSSR(build({ serverRendered: true }))).toBe(true);
        expect(resolveStorageSSR(build({ hydrating: true }))).toBe(true);
    });

    it('should read a client-only page without a token cookie as not server-rendered', () => {
        expect(resolveStorageSSR(build())).toBe(false);
    });

    it('should keep the cookies for the client-only page of a deferred render', () => {
        expect(resolveStorageSSR(build({}, { [CookieName.REFRESH_TOKEN]: 'rt-1' }))).toBe(true);
        expect(resolveStorageSSR(build({}, { [CookieName.ACCESS_TOKEN]: 'at-1' }))).toBe(true);
    });
});
