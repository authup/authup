/*
 * Copyright (c) 2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { faker } from '@faker-js/faker';
import type { User } from '@authup/core-kit';

// UserValidator requires >=3 characters for name/firstName/lastName;
// faker occasionally draws shorter values (e.g. "Al"), which made the
// suite flaky.
function atLeast(value: string, min = 3): string {
    return value.length >= min ? value : value.padEnd(min, 'x');
}

export function createFakeUser(data: Partial<User> = {}) {
    return {
        name: `${faker.internet.username().toLowerCase()}-${faker.string.alphanumeric({ length: 8, casing: 'lower' })}`,
        displayName: faker.internet.displayName(),
        email: faker.internet.email().toLowerCase(),
        nameLocked: false,
        active: true,
        firstName: atLeast(faker.person.firstName()),
        lastName: atLeast(faker.person.lastName()),
        password: faker.string.alphanumeric({ length: 64 }),
        ...data,
    } satisfies Partial<User>;
}
