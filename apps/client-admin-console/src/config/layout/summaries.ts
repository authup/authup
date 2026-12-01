/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { pickEntityAPI } from '@authup/core-http-kit';
import type { IClient } from '@authup/core-http-kit';
import type { ObjectLiteral } from '@authup/kit';
import { buildEventSubjectCondition } from '@authup/client-web-components';
import { isActingEntityType } from './activity.ts';
import { EntityType } from '@authup/core-kit';
import type {
    JunctionDefinition,
    RecordSummaryContext,
    RecordViewSummary,
} from './types.ts';

/** The rows an Overview panel lists. */
export const RECORD_SUMMARY_LIMIT = 5;

type SummaryRow = ObjectLiteral & { id: string };

function toSummary<T extends { id: string }>(
    response: { data: T[], meta: { total?: number } },
    label: (row: T) => string,
): RecordViewSummary {
    return {
        total: response.meta.total ?? response.data.length,
        items: response.data.map((row) => ({ id: row.id, label: label(row) })),
    };
}

/** One generic loader for every assigned-only junction view, in the order the view lists. */
export function buildJunctionSummary(definition: JunctionDefinition) {
    return async (client: IClient, id: string, context: RecordSummaryContext): Promise<RecordViewSummary> => {
        const api = pickEntityAPI(client, definition.junction);

        if (!api?.getMany) {
            return { total: 0, items: [] };
        }

        const response = await api.getMany({
            filters: { [definition.ownerKey]: id },
            relations: [definition.targetRelation],
            sorts: [`${definition.targetRelation}.name`],
            pagination: { limit: RECORD_SUMMARY_LIMIT },
        });

        return toSummary<SummaryRow>(response, (row) => {
            const target = row[definition.targetRelation] as { name?: string, displayName?: string } | undefined;

            return target ? context.translateEntityName(definition.target, target) : row.id;
        });
    };
}

export async function summarizeUserSessions(client: IClient, id: string): Promise<RecordViewSummary> {
    const response = await client.session.getMany({
        filters: { userId: id },
        pagination: { limit: RECORD_SUMMARY_LIMIT },
    });

    return toSummary(response, (row) => row.userAgent || row.ipAddress || row.id);
}

export async function summarizeUserAuthenticators(client: IClient, id: string): Promise<RecordViewSummary> {
    const response = await client.userAuthenticator.getMany(id, { pagination: { limit: RECORD_SUMMARY_LIMIT } });

    return toSummary(response, (row) => row.name || row.kind || row.id);
}

export async function summarizeUserIdentityProviderAccounts(client: IClient, id: string): Promise<RecordViewSummary> {
    const response = await client.identityProviderAccount.getMany({
        filters: { userId: id },
        pagination: { limit: RECORD_SUMMARY_LIMIT },
    });

    return toSummary(response, (row) => row.providerUserName || row.providerUserEmail || row.id);
}

/** The newest events of a record's activity, through the same filter its tab opens with. */
export function buildActivitySummary(entityType: string) {
    return async (client: IClient, id: string, context: RecordSummaryContext): Promise<RecordViewSummary> => {
        const response = await client.event.getMany({
            filters: buildEventSubjectCondition(
                { type: entityType, id },
                isActingEntityType(entityType) ? undefined : 'changes',
            ),
            sorts: ['-createdAt'],
            pagination: { limit: RECORD_SUMMARY_LIMIT },
        });

        const summary = toSummary(response, (row) => context.translateEntityName(EntityType.EVENT, row));
        const [newest] = response.data;

        return newest ?
            { ...summary, latest: { label: summary.items[0]!.label, at: newest.createdAt } } :
            summary;
    };
}

/** The tokens issued within a session: how many, and the newest. */
export async function summarizeSessionTokens(client: IClient, id: string): Promise<RecordViewSummary> {
    const response = await client.sessionToken.getMany({
        filters: { sessionId: id },
        sorts: ['-createdAt'],
        pagination: { limit: RECORD_SUMMARY_LIMIT },
    });

    const summary = toSummary(response, (row) => row.kind);
    const [newest] = response.data;

    return newest ?
        { ...summary, latest: { label: newest.kind, at: newest.createdAt } } :
        summary;
}
