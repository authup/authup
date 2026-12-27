/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { flattenObject, isObject } from '@authup/kit';
import { BuiltInPolicyType, PolicyData } from '../../policy/index.ts';
import { PermissionAttributesError, isPermissionError } from '../error/index.ts';
import type { IPermissionEvaluator, PermissionEvaluationContext } from '../evaluator/index.ts';
import type {
    RecordEvaluationContext,
    RecordTarget,
    RecordUpdateEvaluationContext,
} from './types.ts';

function describeName(name: string | string[]): string {
    return Array.isArray(name) ? name.join(', ') : name;
}

/**
 * An IPolicyData that is not this package's PolicyData (another
 * implementation, or a second copy of the package). Spreading one as a record
 * would keep only its internal fields and drop every key it carries.
 */
function isPolicyDataLike(input: unknown): boolean {
    return isObject(input) &&
        typeof input.has === 'function' &&
        typeof input.get === 'function' &&
        typeof input.clone === 'function';
}

/**
 * A fresh policy data bag for one record: the caller's data is cloned, never
 * written to, so one bag can be reused across records.
 */
function buildRecordData(name: string | string[], target: RecordTarget): PolicyData {
    if (typeof target.realm === 'undefined') {
        throw new Error(`The record realm for permission ${describeName(name)} is undefined.`);
    }

    let data : PolicyData;

    if (target.data instanceof PolicyData) {
        data = target.data.clone();
    } else if (isPolicyDataLike(target.data)) {
        throw new Error(
            `The policy data for permission ${describeName(name)} must be a PolicyData instance of this package or a plain record.`,
        );
    } else {
        data = new PolicyData({ ...(target.data || {}) });
    }

    if (data.has(BuiltInPolicyType.REALM_MATCH)) {
        throw new Error(`The policy data for permission ${describeName(name)} must not carry ${BuiltInPolicyType.REALM_MATCH}.`);
    }

    if (target.realm !== false) {
        data.set(BuiltInPolicyType.REALM_MATCH, target.realm);
    }

    if (data.has(BuiltInPolicyType.CLIENT_MATCH)) {
        throw new Error(`The policy data for permission ${describeName(name)} must not carry ${BuiltInPolicyType.CLIENT_MATCH}.`);
    }

    if (typeof target.client !== 'undefined') {
        data.set(BuiltInPolicyType.CLIENT_MATCH, target.client);
    }

    return data;
}

function buildEvaluationContext(ctx: RecordEvaluationContext): PermissionEvaluationContext {
    return {
        name: ctx.name,
        realmId: ctx.realmId,
        clientId: ctx.clientId,
        data: buildRecordData(ctx.name, ctx),
        options: ctx.options,
    };
}

type Evaluate = (ctx: PermissionEvaluationContext) => Promise<void>;

/**
 * The attribute names a refused evaluation judged, which an attribute names
 * policy withholds although the actor reaches the record: the record passes
 * once no name is judged, and each name is then judged on its own. Empty when
 * each one passes, by a different rule. Undefined when no name was judged, one
 * is malformed, or the record is out of reach whatever the names.
 */
async function readWithheldAttributeNames(evaluate: Evaluate, ctx: PermissionEvaluationContext): Promise<string[] | undefined> {
    const data = ctx.data ?? new PolicyData();

    let names: unknown;

    if (data.has(BuiltInPolicyType.ATTRIBUTE_NAMES)) {
        names = data.get(BuiltInPolicyType.ATTRIBUTE_NAMES);
    } else if (data.has(BuiltInPolicyType.ATTRIBUTES)) {
        const attributes: unknown = data.get(BuiltInPolicyType.ATTRIBUTES);

        names = isObject(attributes) ? Object.keys(flattenObject(attributes)) : [];
    }

    if (!Array.isArray(names) || names.length === 0) {
        return undefined;
    }

    const malformed = names.some((name) => typeof name !== 'string');

    if (malformed) {
        return undefined;
    }

    const judge = (list: string[]) => {
        const next = data.clone();

        next.set(BuiltInPolicyType.ATTRIBUTE_NAMES, list);

        return asPredicate(() => evaluate({ ...ctx, data: next }));
    };

    if (!await judge([])) {
        return undefined;
    }

    const withheld: string[] = [];

    for (const name of names) {
        if (!await judge([name])) {
            withheld.push(name);
        }
    }

    return withheld;
}

/**
 * Run a record evaluation. Names are judged one by one: when all of them are
 * refused together but each passes on its own (a different policy or grant
 * allows each), the record passes. A refusal caused by an attribute names
 * policy alone is raised as a {@link PermissionAttributesError} naming the
 * withheld attributes.
 */
