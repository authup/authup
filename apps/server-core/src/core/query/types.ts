/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RecordTarget } from '@authup/access';
import type {
    IQuery,
    ObjectLiteral,
    Parameter,
    Schema,
} from '@rapiq/core';
import type { EntityType } from '@authup/core-kit';
import type { ActorContext } from '@authup/server-kit';

export type QueryParameter = `${Parameter}`;

/**
 * Per schema name, the columns outside the default row a per-row check
 * loads next to it.
 */
export type RecordCheckFields = Partial<Record<`${EntityType}`, string[]>>;

/**
 * Caller context threaded through the decode into every schema
 * validate hook (rapiq `ParseQueryOptions['context']`). Carries the
 * acting identity so per-key gates — the relations read gate — can
 * consult its permissions. An actor-less context is a SYSTEM call
 * and passes ungated; request surfaces always supply an actor (an
 * anonymous one holds no grants, so gated includes strip).
 */
export type QueryDecodeContext = {
    actor?: ActorContext,
};

export type DecodeQueryOptions<RECORD extends ObjectLiteral = ObjectLiteral> = {
    /**
     * The schema (or name of the registered schema) to validate
     * against.
     */
    schema: Schema<RECORD> | string,
    /**
     * Restrict which parameters are processed (default: all). A
     * parameter that is not listed is neither parsed nor defaulted.
     * E.g. a bulk-delete selection processes `['filters']` only, so a
     * schema `pagination.maxLimit` can never silently truncate the
     * affected row set.
     */
    parameters?: QueryParameter[],
    /**
     * The acting identity, forwarded to the schema validate hooks as
     * the decode context. Every REQUEST decode must pass it — the
     * HTTP adapter builds an actor for authenticated and anonymous
     * requests alike, so restriction attaches at the request
     * boundary. Omitting it marks a SYSTEM decode, which runs
     * unrestricted.
     */
    actor?: ActorContext,
    /**
     * Refuse the query (a `ParseError`, answered as 400) instead of
     * dropping a leaf the schema does not accept. A read may fail soft; a
     * destructive selection must not, since a dropped filter leaf WIDENS
     * the rows it acts on.
     */
    throwOnFailure?: boolean,
};

export type RecordReadContext = Pick<RecordTarget, 'realm' | 'client'> & {
    /** The read permission, or several of which any suffices. */
    name: string | string[],
    record: Record<string, any>,
    /** The schema of the record. */
    schema: Schema<any>,
    /** The query of the read: the columns it loaded for the check alone are not judged. */
    query?: IQuery,
};
