/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyTypeDescription } from '@authup/core-http-kit';
import { BuiltInPolicyType, PolicyDefaultDefinitions } from '@authup/access';
import { describe, expect, it } from 'vitest';
import { buildPolicyDataFields, collectPolicyDataKeys, collectPolicyDataRecordReads } from '../../../../../src/components/entities/policy/data/helpers.ts';

const TYPES : PolicyTypeDescription[] = [
    ...PolicyDefaultDefinitions.map((definition) => ({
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

    it('should read the record keys and the one resource of the attributes policies', () => {
        const trees = [
            {
                type: BuiltInPolicyType.COMPOSITE,
                children: [
                    {
                        type: BuiltInPolicyType.ATTRIBUTES,
                        resource: 'user',
                        query: { active: true, attributes: { team: 'a' } },
                    },
                    {
                        type: BuiltInPolicyType.ATTRIBUTES,
                        resource: 'user',
                        query: { createdAt: { $gt: '2026-01-01' } },
                    },
                ],
            },
        ];

        expect(collectPolicyDataRecordReads(trees)).toEqual({ resource: 'user', keys: ['active', 'attributes.team', 'createdAt'] });

        expect(collectPolicyDataRecordReads([
            ...trees,
            {
                type: BuiltInPolicyType.ATTRIBUTES,
                resource: 'role',
                query: { name: 'admin' },
            },
        ]).resource).toBeUndefined();
    });

    it('should type the record keys by their resource, an untyped key as JSON', () => {
        const fields = buildPolicyDataFields(collectPolicyDataKeys([{ type: BuiltInPolicyType.ATTRIBUTES }], TYPES), {
            record: {
                keys: ['active', 'createdAt', 'status', 'attributes.team'],
                types: {
                    active: { type: 'boolean' },
                    createdAt: { type: 'date' },
                    status: { type: 'string', enum: ['open', 'closed'] },
                },
            },
        });

        expect(fields).toEqual([
            {
                key: 'attributes',
                kind: 'record',
                fields: [
                    { key: 'active', kind: 'boolean' },
                    { key: 'createdAt', kind: 'dateTime' },
                    {
                        key: 'status',
                        kind: 'enum',
                        values: ['open', 'closed'],
                    },
                    { key: 'attributes.team', kind: 'json' },
                ],
            },
        ]);
    });
});
