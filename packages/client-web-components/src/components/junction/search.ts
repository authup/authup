/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ICondition } from '@rapiq/core';
import {
    and,
    contains,
    eq,
    inArray,
    or,
} from '@rapiq/core';

/**
 * The collection rails' search (`buildEntitySearchCondition`) over a junction's
 * included target: the stored name, the display name, and the built-in names
 * whose localized catalog label matched (`names`), the last only on rows that
 * display that label (built-in, no own display name). Every target an
 * assigned-only view lists (role, permission, scope, policy, user, client)
 * allows `name` and `displayName`; catalog names exist only for permission,
 * scope and policy, which also allow `builtIn`.
 */
export function buildRelatedSearchCondition(
    relation: string,
    text: string,
    names: string[] = [],
) : ICondition {
    const name = `${relation}.name`;
    const displayName = `${relation}.displayName`;

    const conditions : ICondition[] = [
        contains(name, text),
        contains(displayName, text),
    ];

    if (names.length > 0) {
        conditions.push(and(
            inArray(name, names),
            eq(`${relation}.builtIn`, true),
            or(eq(displayName, null), eq(displayName, '')),
        ));
    }

    return or(...conditions);
}
