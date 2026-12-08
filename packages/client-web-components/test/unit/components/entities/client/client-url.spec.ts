/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { readClientRedirectEntries } from '../../../../../src/components/entities/client/client-url.ts';

describe('readClientRedirectEntries', () => {
    it('should read no entry from an empty column', () => {
        expect(readClientRedirectEntries(null)).toEqual([]);
        expect(readClientRedirectEntries(undefined)).toEqual([]);
        expect(readClientRedirectEntries('')).toEqual([]);
    });

    it('should drop empty segments and trim nothing', () => {
        expect(readClientRedirectEntries('https://a.example.com/cb,, https://b.example.com/*,'))
            .toEqual(['https://a.example.com/cb', ' https://b.example.com/*']);
    });
});
