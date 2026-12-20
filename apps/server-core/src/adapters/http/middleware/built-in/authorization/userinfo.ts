/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { readRequestBody } from '@routup/basic/body';
import type { IAppEvent } from 'routup';

/**
 * RFC 6750 §2.2: the access token as a form parameter. Only the userinfo
 * endpoint takes it, where OpenID Connect Core 5.3.1 names it.
 */
export async function readUserInfoBodyToken(event: IAppEvent): Promise<string | undefined> {
    if (
        event.request.method !== 'POST' ||
        event.path.replace(/\/+$/, '') !== '/userinfo' ||
        !event.headers.get('content-type')?.toLowerCase().startsWith('application/x-www-form-urlencoded')
    ) {
        return undefined;
    }

    const body = await readRequestBody(event);

    return typeof body?.access_token === 'string' && body.access_token.length > 0 ? body.access_token : undefined;
}
