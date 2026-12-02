/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createFakeClient } from '@authup/core-http-kit/testing';
import type { FakeRequest } from '@authup/core-http-kit/testing';
import { describe, expect, it } from 'vitest';
import {
    RECORD_SUMMARY_LIMIT,
    ROLE_USER_JUNCTION,
    buildJunctionSummary,
    summarizeSessionTokens,
    summarizeUserSessions,
} from '../../../src/index.ts';

const ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';

const context = { translateEntityName: (_type: string, entity: { name?: string, displayName?: string }) => entity.displayName || entity.name || '' };

describe('record summaries', () => {
    it('should summarize a junction from the owner side, its first rows by the target name', async () => {
        const requests : FakeRequest[] = [];
        const client = createFakeClient({
            handlers: {
                'GET /user-roles': (request: FakeRequest) => {
                    requests.push(request);

                    return {
                        data: [{ id: 'j1', user: { name: 'alice', displayName: 'Alice' } }],
                        meta: {
                            total: 7,
                            limit: RECORD_SUMMARY_LIMIT,
                            offset: 0,
                        },
                    };
                },
            },
        });

        const summary = await buildJunctionSummary(ROLE_USER_JUNCTION)(client, ID, context);

        expect(summary).toEqual({ total: 7, items: [{ id: 'j1', label: 'Alice' }] });

        const params = new URL(requests[0]!.url, 'http://localhost').searchParams;

        expect(params.get('filter')).toEqual(`eq(roleId,'${ID}')`);
        expect(params.get('include')).toEqual('user');
        expect(params.get('page[limit]')).toEqual(String(RECORD_SUMMARY_LIMIT));
    });

    it('should name the newest token of a session', async () => {
        const client = createFakeClient({
            handlers: {
                'GET /session-tokens': () => ({
                    data: [{
                        id: 't1',
                        kind: 'refresh',
                        createdAt: '2026-01-02T00:00:00.000Z',
                    }],
                    meta: {
                        total: 3,
                        limit: RECORD_SUMMARY_LIMIT,
                        offset: 0,
                    },
                }),
            },
        });

        expect(await summarizeSessionTokens(client, ID)).toEqual({
            total: 3,
            items: [{ id: 't1', label: 'refresh' }],
            latest: { label: 'refresh', at: '2026-01-02T00:00:00.000Z' },
        });
    });

    it('should label a session by its device, else its address', async () => {
        const client = createFakeClient({
            handlers: {
                'GET /sessions': () => ({
                    data: [{ id: 's1', ipAddress: '127.0.0.1' }],
                    meta: {
                        total: 1,
                        limit: RECORD_SUMMARY_LIMIT,
                        offset: 0,
                    },
                }),
            },
        });

        expect(await summarizeUserSessions(client, ID)).toEqual({ total: 1, items: [{ id: 's1', label: '127.0.0.1' }] });
    });
});
