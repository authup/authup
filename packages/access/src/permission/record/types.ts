/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    ICondition,
    IQuery,
    Schema,
    SchemaRegistry,
} from '@rapiq/core';
import type { PolicyData, PolicyInput } from '../../policy/index.ts';
import type { PermissionCompileResult, PermissionEvaluationOptions } from '../evaluator/index.ts';

/**
 * The realm of the record a check is evaluated against: a realm id, `null`
 * for a global row, or a list of either when every listed realm must be
 * reached.
 */
export type RecordRealm = string | null | (string | null)[];

/** One record a single-record check is evaluated against. */
export type RecordTarget = {
    /**
     * The RECORD's realm (`null` = global row), or the target realm on
     * create. This is what each grant's `realm_scope` is matched against.
     * It is distinct from `PermissionEvaluationContext.realmId`, which is the
     * realm the PERMISSION is bound to. Required: `undefined` throws, so a
     * caller cannot drop the realm by omission and neutral-pass every grant's
     * `realm_scope`. `false` opts a resource that belongs to no realm out of
     * realm matching: no grant's `realm_scope` is matched and the `data` is
     * evaluated alone.
     */
    realm: RecordRealm | false;
    /**
     * The policy data the record is evaluated with: the row under
     * `attributes` (for attribute policies on the grant; never synthesized,
     * so without it an attribute policy stays pending), an identity, a custom
     * key. Never mutated; must not carry `realmMatch`, which is set from
     * `realm`.
     */
    data?: PolicyData | PolicyInput;
    /**
     * The client the RECORD belongs to (`null` = no client owns it), never
     * the client acting on it. Sets `clientMatch`, which a `clientMatch`
     * policy compares with the acting client. Absent = unknown: the key
     * stays unset and such a policy fails closed. `data` must not carry
     * `clientMatch`.
     */
    client?: string | null;
};

/** The permission a single-record check evaluates. */
export type RecordPermission = {
    name: string | string[];
    /**
     * The realm OWNING the permission definition, distinct from `realm` (the
     * record's realm). Absent or `null` names a global definition.
     */
    realmId?: string | null;
    /**
     * The client OWNING the permission definition. Absent or `null` names a
     * definition no client owns.
     */
    clientId?: string | null;
    options?: PermissionEvaluationOptions;
};

export type RecordEvaluationContext = RecordTarget & RecordPermission;

export type RecordUpdateEvaluationContext = RecordPermission & {
    /** The stored row: the actor must reach it to change it at all. */
    current: RecordTarget;
    /** The updated row: it must stay in reach afterwards. */
    next: RecordTarget;
};

export type QueryReachOptions = {
    /**
     * The schema of the rows. With it the attribute names policies of the
     * grants are settled field by field. A whole map it allows
     * (`'attributes.*'`) holds keys only a row tells, so a query projecting
     * one is decided per row.
     */
    schema?: Schema<any>,
    /**
     * Resolves the schemas of the relations of `schema`, so that the whole
     * map of a related row (`user.attributes`) is recognized as one too.
     * Without it such a map is one field, judged by its name.
     */
    registry?: SchemaRegistry,
    /** The rows the actor may always read, with every field. */
    ownership?: ICondition | null,
};

/** What `compileQueryReach` answers for a list read. */
export type QueryReach = {
    /** The reach of the rows. */
    compiled: PermissionCompileResult,
    /**
     * The query to read them with: the one given, or with its fields
     * narrowed to what the actor may read (`gated`).
     */
    query: IQuery,
    /**
     * Whether the fields were narrowed, which settles the attribute names
     * policies: the check of a row then judges no name.
     */
    gated: boolean,
};

