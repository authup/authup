/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

export type GeneratedFieldKind = 'string' | 'number' | 'integer' | 'boolean' | 'enum' | 'stringList' | 'json';

/**
 * One option of a policy type, as the generated form renders it.
 */
export type GeneratedField = {
    key: string,
    kind: GeneratedFieldKind,
    required: boolean,
    label: string,
    hint?: string,
    /** The allowed values of an `enum` field. */
    values?: string[],
    /** The bounds of a `string` field. */
    minLength?: number,
    maxLength?: number,
    pattern?: string,
    /** The bounds of a `number` or `integer` field. */
    minimum?: number,
    maximum?: number,
    exclusiveMinimum?: number,
    exclusiveMaximum?: number,
    /** The fewest items of a `stringList` field. */
    minItems?: number,
    /** The shortest item of a `stringList` field. */
    itemMinLength?: number,
    /** The longest item of a `stringList` field. */
    itemMaxLength?: number,
};
