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
import { createTestApplication } from '../../../../app/index.ts';
import { createFakeRole } from '../../../../utils/index.ts';

describe('src/http/controllers/role-attribute', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it.each([
        [true, 'boolean'],
        [7, 'number'],
        [['a'], 'json'],
        ['7', 'string'],
    ])('keeps the type of %j on every read', async (value, valueType) => {
        const { data: role } = await suite.client.role.create(createFakeRole());
        const { data: created } = await suite.client.roleAttribute.create({
            name: 'tier',
            value,
            roleId: role.id,
        });

        expect(created.value).toEqual(value);
        expect(created.valueType).toEqual(valueType);
        expect(created.kind).toEqual('custom');

        const { data: read } = await suite.client.roleAttribute.getOne(created.id);

        expect(read.value).toEqual(value);

        const { data: rows } = await suite.client.roleAttribute.getMany({ filters: { roleId: role.id } });

        expect(rows.map((row) => row.value)).toEqual([value]);

        await suite.client.role.delete(role.id);
    });
});
