/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ZodType, z } from 'zod';

/**
 * How a property with a deployment-wide counterpart resolves: `narrow` lets
 * the entity only switch off what the deployment allows.
 */
export type PropertyFallback = 'narrow';

export type PropertyDefinition<T extends ZodType = ZodType> = {
    schema: T,
    description?: string,
    fallback?: PropertyFallback,
};

export type PropertyGroupDefinition<
    M extends Record<string, PropertyDefinition> = Record<string, PropertyDefinition>,
> = {
    members: M,
};

export type PropertyRegistry = Record<string, PropertyDefinition | PropertyGroupDefinition>;

type Members<R extends PropertyRegistry, G extends keyof R> = R[G] extends PropertyGroupDefinition<infer M> ? M : never;

type SingleKeys<R extends PropertyRegistry> = {
    [K in keyof R & string]: R[K] extends PropertyDefinition ? K : never
}[keyof R & string];

type GroupKeys<R extends PropertyRegistry> = {
    [K in keyof R & string]: R[K] extends PropertyGroupDefinition ? K : never
}[keyof R & string];

/**
 * The values of a group, keyed by member, for a component working on the
 * group alone.
 */
export type PropertyGroup<R extends PropertyRegistry, G extends GroupKeys<R>> = {
    [K in keyof Members<R, G>]?: z.infer<Members<R, G>[K]['schema']>
};

type GroupWireValues<R extends PropertyRegistry, G extends GroupKeys<R>> = {
    [K in keyof Members<R, G> & string as `${G}${Capitalize<K>}`]?: z.infer<Members<R, G>[K]['schema']>
};

type UnionToIntersection<U> = (U extends unknown ? (input: U) => void : never) extends (input: infer I) => void ? I : never;

/**
 * The flat wire fields of a registry: a single property under its name, a
 * group member as group + capitalized member (`smtp.host` -> `smtpHost`).
 */
export type PropertyValues<R extends PropertyRegistry> = {
    [K in SingleKeys<R>]?: R[K] extends PropertyDefinition<infer T> ? z.infer<T> : never
} & UnionToIntersection<{ [G in GroupKeys<R>]: GroupWireValues<R, G> }[GroupKeys<R>]>;
