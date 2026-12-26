/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { CONSOLE_LOGIN_COOKIE } from '../../../../../../src/core/index.ts';
import { createTestApplication } from '../../../../../app/index.ts';
import { httpRequest } from '../../../../../utils/index.ts';

describe.each(['account', 'admin'])('%s console login cookie on an https origin', (name) => {
    const suite = createTestApplication({
        config: (config) => {
            config.publicUrl = 'https://auth.example.com';
        },
    });
    const cookieName = `__Host-${CONSOLE_LOGIN_COOKIE}_${name}`;

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    const kick = async () => {
        const { data: realm } = await suite.client.realm.getOne('master');
        const response = await httpRequest(suite, 'GET', `/console/${name}/login/start?realmId=${realm.id}`, { redirect: 'manual' });
        const cookie = response.headers.getSetCookie().find((value) => value.includes(CONSOLE_LOGIN_COOKIE)) ?? '';

        return {
            cookie,
            id: cookie.split(';')[0].split('=')[1],
            state: new URL(response.headers.get('location')!).searchParams.get('state')!,
        };
    };

    // a provider error is echoed only once the pending login was found
    const callback = async (cookie: string, state: string) => {
        const response = await httpRequest(suite, 'GET', `/console/${name}/callback?state=${state}&error=access_denied`, {
            redirect: 'manual',
            headers: { cookie, 'sec-fetch-site': 'same-origin' },
        });

        return new URL(response.headers.get('location')!, 'https://auth.example.com').searchParams.get('error');
    };

    it('is bound to the host', async () => {
        const { cookie } = await kick();

        expect(cookie.startsWith(`${cookieName}=`)).toBe(true);
        expect(cookie).toMatch(/;\s*Path=\/(;|$)/i);
        expect(cookie).toMatch(/;\s*Secure/i);
        expect(cookie).not.toMatch(/;\s*Domain=/i);
    });

    it('never reads the plain name, which a sibling host could set', async () => {
        const { id, state } = await kick();

        expect(await callback(`${CONSOLE_LOGIN_COOKIE}=${id}`, state)).toEqual('invalid_request');
        expect(await callback(`${cookieName}=${id}`, state)).toEqual('access_denied');
    });
});
