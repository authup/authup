/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType, readScoped } from '@authup/access';
import type { ActorContext } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';
import {
    decodeQuery,
    readRequestAttributeNames,
    redactUnreachedRelations,
    schemaRegistry,
    widenToSchema,
} from '../../query/index.ts';
import { loadJunctionOwners, readJunctionOwner } from './module.ts';
import type { JunctionReadOptions } from './types.ts';

/**
 * The gated collection read of a junction: the reach is lowered onto the
 * OWNER realm key, since a junction row carries no `realmId` (#3594), and
 * the actor is refused before its query is decoded.
 */
export async function readJunctionCollection<T extends Record<string, any>>(
    query: Record<string, any>,
    actor: ActorContext,
    options: JunctionReadOptions<T>,
): Promise<EntityRepositoryFindManyResult<T>> {
    const { definition, schema } = options;

    return readScoped(
        () => decodeQuery(query, { schema, actor }),
        actor.permissionEvaluator,
        {
            names: options.names,
            realmAttributeName: options.ownerRealmKey,
            widen: widenToSchema(schema),
            schema,
            // an included user or role holds a map
            registry: schemaRegistry,
            execute: (parsed) => options.repository.findMany(parsed),
            prepare: definition ? (rows) => loadJunctionOwners(rows, definition) : undefined,
            recordTarget: (row, scope, owners) => ({
                realm: options.realm(row),
                ...(definition ? { client: readJunctionOwner(row, definition, owners) } : {}),
                data: {
                    [BuiltInPolicyType.ATTRIBUTES]: options.attributes(row),
                    [BuiltInPolicyType.ATTRIBUTE_NAMES]: readRequestAttributeNames(row, schema, scope.query),
                },
            }),
            finish: (rows, scope) => redactUnreachedRelations(rows, scope.query, schema, actor),
        },
    );
}
