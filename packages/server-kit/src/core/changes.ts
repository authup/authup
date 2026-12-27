/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isObject } from '@authup/kit';
import { isEqual } from 'smob';

function isRecord(input: unknown): input is Record<string, any> {
    return isObject(input) && !(input instanceof Date);
}

function collectLeafNames(value: unknown, path: string, output: Set<string>): void {
    const keys = isRecord(value) ? Object.keys(value) : [];

    if (keys.length === 0) {
        output.add(path);

        return;
    }

    for (const key of keys) {
        collectLeafNames((value as Record<string, any>)[key], `${path}.${key}`, output);
    }
}

function collectChanges(current: unknown, next: unknown, path: string, output: Set<string>): void {
    if (isRecord(current) && isRecord(next)) {
        for (const key of new Set([...Object.keys(current), ...Object.keys(next)])) {
            collectChanges(current[key], next[key], `${path}.${key}`, output);
        }

        return;
    }

    if (isEqual(current, next)) {
        return;
    }

    for (const value of [current, next]) {
        if (typeof value !== 'undefined') {
            collectLeafNames(value, path, output);
        }
    }
}

/**
 * The row a foreign key loaded next to itself (`path` of `pathId`): the
 * key is the field an update writes, and is judged by its own name.
 */
function isLoadedRelation(row: Record<string, any>, key: string): boolean {
    const value = row[key];

    return value === null ||
        typeof value === 'undefined' ||
        (isRecord(value) && !!value.id && value.id === row[`${key}Id`]);
}

/**
 * The names of the attributes that differ between a stored row and its
 * update, as flattened key paths. A value the stored row did not load counts
 * as changed.
 */
export function readChangedAttributeNames(current: Record<string, any>, next: Record<string, any>): string[] {
    const output = new Set<string>();

    for (const key of new Set([...Object.keys(current), ...Object.keys(next)])) {
        const isRelation = (isRecord(current[key]) || isRecord(next[key])) &&
            isLoadedRelation(current, key) &&
            isLoadedRelation(next, key);

        if (!isRelation) {
            collectChanges(current[key], next[key], key, output);
        }
    }

    return [...output];
}
