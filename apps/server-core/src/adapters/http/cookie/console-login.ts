/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { getURLBasePath } from '@authup/kit';
import { setResponseCookie, unsetResponseCookie } from '@routup/basic/cookie';
import type { SerializeOptions } from '@routup/basic/cookie';
import type { IAppEvent } from 'routup';
import { CONSOLE_LOGIN_COOKIE, CONSOLE_LOGIN_TTL } from '../../../core/index.ts';
import { isHostCookieSupported, isSecureBaseURL } from './helpers.ts';

/**
 * The cookie of a pending console login. Where the deployment allows it the
 * name carries `__Host-`, so a sibling host cannot plant its own pending
 * login: `Sec-Fetch-Site` alone does not refuse one, since the hosted pages
 * navigate to addresses a request chose.
 *
 * The prefix requires `Path=/`, so the name tells the consoles apart. Without
 * it the path does, which also keeps the cookie off every other request.
 */
export function buildConsoleLoginCookieName(baseURL: string, segment: string) : string {
    if (!isHostCookieSupported(baseURL)) {
        return CONSOLE_LOGIN_COOKIE;
    }

    return `__Host-${CONSOLE_LOGIN_COOKIE}_${segment.substring(segment.lastIndexOf('/') + 1)}`;
}

/**
 * `SameSite=Lax`: the return leg is a top-level navigation that may come back
 * through an external identity provider, which `Strict` would not accompany.
 */
function buildOptions(baseURL: string, segment: string) : SerializeOptions {
    return {
        httpOnly: true,
        sameSite: 'lax',
        secure: isSecureBaseURL(baseURL),
        path: isHostCookieSupported(baseURL) ? '/' : `${getURLBasePath(baseURL)}/${segment}`,
    };
}

export function setConsoleLoginCookie(event: IAppEvent, baseURL: string, segment: string, value: string) : void {
    setResponseCookie(event, buildConsoleLoginCookieName(baseURL, segment), value, {
        ...buildOptions(baseURL, segment),
        maxAge: CONSOLE_LOGIN_TTL / 1000,
    });
}

export function unsetConsoleLoginCookie(event: IAppEvent, baseURL: string, segment: string) : void {
    unsetResponseCookie(event, buildConsoleLoginCookieName(baseURL, segment), buildOptions(baseURL, segment));
}
