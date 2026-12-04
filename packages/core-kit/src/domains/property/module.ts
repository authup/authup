/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    PropertyDefinition,
    PropertyGroupDefinition,
    PropertyRegistry,
} from './types.ts';

export function defineProperties<R extends PropertyRegistry>(registry: R) : R {
    return registry;
}

export function defineGroup<M extends Record<string, PropertyDefinition>>(members: M) : PropertyGroupDefinition<M> {
    return { members };
}

function isGroup(input: PropertyDefinition | PropertyGroupDefinition) : input is PropertyGroupDefinition {
    return 'members' in input;
}

function toWireName(group: string, member: string) : string {
    return `${group}${member.charAt(0).toUpperCase()}${member.slice(1)}`;
}

/**
 * Every property of a registry under its flat wire name.
 */
export function flattenProperties(registry: PropertyRegistry) : Record<string, PropertyDefinition> {
    const output : Record<string, PropertyDefinition> = {};

    for (const [key, entry] of Object.entries(registry)) {
        if (isGroup(entry)) {
            for (const [member, definition] of Object.entries(entry.members)) {
                output[toWireName(key, member)] = definition;
            }
        } else {
            output[key] = entry;
        }
    }

    return output;
}

export function getPropertyNames(registry: PropertyRegistry) : string[] {
    return Object.keys(flattenProperties(registry));
}

/**
 * The members of a group as an entity carries them, keyed by member.
 */
export function readPropertyGroup(
    entity: Record<string, unknown>,
    registry: PropertyRegistry,
    group: string,
) : Record<string, unknown> {
    const entry = registry[group];
    const output : Record<string, unknown> = {};

    if (!entry || !isGroup(entry)) {
        return output;
    }

    for (const member of Object.keys(entry.members)) {
        const name = toWireName(group, member);

        if (Object.prototype.hasOwnProperty.call(entity, name)) {
            output[member] = entity[name];
        }
    }

    return output;
}

/**
 * The wire fields of a group's member values, for a write.
 */
export function writePropertyGroup(
    registry: PropertyRegistry,
    group: string,
    values: Record<string, unknown>,
) : Record<string, unknown> {
    const entry = registry[group];
    const output : Record<string, unknown> = {};

    if (!entry || !isGroup(entry)) {
        return output;
    }

    for (const [member, value] of Object.entries(values)) {
        if (Object.prototype.hasOwnProperty.call(entry.members, member)) {
            output[toWireName(group, member)] = value;
        }
    }

    return output;
}
