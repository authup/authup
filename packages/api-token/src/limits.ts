/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isDeepStrictEqual } from 'node:util';
import type { Grant } from '@authup/access';
import { ValidationError } from '@authup/errors';

/*
 * The evaluator of a token is built on every request made with it, which takes
 * about 0.1 ms a grant or policy. At these limits that is 20 ms for many plain
 * grants and about 150 ms for the worst mix.
 */

/** authup defines about 80 permissions, an app of its own fewer: room for both and some narrowed twice. */
export const GRANTS_MAX_COUNT = 200;

/** All names, texts and other values, about their length as JSON: 250 characters for each of 200 grants. */
export const GRANTS_MAX_SIZE = 50_000;

/** Lists and objects inside each other: a composite in a composite takes two, so about 14 of them. */
export const GRANTS_MAX_DEPTH = 32;

/** Reads each value at most once and stops at the first limit, so a cycle ends too. */
export function assertGrantLimits(grants: unknown[]) : void {
    if (grants.length > GRANTS_MAX_COUNT) {
        throw new ValidationError(`An API token takes at most ${GRANTS_MAX_COUNT} grants.`);
    }

    let size = 0;

    const visit = (value: unknown, depth: number) : void => {
        if (depth > GRANTS_MAX_DEPTH) {
            throw new ValidationError(`The grants of an API token may be nested ${GRANTS_MAX_DEPTH} levels deep at most.`);
        }

        const isContainer = typeof value === 'object' && value !== null;

        size += isContainer ? 2 : String(value).length;

        if (size > GRANTS_MAX_SIZE) {
            throw new ValidationError(`The grants of an API token may take ${GRANTS_MAX_SIZE} characters at most.`);
        }

        if (isContainer) {
            for (const [key, child] of Object.entries(value)) {
                size += key.length;
                visit(child, depth + 1);
            }
        }
    };

    visit(grants, 0);
}

function hasPattern(value: unknown) : boolean {
    return typeof value === 'object' && value !== null &&
        Object.entries(value).some(([key, child]) => key === '$regex' || hasPattern(child));
}

/**
 * A pattern can take exponential time on the text of a record. One the creator
 * is already bound by adds no such risk; any other is refused. All normalized.
 */
export function assertNoForeignPattern(grants: Grant[], held: Grant[]) : void {
    const known = held.flatMap((grant) => grant.policies!).filter((policy) => hasPattern(policy));
    const isForeign = grants.flatMap((grant) => grant.policies!)
        .some((policy) => hasPattern(policy) && known.every((other) => !isDeepStrictEqual(other, policy)));

    if (isForeign) {
        throw new ValidationError('A policy with $regex can only be given to an API token as its creator holds it.');
    }
}
