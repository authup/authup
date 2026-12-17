/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PermissionError, PermissionPolicyBinding } from '@authup/access';
import { evaluateRecord, isPermissionError } from '@authup/access';
import { flattenIssueItems } from '@ebec/core';
import { IdentityType } from '@authup/core-kit';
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
import { useRequestQuery } from '@routup/basic/query';
import type { IAppEvent } from 'routup';
import { quoteLogValue } from '../../../middleware/index.ts';
import {
    useRequestForwardAuthClient,
    useRequestForwardAuthRefusal,
    useRequestGrants,
    useRequestPermissionEvaluator,
} from '../../../request/index.ts';

export type ForwardAuthControllerContext = {
    logger?: Logger,
};

const PARAMETER_NAMES = ['permission', 'realm'];

/**
 * Without a permission every active client is admitted, so a parameter that
 * names one by mistake (misspelled, empty, repeated) must not count as none.
 */
function readPermission(event: IAppEvent) : string | undefined {
    const query = useRequestQuery(event);

    const isUnknown = Object.keys(query).some((name) => !PARAMETER_NAMES.includes(name));

    if (isUnknown) {
        throw new BadRequestError('Only the parameters permission and realm are supported.');
    }

    if (!('permission' in query)) {
        return undefined;
    }

    if (typeof query.permission !== 'string' || !query.permission) {
        throw new BadRequestError('The permission parameter must name exactly one permission.');
    }

    return query.permission;
}

function isGlobalPermission(binding: PermissionPolicyBinding, name: string) : boolean {
    return binding.permission.name === name &&
        !binding.permission.realmId &&
        !binding.permission.clientId;
}

function describePermissionError(error: PermissionError) : string {
    const messages = [error.message, ...flattenIssueItems(error.issues).map((issue) => issue.message)];

    return quoteLogValue([...new Set(messages)].join('; '));
}

/**
 * A reverse proxy asks here, per request, whether the TLS client certificate
 * of the caller belongs to an active client and, when a permission is named,
 * whether the client holds it. The answer is the status alone: a refusal
 * carries no reason.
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
    @DReturns<void>(403, 'The named permission does not exist or is not granted to the client.')
    async check(
        @DContext() event: IAppEvent,
        @DQuery('permission') _permission?: string,
        @DQuery('realm') _realm?: string,
    ): Promise<Response> {
        const permission = readPermission(event);
        const client = useRequestForwardAuthClient(event);

        if (!client) {
            const reason = useRequestForwardAuthRefusal(event) ?? 'the certificate was not checked.';

            this.logger?.warn(`Forward auth refused: ${reason}`);

            return new Response(null, { status: 401 });
        }

        const denial = permission ?
            await this.findDenial(event, client.id, permission) :
            undefined;

        if (denial) {
            this.logger?.warn(
                `Forward auth refused: the client ${client.name} (${client.id}) was denied: ${denial}.`,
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

    protected async findDenial(event: IAppEvent, clientId: string, name: string) : Promise<string | undefined> {
        try {
            await evaluateRecord(useRequestPermissionEvaluator(event), {
                name,
                realm: false,
            });
        } catch (e) {
            if (!isPermissionError(e)) {
                throw e;
            }

            return describePermissionError(e);
        }

        // A permission no policy restricts passes the evaluation for everyone.
        const grants = await useRequestGrants(event, { type: IdentityType.CLIENT, id: clientId });

        const isGranted = grants.some((grant) => isGlobalPermission(grant, name));

        if (!isGranted) {
            return quoteLogValue(`The permission ${name} is not granted.`);
        }

        return undefined;
    }
}