async function evaluateOrExplain(evaluate: Evaluate, ctx: PermissionEvaluationContext): Promise<void> {
    try {
        await evaluate(ctx);
    } catch (error) {
        if (!isPermissionError(error)) {
            throw error;
        }

        const names = await readWithheldAttributeNames(evaluate, ctx);

        if (!names) {
            throw error;
        }

        if (names.length === 0) {
            return;
        }

        throw new PermissionAttributesError(names, {
            message: error.message,
            code: error.code,
            issues: error.issues,
        });
    }
}

/**
 * Throws a permission error unless `name` passes for the record: each grant's
 * `realm_scope` is matched against the record's realm and its policies are
 * evaluated against the record. An array of names must ALL pass, like
 * `evaluate()`.
 */
export async function evaluateRecord(
    evaluator: IPermissionEvaluator,
    ctx: RecordEvaluationContext,
): Promise<void> {
    await evaluateOrExplain((input) => evaluator.evaluate(input), buildEvaluationContext(ctx));
}

/** {@link evaluateRecord} where ANY of the names suffices, like `evaluateOneOf()`. */
export async function evaluateRecordOneOf(
    evaluator: IPermissionEvaluator,
    ctx: RecordEvaluationContext,
): Promise<void> {
    await evaluateOrExplain((input) => evaluator.evaluateOneOf(input), buildEvaluationContext(ctx));
}

async function asPredicate(fn: () => Promise<void>): Promise<boolean> {
    try {
        await fn();

        return true;
    } catch (error) {
        if (isPermissionError(error)) {
            return false;
        }

        throw error;
    }
}

/**
 * {@link evaluateRecord} as a predicate, with one evaluation: it judges the
 * names together, never one by one, so several names no single rule allows read
 * as `false`. Only a permission error reads as `false`; anything else
 * propagates, so a failure on the authorization path never turns into a quiet
 * "not authorized".
 */
export async function reachesRecord(
    evaluator: IPermissionEvaluator,
    ctx: RecordEvaluationContext,
): Promise<boolean> {
    return asPredicate(() => evaluator.evaluate(buildEvaluationContext(ctx)));
}

/** {@link evaluateRecordOneOf} as a predicate, like {@link reachesRecord}. */
export async function reachesRecordOneOf(
    evaluator: IPermissionEvaluator,
    ctx: RecordEvaluationContext,
): Promise<boolean> {
    return asPredicate(() => evaluator.evaluateOneOf(buildEvaluationContext(ctx)));
}

/**
 * An update passes only when `name` passes for BOTH the stored row (the actor
 * may only change a row it can already reach) and the updated row (the row
 * must stay in reach afterwards). Evaluating the updated row alone lets an
 * update move a row INTO reach.
 */
export async function evaluateRecordUpdate(
    evaluator: IPermissionEvaluator,
    ctx: RecordUpdateEvaluationContext,
): Promise<void> {
    await evaluateRecord(evaluator, {
        realm: ctx.current.realm,
        data: ctx.current.data,
        client: ctx.current.client,
        name: ctx.name,
        realmId: ctx.realmId,
        clientId: ctx.clientId,
        options: ctx.options,
    });
    await evaluateRecord(evaluator, {
        realm: ctx.next.realm,
        data: ctx.next.data,
        client: ctx.next.client,
        name: ctx.name,
        realmId: ctx.realmId,
        clientId: ctx.clientId,
        options: ctx.options,
    });
}

/**
 * The value without the attribute of that name, copied along the way: the
 * value given is left as it is, what the name does not touch is shared.
 *
 * A name is a flattened key path, and a key may hold a dot itself: every
 * path that reads as the name is removed (`profile.private.note` is the key
 * `note` below `profile.private`, and the key `private.note` below
 * `profile`).
 */
function withoutAttribute<T>(value: T, name: string): T {
    if (Array.isArray(value)) {
        return value.map((item) => withoutAttribute(item, name)) as T;
    }

    if (!isObject(value)) {
        return value;
    }

    let copy: Record<string, any> | undefined;

    for (const [key, item] of Object.entries(value)) {
        if (key === name) {
            // an entity instance stays one
            copy ??= Object.assign(Object.create(Object.getPrototypeOf(value)), value);

            Reflect.deleteProperty(copy!, key);
        } else if (name.startsWith(`${key}.`)) {
            const next: unknown = withoutAttribute(item, name.substring(key.length + 1));

            if (next !== item) {
                copy ??= Object.assign(Object.create(Object.getPrototypeOf(value)), value);

                copy![key] = next;
            }
        }
    }

    return (copy ?? value) as T;
}

/**
 * A copy of the record without the attributes of those names (flattened key
 * paths, as a {@link PermissionAttributesError} names the ones withheld
 * from an actor). The record given is never changed: a repository may hand
 * out the object it caches. What no name touches is shared with it.
 */
export function omitRecordAttributes<T extends object>(record: T, names: string[]): T {
    let output = record;

    for (const name of names) {
        output = withoutAttribute(output, name);
    }

    return output;
}
