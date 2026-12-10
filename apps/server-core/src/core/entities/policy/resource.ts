/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { collectAttributesPolicyQueryKeys } from '@authup/access';
import { ValidationError } from '@authup/errors';
import { schemaRegistry } from '../../query/index.ts';

/**
 * The fields of a resource the server knows: every field its schema
 * reads, `attributes.*`-style wildcards included. `undefined` for a
 * resource it does not know, whose keys are not checked.
 */
function readResourceFields(resource: string) : string[] | undefined {
    const schema = schemaRegistry.get(resource);

    if (!schema) {
        return undefined;
    }

    const { fields } = schema.describe();

    return [
        ...fields?.default ?? [],
        ...fields?.allowed ?? [],
        ...fields?.required ?? [],
    ];
}

function isField(fields: Set<string>, key: string) : boolean {
    if (fields.has(key)) {
        return true;
    }

    const index = key.indexOf('.');

    return index > 0 && fields.has(`${key.slice(0, index)}.*`);
}

/**
 * Refuse an attributes policy whose query reads a key its resource does
 * not have: such a query denies every record, silently.
 */
export function assertAttributesPolicyResource(options: Record<string, any>) : void {
    if (typeof options.resource !== 'string') {
        return;
    }

    const known = readResourceFields(options.resource);

    if (!known) {
        return;
    }

    const fields = new Set(known);
    const unknown = collectAttributesPolicyQueryKeys(options.query)
        .filter((key) => !isField(fields, key));

    if (unknown.length > 0) {
        throw new ValidationError(
            `The query reads keys the resource \`${options.resource}\` does not have: ${unknown.join(', ')}.`,
        );
    }
}
