/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { useLocaleManager } from '@vuecs/locale';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { createApp } from '../../src/app.ts';

describe('the language of an open page', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should follow a change of the browser languages', () => {
        const { app } = createApp({
            config: { baseURL: 'https://example.com', languages: ['de'] },
            data: {},
        });
        const locale = app.runWithContext(() => useLocaleManager());

        expect(locale.resolved.value).toEqual('de');

        vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['fr-CH', 'en']);
        window.dispatchEvent(new Event('languagechange'));

        expect(locale.resolved.value).toEqual('fr');
    });
});
