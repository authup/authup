/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ScopeName } from '@authup/core-kit';
import { ErrorCode } from '@authup/errors';
import { describe, expect, it } from 'vitest';
import { resolveGrantedScope } from '../../../../../src/core/oauth2/scope/helpers.ts';

describe('resolveGrantedScope', () => {
    const scopeNames = [ScopeName.OPEN_ID, ScopeName.EMAIL];

    it('should grant every bound scope when none is requested', () => {
        expect(resolveGrantedScope(scopeNames)).toBe('openid email');
        expect(resolveGrantedScope(scopeNames, null)).toBe('openid email');
        expect(resolveGrantedScope(scopeNames, '')).toBe('openid email');
    });

    it('should keep a requested subset verbatim', () => {
        expect(resolveGrantedScope(scopeNames, 'openid')).toBe('openid');
        expect(resolveGrantedScope(scopeNames, 'email openid')).toBe('email openid');
    });

    it('should leave out a scope the client does not have', () => {
        expect(resolveGrantedScope(scopeNames, 'openid profile email phone')).toBe('openid email');
    });

    it.each([
        [[ScopeName.OPEN_ID, ScopeName.EMAIL], 'profile phone'],
        [[ScopeName.EMAIL], 'openid email'],
    ])('should refuse when nothing remains or openid is not granted (%s, %s)', (bound, requested) => {
        expect(() => resolveGrantedScope(bound, requested))
            .toThrow(expect.objectContaining({ code: ErrorCode.OAUTH_SCOPE_INSUFFICIENT }));
    });

    it('should let a request carrying global bypass the bound set', () => {
        expect(resolveGrantedScope(scopeNames, 'global profile')).toBe('global profile');
    });
});
