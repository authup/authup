/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyDataKeyDescriptor, PolicyTypeDescription } from '@authup/access';
import { readGeneratedFieldKind } from '../generated/schema.ts';
import type { PolicyDataField, PolicyDataTreeNode } from './types.ts';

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
 * One field per data key a caller supplies. The identity comes from the
 * checked record and the grants from the server, so neither is a field.
 */
export function buildPolicyDataFields(keys: Record<string, PolicyDataKeyDescriptor>) : PolicyDataField[] {
    const fields : PolicyDataField[] = [];

    for (const [key, descriptor] of Object.entries(keys)) {
        switch (descriptor.kind) {
            case 'identity':
            case 'permissionBinding':
                break;
            // Upstream: tada5hi/rapiq#1111 (a record stays a JSON object until schemas describe their field types)
            case 'record':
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
