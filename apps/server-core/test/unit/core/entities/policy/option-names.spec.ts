/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { PolicyDefaultValidators } from '@authup/access';
import { POLICY_OPTION_NAMES } from '../../../../../src/core/entities/policy/constants.ts';

describe('core/entities/policy/constants', () => {
    it('should name every option a built-in policy type declares', () => {
        const names = new Set<string>();

        for (const validator of Object.values(PolicyDefaultValidators)) {
            const { items } = validator as unknown as { items: { path?: string }[] };

            for (const item of items) {
                if (item.path && item.path !== 'invert' && item.path !== 'children') {
                    names.add(item.path);
                }
            }
        }

        expect([...POLICY_OPTION_NAMES]).toEqual([...names].sort());
    });
});
