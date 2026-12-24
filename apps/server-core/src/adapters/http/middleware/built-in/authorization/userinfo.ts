/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { readRequestBody } from '@routup/basic/body';
import type { IAppEvent } from 'routup';

const USERINFO_PATH = '/userinfo';

/**
 * Whether the path is the userinfo endpoint, trailing slashes aside. A scan
 * from the end, never a pattern: the path is unauthenticated input and a
 * pattern over its slashes is quadratic in their number.
 */
export function isUserinfoPath(path: string): boolean {
    let end = path.length;

    while (end > 0 && path.charCodeAt(end - 1) === 47) {
        end -= 1;
    }

    return end === USERINFO_PATH.length && path.startsWith(USERINFO_PATH);
}

/**
 * RFC 6750 §2.2: the access token as a form parameter. Only the userinfo
 * endpoint takes it, where OpenID Connect Core 5.3.1 names it.
 */
export async function readUserInfoBodyToken(event: IAppEvent): Promise<string | undefined> {
    if (
        event.request.method !== 'POST' ||
        !event.headers.get('content-type')?.toLowerCase().startsWith('application/x-www-form-urlencoded') ||
        !isUserinfoPath(event.path)
    ) {
        return undefined;
    }

    const body = await readRequestBody(event);

    return typeof body?.access_token === 'string' && body.access_token.length > 0 ? body.access_token : undefined;
}
