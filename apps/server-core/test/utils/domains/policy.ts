/*
 * Copyright (c) 2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { TimePolicy } from '@authup/access';
import { BuiltInPolicyType } from '@authup/access';
import { faker } from '@faker-js/faker';
import type { PolicyEntity } from '../../../src/index.ts';

type TimePolicyExtended = TimePolicy & PolicyEntity & {
    parentId?: string
};

export function createFakeTimePolicy(data: Partial<TimePolicyExtended> = {}) {
    return {
        name: `${faker.internet.username().toLowerCase()}-${faker.string.alphanumeric({ length: 8, casing: 'lower' })}`,
        displayName: faker.internet.displayName(),
        type: BuiltInPolicyType.TIME,
        start: '08:00:00',
        end: '16:00:00',
        invert: false,
        ...data,
    } satisfies Partial<TimePolicyExtended>;
}

/**
 * A policy that passes every row and can not be lowered to a row condition
 * (a consensus never is), so a list whose grant carries it is decided per
 * row.
 */
export function createFakeNonLowerablePolicy(name: string) {
    return {
        name,
        type: BuiltInPolicyType.COMPOSITE,
        decisionStrategy: 'consensus',
        invert: false,
        children: [
            {
                name: `${name}-any`,
                type: BuiltInPolicyType.ATTRIBUTES,
                invert: false,
                query: { id: { $exists: true } },
            },
        ],
    };
}