export type ScopeQueryOptions = {
    /**
     * The read permissions, pre-gated as a disjunction and compiled into
     * the row condition.
     */
    names: string[],
    /**
     * The realm owning the read permission definitions, absent or `null`
     * for global definitions (#3769). Not the resource's realm: see `realm`.
     */
    realmId?: string | null,
    /**
     * The client owning the read permission definitions, absent or `null`
     * for definitions no client owns (#3769).
     */
    clientId?: string | null,
    /**
     * The rows the actor may always read (its own), ORed into the compiled
     * reach and standing alone when the reach denies.
     */
    ownership?: ICondition | null,
    /**
     * A failed pre-gate narrows to the ownership term instead of refusing
     * (the self-service lists: sessions, events).
     */
    selfService?: boolean,
    /**
     * `false` for a list that pre-gates by name and lowers no reach.
     */
    compile?: boolean,
    /**
     * The row's realm column when it is not `realmId`.
     */
    realmAttributeName?: string,
    /**
     * The row's owning-client column, for a list whose `clientMatch` grants
     * should lower to a query condition.
     */
    clientAttributeName?: string,
    /**
     * The realm every row belongs to, for rows that carry no realm column:
     * a realm settles the reach, `false` names a resource of no realm.
     * See `PermissionCompileContext.realm`.
     */
    realm?: RecordRealm | false,
    /**
     * The schema of the rows. With it the attribute names policies of the
     * grants are settled field by field (see `compileQueryReach`): a field
     * the actor may not read is left out of a row, and the rows are counted
     * and paged exactly. Absent, such a policy is decided per row.
     */
    schema?: Schema<any>,
    /**
     * Resolves the schemas of the relations of `schema`: see
     * `QueryReachOptions.registry`.
     */
    registry?: SchemaRegistry,
    /**
     * Widens the query of a `post` verdict, so the per-row check the caller
     * runs sees the whole row rather than the requested projection. It
     * receives the columns that must stay in the response: the realm column
     * (unless `realm` is fixed) and `retain`.
     */
    widen?: (query: IQuery, retain: string[]) => IQuery,
    /**
     * The columns besides the realm column the caller loads for every read.
     * They stay in the response of a widened read.
     */
    retain?: string[],
};

/**
 * A read query with the actor's reach applied. `post` means the reach did
 * not lower: the query is returned unscoped and the caller decides, a list
 * by evaluating each row, a grouped count by narrowing to the ownership term
 * (`narrowScopedQuery`).
 */
export type ScopedQuery = {
    query: IQuery,
    post: boolean,
    ownership: ICondition | null,
    /**
     * The compiled reach of a `conditional` verdict, before the ownership
     * term was ORed in: a statistic splits the two to answer the reach
     * from stored rollups and only the actor's own rows outside it raw.
     */
    reach?: ICondition,
};

/** What the fetch of a gated collection read answers: its rows, plus whatever else the caller returns. */
export type ScopedReadPage<T = unknown> = {
    data: T[],
};

export type ScopedReadRow<R extends ScopedReadPage> = R['data'][number];

/**
 * No ownership term: the per-row check of a `post` verdict has no notion of
 * the actor's own rows and would drop them.
 */
export type ScopedReadOptions<R extends ScopedReadPage, C = undefined> = Omit<ScopeQueryOptions, 'ownership' | 'selfService'> & {
    /**
     * Run the scoped query.
     */
    execute: (query: IQuery) => Promise<R>,
    /**
     * Runs once per fetched page before its rows are checked, on a `post`
     * verdict only. What it answers is handed to every `recordTarget` call.
     */
    prepare?: (rows: ScopedReadRow<R>[]) => Promise<C>,
    /**
     * How the per-row check of a `post` verdict reads one row. The check
     * evaluates `names` as a disjunction.
     */
    recordTarget: (row: ScopedReadRow<R>, scope: ScopedQuery, context: C | undefined) => RecordTarget,
    /**
     * Runs last on the rows the read answers, on every verdict. It changes
     * the rows in place; what it returns is awaited and dropped.
     */
    finish?: (rows: ScopedReadRow<R>[], scope: ScopedQuery) => unknown,
};
