/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientEntityAPIKey, IClient } from '@authup/core-http-kit';
import { pickEntityAPI } from '@authup/core-http-kit';
import type { Event as EventEntity } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import type { EventReferenceNames } from './types.ts';

/** The referenced record types that carry a name worth loading. */
const NAMED_TYPES = new Set<string>([
    EntityType.CLIENT,
    EntityType.IDENTITY_PROVIDER,
    EntityType.KEY,
    EntityType.PATH,
    EntityType.PERMISSION,
    EntityType.POLICY,
    EntityType.REALM,
    EntityType.ROLE,
    EntityType.SCOPE,
    EntityType.TRUST_ANCHOR,
    EntityType.USER,
]);

export function buildEventReferenceKey(type: string, id: string) : string {
    return `${type}:${id}`;
}

/** The records an event references, the one it is about first, each once. */
export function listEventReferences(event: EventEntity) : { type: string, id: string }[] {
    const rows = [
        ...(event.refType && event.refId ? [{ refType: event.refType, refId: event.refId }] : []),
        ...(event.references ?? []),
    ];

    const seen = new Set<string>();
    const output : { type: string, id: string }[] = [];

    for (const row of rows) {
        const key = buildEventReferenceKey(row.refType, row.refId);

        if (!seen.has(key)) {
            seen.add(key);
            output.push({ type: row.refType, id: row.refId });
        }
    }

    return output;
}

/**
 * The names of the records an event references, read with the viewer's own
 * client. A record the viewer may not read (or one since deleted) is marked
 * unreadable: it is named by its id and not linked.
 */
export async function loadEventReferenceNames(client: IClient, event: EventEntity) : Promise<EventReferenceNames> {
    const output : EventReferenceNames = { names: {}, unreadable: {} };

    await Promise.all(listEventReferences(event)
        .filter((reference) => NAMED_TYPES.has(reference.type))
        .map(async (reference) => {
            const api = pickEntityAPI(client, reference.type as ClientEntityAPIKey);

            if (!api?.getOne) {
                return;
            }

            const key = buildEventReferenceKey(reference.type, reference.id);

            try {
                const { data } = await api.getOne(reference.id);
                const row = data as { name?: string, displayName?: string | null };
                const name = row.displayName || row.name;

                if (name) {
                    output.names[key] = name;
                }
            } catch {
                output.unreadable[key] = true;
            }
        }));

    return output;
}
