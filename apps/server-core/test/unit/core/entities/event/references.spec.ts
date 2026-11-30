/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EntityType } from '@authup/core-kit';
import { getMetadataArgsStorage } from 'typeorm';
import { describe, expect, it } from 'vitest';
import * as domains from '../../../../../src/adapters/database/domains/index.ts';
import {
    EVENT_REFERENCE_EXCLUDED_KEYS,
    EVENT_REFERENCE_EXCLUDED_TYPE_KEYS,
    EVENT_REFERENCE_KEYS,
    buildEventReferences,
} from '../../../../../src/core/entities/event/references.ts';

describe('buildEventReferences', () => {
    it('a junction row references itself and both sides', () => {
        expect(buildEventReferences('userRole', 'j1', {
            id: 'j1', 
            userId: 'u1', 
            roleId: 'r1', 
        })).toEqual([
            { refType: 'userRole', refId: 'j1' },
            { refType: 'user', refId: 'u1' },
            { refType: 'role', refId: 'r1' },
        ]);
    });

    it('a delete reads the previous row', () => {
        const references = buildEventReferences('userRole', 'j1', undefined, {
            id: 'j1', 
            userId: 'u1', 
            roleId: 'r1', 
        });

        expect(references).toContainEqual({ refType: 'user', refId: 'u1' });
        expect(references).toContainEqual({ refType: 'role', refId: 'r1' });
    });

    it('a null foreign key adds nothing', () => {
        expect(buildEventReferences('session', 's1', {
            id: 's1', 
            userId: null, 
            clientId: 'c1', 
        })).toEqual([
            { refType: 'session', refId: 's1' },
            { refType: 'client', refId: 'c1' },
        ]);
    });

    it('pairs are deduplicated', () => {
        expect(buildEventReferences('userRole', 'u1', { userId: 'u1', roleId: 'r1' })).toEqual([
            { refType: 'userRole', refId: 'u1' },
            { refType: 'user', refId: 'u1' },
            { refType: 'role', refId: 'r1' },
        ]);
        expect(buildEventReferences('userRole', 'j1', { userId: 'u1', roleId: 'r1' }, { userId: 'u1' })).toHaveLength(3);
    });

    it('a type without a map references itself only', () => {
        expect(buildEventReferences('role', 'r1', { id: 'r1', clientId: 'c1' })).toEqual([
            { refType: 'role', refId: 'r1' },
        ]);
    });

    it('every foreign key to an entity type is mapped or excluded', () => {
        const storage = getMetadataArgsStorage();
        const classes = new Map<unknown, string>();

        for (const type of Object.values(EntityType)) {
            const name = `${type.charAt(0).toUpperCase()}${type.slice(1)}Entity`;
            const target = (domains as Record<string, unknown>)[name];

            if (target) {
                classes.set(target, type);
            }
        }

        const skipped = new Set<string>([EntityType.REALM, EntityType.EVENT, EntityType.EVENT_REFERENCE]);
        const missing : string[] = [];
        let checked = 0;

        for (const [target, type] of classes) {
            if (type === EntityType.EVENT || type === EntityType.EVENT_REFERENCE) {
                continue;
            }

            for (const relation of storage.relations) {
                if (relation.target !== target || relation.relationType !== 'many-to-one') {
                    continue;
                }

                const relationTarget = (relation.type as () => unknown)();
                const targetType = classes.get(relationTarget);

                if (!targetType || skipped.has(targetType)) {
                    continue;
                }

                const join = storage.joinColumns.find((j) => j.target === target && j.propertyName === relation.propertyName);
                const column = storage.columns.find((c) => c.target === target && c.options.name === join?.name);
                const key = column?.propertyName;

                expect(key, `${type}.${relation.propertyName} has no column`).toBeDefined();
                checked += 1;

                const mapped = EVENT_REFERENCE_KEYS[type as `${EntityType}`]?.[key as string];
                const excluded = EVENT_REFERENCE_EXCLUDED_KEYS.has(key as string) ||
                    EVENT_REFERENCE_EXCLUDED_TYPE_KEYS[type as `${EntityType}`]?.includes(key as string);

                if (mapped) {
                    expect(mapped, `${type}.${key}`).toEqual(targetType);
                } else if (!excluded) {
                    missing.push(`${type}.${key} -> ${targetType}`);
                }
            }
        }

        expect(checked).toBeGreaterThan(30);
        expect(missing).toEqual([]);
    });

    it('no key is both mapped and excluded', () => {
        for (const [type, keys] of Object.entries(EVENT_REFERENCE_KEYS)) {
            for (const key of Object.keys(keys)) {
                expect(EVENT_REFERENCE_EXCLUDED_KEYS.has(key), `${type}.${key}`).toBe(false);
                expect(EVENT_REFERENCE_EXCLUDED_TYPE_KEYS[type as `${EntityType}`] ?? [], `${type}.${key}`).not.toContain(key);
            }
        }
    });
});
