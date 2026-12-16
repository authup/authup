/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PermissionError } from '@authup/access';
import { evaluateRecord, isPermissionError } from '@authup/access';
import { flattenIssueItems } from '@ebec/core';
import { BadRequestError } from '@authup/errors';
import type { Logger } from '@authup/server-kit';
import {
    DContext,
    DController,
    DGet,
    DQuery,
    DReturns,
    DStatus,
    DTags,
} from '@routup/decorators';
import type { IAppEvent } from 'routup';
import { quoteLogValue } from '../../../middleware/index.ts';
import {
    useRequestForwardAuthClient,
    useRequestForwardAuthRefusal,
    useRequestPermissionEvaluator,
} from '../../../request/index.ts';

export type ForwardAuthControllerContext = {
    logger?: Logger,
};

function describePermissionError(error: PermissionError) : string {
    const messages = [error.message, ...flattenIssueItems(error.issues).map((issue) => issue.message)];

    return quoteLogValue([...new Set(messages)].join('; '));
}

/**
 * A reverse proxy asks here, per request, whether the TLS client certificate
 * of the caller belongs to an active client holding a permission. The answer
 * is the status alone: a refusal carries no reason.
 */
@DTags('auth')
@DController('/forward-auth')
export class ForwardAuthController {
    protected logger?: Logger;

    constructor(ctx: ForwardAuthControllerContext) {
        this.logger = ctx.logger;
    }

    @DGet('', [])
    @DStatus(204)
    @DReturns<void>(401, 'The certificate proves no active client of the realm.')
    @DReturns<void>(403, 'The client does not hold the permission.')
    async check(
        @DContext() event: IAppEvent,
        @DQuery('permission') permission: string,
        @DQuery('realm') _realm?: string,
    ): Promise<Response> {
        if (typeof permission !== 'string' || !permission) {
            throw new BadRequestError('The permission parameter must be given exactly once.');
        }

        const client = useRequestForwardAuthClient(event);

        if (!client) {
            const reason = useRequestForwardAuthRefusal(event) ?? 'the certificate was not checked.';

            this.logger?.warn(`Forward auth refused: ${reason}`);

            return new Response(null, { status: 401 });
        }

        try {
            await evaluateRecord(useRequestPermissionEvaluator(event), {
                name: permission,
                realm: false,
            });
        } catch (e) {
            if (!isPermissionError(e)) {
                throw e;
            }

            this.logger?.warn(
                `Forward auth refused: the client ${client.name} (${client.id}) was denied: ${describePermissionError(e)}.`,
            );

            return new Response(null, { status: 403 });
        }

        return new Response(null, {
            status: 204,
            headers: {
                'cache-control': 'no-store',
                'x-authup-subject': client.id,
                'x-authup-subject-name': client.name,
            },
        });
    }
}
