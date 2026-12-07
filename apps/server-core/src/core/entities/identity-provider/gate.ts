/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    IFilter,
    KeyValidationScope,
    KeyValidationVerdict,
    Validator,
} from '@rapiq/core';
import {
    ErrorCode,
    FiltersParseError,
    and,
    ne,
} from '@rapiq/core';
import { IDENTITY_PROVIDER_PROPERTY_NAMES_ALL, PermissionName } from '@authup/core-kit';
import type { ActorContext } from '@authup/server-kit';
import type { FieldReadGate } from '../../query/fields.ts';
import type { QueryDecodeContext } from '../../query/types.ts';
import { IDENTITY_PROVIDER_SECRET_ATTRIBUTES } from '../../identity/provider/constants.ts';

const SETTINGS : readonly string[] = IDENTITY_PROVIDER_PROPERTY_NAMES_ALL;

const verdicts = new WeakMap<ActorContext, Promise<KeyValidationVerdict>>();

async function compileConfigReadGate(actor: ActorContext) : Promise<KeyValidationVerdict> {
    const compiled = await actor.permissionEvaluator.compile({
        name: [
            PermissionName.IDENTITY_PROVIDER_READ,
            PermissionName.IDENTITY_PROVIDER_UPDATE,
            PermissionName.IDENTITY_PROVIDER_DELETE,
        ],
    });

    if (compiled.verdict === 'allow') {
        return true;
    }

    if (compiled.verdict === 'conditional') {
        return and(ne('realmId', null), compiled.condition);
    }

    return false;
}

/**
 * The rows whose settings an actor may read: those the record read would
 * serve it (`IDENTITY_PROVIDER_READ` / `UPDATE` / `DELETE`, realm reach
 * included). A non-expressible or denied compile reads none. Compiled once
 * per actor, since a query asks for every setting it names.
 *
 * The `ne('realmId', null)` guard keeps the condition fail closed on a row
 * whose realm was not fetched (see `secretReadGate` of the client schema).
 */
export async function configReadGate(actor: ActorContext) : Promise<KeyValidationVerdict> {
    let verdict = verdicts.get(actor);

    if (!verdict) {
        verdict = compileConfigReadGate(actor);
        verdicts.set(actor, verdict);
    }

    return verdict;
}

/**
 * A secret is served at the root of a query only: the provider read
 * decrypts it there, a relation path (`include=provider`) would ship the
 * blob.
 */
function secretReadGate(actor: ActorContext, scope: KeyValidationScope) : Promise<KeyValidationVerdict> | false {
    if (scope.path !== '') {
        return false;
    }

    return configReadGate(actor);
}

export function buildConfigReadGates() : Record<string, FieldReadGate> {
    const secrets : readonly string[] = IDENTITY_PROVIDER_SECRET_ATTRIBUTES;

    return Object.fromEntries(IDENTITY_PROVIDER_PROPERTY_NAMES_ALL.map((name) => [
        name,
        secrets.includes(name) ? secretReadGate : configReadGate,
    ]));
}

/**
 * A filter on a setting matches only the rows the actor may read the
 * setting of, and is refused when it may read none: an anonymous filter
 * would otherwise tell which providers hold a value.
 */
export function createConfigFiltersGate() : Validator<QueryDecodeContext | undefined> {
    return async (input: IFilter, context) => {
        const segments = input.field.split('.');
        const name = segments[segments.length - 1];

        if (!context || !context.actor || !SETTINGS.includes(name)) {
            return input;
        }

        const verdict = await configReadGate(context.actor);

        if (verdict === true) {
            return input;
        }

        // a condition reads the provider row, which a relation path is not
        if (!verdict || segments.length > 1) {
            throw new FiltersParseError({
                message: `The key ${input.field} can not be filtered by.`,
                code: ErrorCode.KEY_VALIDATE_REJECTED,
            });
        }

        return and(verdict, input);
    };
}
