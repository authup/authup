/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { AttributeKind } from '../attribute/index.ts';
import { UserAttributeName } from './constants.ts';

const INTERNAL_NAMES : ReadonlySet<string> = new Set(Object.values(UserAttributeName));

/**
 * The names authup reads itself (`UserAttributeName`) are internal rows,
 * every other name is the operator's.
 */
export function getUserAttributeKind(name: string): `${AttributeKind}` {
    return INTERNAL_NAMES.has(name) ? AttributeKind.INTERNAL : AttributeKind.CUSTOM;
}
