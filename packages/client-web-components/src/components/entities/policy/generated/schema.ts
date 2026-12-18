/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { JSONSchema } from '@authup/access';
import { isObject } from '@authup/kit';
import type { GeneratedField, GeneratedFieldKind } from './types.ts';

/**
 * The columns of a policy row. Every other key of a policy record is an
 * option of its type.
 */
const POLICY_COLUMNS = new Set<string>([
    'id',
    'builtIn',
    'type',
    'name',
    'displayName',
    'description',
    'invert',
    'children',
    'parentId',
    'parent',
    'clientId',
    'client',
    'realmId',
    'realm',
    'pathId',
    'path',
    'createdAt',
    'updatedAt',
]);

/**
 * The options a policy record carries: every key that is not a column.
 */
export function extractPolicyOptions(entity: Record<string, any> | undefined | null) : Record<string, unknown> {
    if (!entity) {
        return {};
    }

    return Object.fromEntries(Object.entries(entity).filter(([key]) => !POLICY_COLUMNS.has(key)));
}

export function readGeneratedFieldKind(schema: Record<string, any>) : GeneratedFieldKind {
    const values : unknown[] = Array.isArray(schema.enum) ? schema.enum : [];
    const isStringEnum = values.length > 0 && values.every((value) => typeof value === 'string');

    if (isStringEnum) {
        return 'enum';
    }

    switch (schema.type) {
        case 'string':
            return 'string';
        case 'number':
            return 'number';
        case 'integer':
            return 'integer';
        case 'boolean':
            return 'boolean';
        case 'array':
            return isObject(schema.items) && schema.items.type === 'string' && !schema.items.enum ?
                'stringList' :
                'json';
        default:
            return 'json';
    }
}

/**
 * Whether one field per property covers the options. A union, or a schema
 * that only describes free keys, is edited as one JSON object instead.
 */
export function hasGeneratedFields(schema: JSONSchema) : boolean {
    if (!isObject(schema.properties) || schema.oneOf || schema.anyOf || schema.allOf) {
        return false;
    }

    return Object.keys(schema.properties).length > 0 || !schema.additionalProperties;
}

const STRING_BOUNDS = ['minLength', 'maxLength'] as const;
const NUMBER_BOUNDS = ['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum'] as const;

/**
 * One field per property of a type's options schema, in declaration order.
 * A property whose shape has no input of its own (an object, a union, a list
 * of anything but strings) is edited as JSON.
 */
export function buildGeneratedFields(schema: JSONSchema | null | undefined) : GeneratedField[] {
    if (!schema || !isObject(schema.properties)) {
        return [];
    }

    const required = new Set(Array.isArray(schema.required) ? schema.required as string[] : []);

    return Object.entries(schema.properties as Record<string, unknown>).map(([key, value]) => {
        const property = isObject(value) ? value : {};
        const kind = readGeneratedFieldKind(property);
        const field : GeneratedField = {
            key,
            kind,
            required: required.has(key),
            label: typeof property.title === 'string' ? property.title : key,
        };

        if (typeof property.description === 'string') {
            field.hint = property.description;
        }

        if (kind === 'enum') {
            field.values = property.enum as string[];
        }

        if (kind === 'string') {
            for (const key of STRING_BOUNDS) {
                if (typeof property[key] === 'number') {
                    field[key] = property[key];
                }
            }

            if (typeof property.pattern === 'string') {
                field.pattern = property.pattern;
            }
        }

        if (kind === 'number' || kind === 'integer') {
            for (const key of NUMBER_BOUNDS) {
                if (typeof property[key] === 'number') {
                    field[key] = property[key];
                }
            }
        }

        if (kind === 'stringList') {
            if (typeof property.minItems === 'number') {
                field.minItems = property.minItems;
            }

            const items = isObject(property.items) ? property.items : {};

            if (typeof items.minLength === 'number') {
                field.itemMinLength = items.minLength;
            }

            if (typeof items.maxLength === 'number') {
                field.itemMaxLength = items.maxLength;
            }
        }

        return field;
    });
}
