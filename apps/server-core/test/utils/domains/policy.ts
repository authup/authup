/*
 * Copyright (c) 2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { TimePolicyValue } from '@authup/access';
import { BuiltInPolicyType } from '@authup/access';
import { faker } from '@faker-js/faker';
import type { PolicyEntity } from '../../../src/index.ts';

type TimePolicyExtended = TimePolicyValue & PolicyEntity & {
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
