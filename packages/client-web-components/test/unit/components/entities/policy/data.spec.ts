/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyTypeDescription } from '@authup/access';
import { BuiltInPolicyType, PolicyDefaultTypes } from '@authup/access';
import { describe, expect, it } from 'vitest';
import { buildPolicyDataFields, collectPolicyDataKeys } from '../../../../../src/components/entities/policy/data/helpers.ts';

const TYPES : PolicyTypeDescription[] = [
    ...PolicyDefaultTypes.map((definition) => ({
        type: definition.type,
        builtIn: true,
        options: null,
        data: definition.descriptor.data,
    })),
    {
        type: 'ipList',
        builtIn: false,
        options: null,
        data: {
            ip: { kind: 'value', schema: { type: 'string' } },
            mode: { kind: 'value', schema: { type: 'string', enum: ['v4', 'v6'] } },
        },
    },
];

describe('policy data fields', () => {
    it('should collect the data keys of every type in the trees, composites walked', () => {
        const keys = collectPolicyDataKeys([
            {
                type: BuiltInPolicyType.COMPOSITE,
                children: [
                    { type: BuiltInPolicyType.DATE },
                    { type: BuiltInPolicyType.COMPOSITE, children: [{ type: 'ipList' }] },
                ],
            },
            { type: BuiltInPolicyType.REALM_MATCH },
            { type: 'unknownType' },
        ], TYPES);

        expect(Object.keys(keys)).toEqual(['date', 'ip', 'mode', 'identity', 'attributes', 'realmMatch']);
    });

    it('should leave the identity and the grants to the record and the server', () => {
        const fields = buildPolicyDataFields(collectPolicyDataKeys([
            { type: BuiltInPolicyType.PERMISSION_BINDING },
            { type: BuiltInPolicyType.ATTRIBUTE_NAMES },
            { type: BuiltInPolicyType.TIME },
            { type: BuiltInPolicyType.REALM_MATCH },
            { type: 'ipList' },
        ], TYPES));

        expect(fields).toEqual([
            { key: 'attributeNames', kind: 'recordKeys' },
            { key: 'attributes', kind: 'record' },
            { key: 'time', kind: 'dateTime' },
            { key: 'realmMatch', kind: 'json' },
            { key: 'ip', kind: 'string' },
            {
                key: 'mode',
                kind: 'enum',
                values: ['v4', 'v6'],
            },
        ]);
    });
});
