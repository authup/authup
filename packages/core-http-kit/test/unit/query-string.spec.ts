/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createURLCodec } from '@rapiq/codec-url';
import type { ObjectLiteral } from '@rapiq/core';
import { defineSchema } from '@rapiq/core';
import { describe, expect, it } from 'vitest';
import { buildQueryString } from '../../src/index.ts';

const schema = defineSchema<ObjectLiteral>({
    name: 'thing',
    types: {
        name: 'string',
        active: 'boolean',
        level: 'integer',
    },
    filters: { allowed: ['name', 'active', 'level', 'realmId'] },
});

function decode(query: string) {
    return createURLCodec().decode(query.slice(1), { schema })?.filters;
}

describe('buildQueryString', () => {
    it.each(['007', 'null', '1e3', 'true', ' padded '])('should carry the text %j to a typed receiver as written', (name) => {
        expect(decode(buildQueryString({ filters: { name } }))).toMatchObject({ value: [{ field: 'name', value: name }] });
    });

    it('should let the receiver type a boolean, a number and a null check', () => {
        expect(decode(buildQueryString({
            filters: {
                active: true,
                level: 7,
                realmId: null,
            },
        }))).toMatchObject({
            value: [
                { field: 'active', value: true },
                { field: 'level', value: 7 },
                { field: 'realmId', value: null },
            ],
        });
    });
});
