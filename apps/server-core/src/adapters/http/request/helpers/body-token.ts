/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IAppEvent } from 'routup';

const sym = Symbol('BodyToken');

/**
 * The request presented its bearer token as a form parameter, so it counts as
 * a bearer request although it carries no Authorization header.
 */
export function hasRequestBodyToken(event: IAppEvent) : boolean {
    return event.store[sym] === true;
}

export function setRequestBodyToken(event: IAppEvent) : void {
    event.store[sym] = true;
}
