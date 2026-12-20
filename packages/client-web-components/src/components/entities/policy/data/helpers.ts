/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyTypeDescription } from '@authup/core-http-kit';
import type { PolicyDataKeyDescriptor } from '@authup/access';
import { BuiltInPolicyType, collectAttributesPolicyQueryKeys } from '@authup/access';
import type { FieldTypeNormalized } from '@rapiq/core';
import { readGeneratedFieldKind } from '../generated/schema.ts';
import type {
    PolicyDataField,
    PolicyDataRecordReads,
    PolicyDataTreeNode,
} from './types.ts';

/**
 * The data keys the types of the given trees read, composites walked. The
 * first type naming a key describes it.
 */
export function collectPolicyDataKeys(
    trees: PolicyDataTreeNode[],
    types: PolicyTypeDescription[],
) : Record<string, PolicyDataKeyDescriptor> {
    const byType = new Map(types.map((type) => [type.type, type]));
    const output : Record<string, PolicyDataKeyDescriptor> = {};

    const visit = (node: PolicyDataTreeNode) => {
        const description = byType.get(node.type);

        for (const [key, descriptor] of Object.entries(description?.data ?? {})) {
            if (!Object.hasOwn(output, key)) {
                output[key] = descriptor;
            }
        }

        for (const child of node.children ?? []) {
            visit(child);
        }
    };

    for (const tree of trees) {
        visit(tree);
    }

    return output;
}

/**
 * The record keys the attributes policies of the trees read, composites
 * walked, and the resource they read it from.
 */
export function collectPolicyDataRecordReads(trees: PolicyDataTreeNode[]) : PolicyDataRecordReads {
    const keys = new Set<string>();
    const resources = new Set<string | null>();

    const visit = (node: PolicyDataTreeNode) => {
        if (node.type === BuiltInPolicyType.ATTRIBUTES) {
            resources.add(typeof node.resource === 'string' ? node.resource : null);

            for (const key of collectAttributesPolicyQueryKeys(node.query)) {
                keys.add(key);
            }
        }

        for (const child of node.children ?? []) {
            visit(child);
        }
    };

    for (const tree of trees) {
        visit(tree);
    }

    const [resource] = [...resources];

    return {
        ...(typeof resource === 'string' && resources.size === 1 ? { resource } : {}),
        keys: [...keys],
    };
}

/**
 * How a record key of a declared field type is entered. An untyped key
 * (one below a wildcard entry, or of an unknown resource) is JSON.
 */
export function readFieldTypeKind(type?: FieldTypeNormalized) : Pick<PolicyDataField, 'kind' | 'values'> {
    if (!type) {
        return { kind: 'json' };
    }

    if (type.type === 'string' && Array.isArray(type.enum)) {
        return { kind: 'enum', values: [...type.enum] };
    }

    switch (type.type) {
        case 'string':
            return { kind: type.format === 'date-time' ? 'dateTime' : 'string' };
        case 'date':
            return { kind: 'dateTime' };
        case 'boolean':
            return { kind: 'boolean' };
        case 'integer':
            return { kind: 'integer' };
        case 'number':
            return { kind: 'number' };
        default:
            return { kind: 'json' };
    }
}

export type PolicyDataFieldsOptions = {
    /** The record keys to type, with the field types of their resource. */
    record?: {
        keys: string[],
        types?: Record<string, FieldTypeNormalized> | null,
    },
};

/**
 * One field per data key a caller supplies. The identity comes from the
 * checked record and the grants from the server, so neither is a field.
 */
export function buildPolicyDataFields(
    keys: Record<string, PolicyDataKeyDescriptor>,
    options: PolicyDataFieldsOptions = {},
) : PolicyDataField[] {
    const fields : PolicyDataField[] = [];

    for (const [key, descriptor] of Object.entries(keys)) {
        switch (descriptor.kind) {
            case 'identity':
            case 'permissionBinding':
                break;
            case 'record': {
                const reads = options.record?.keys ?? [];

                fields.push(reads.length > 0 ?
                    {
                        key,
                        kind: 'record',
                        fields: reads.map((read) => ({ key: read, ...readFieldTypeKind(options.record?.types?.[read] ?? undefined) })),
                    } :
                    { key, kind: 'record' });

                break;
            }
            case 'recordKeys':
                fields.push({ key, kind: descriptor.kind });

                break;
            default: {
                const { schema } = descriptor;

                if (schema.type === 'string' && schema.format === 'date-time') {
                    fields.push({ key, kind: 'dateTime' });

                    break;
                }

                const kind = readGeneratedFieldKind(schema);

                fields.push(kind === 'enum' ?
                    {
                        key,
                        kind,
                        values: schema.enum as string[],
                    } :
                    { key, kind });
            }
        }
    }

    return fields;
}
