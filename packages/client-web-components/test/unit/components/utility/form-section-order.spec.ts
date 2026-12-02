/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { resolveFormSectionOrder } from '../../../../src/index.ts';

const BUILT_IN = ['general', 'status'] as const;

describe('resolveFormSectionOrder', () => {
    it('should render the built-in sections in their order, the submit button last', () => {
        expect(resolveFormSectionOrder(undefined, BUILT_IN, () => false)).toEqual(['general', 'status', 'submit']);
    });

    it('should follow the given order and leave out what it omits', () => {
        expect(resolveFormSectionOrder(['status', 'submit', 'general'], BUILT_IN, () => false)).toEqual(['status', 'submit', 'general']);
        expect(resolveFormSectionOrder(['general'], BUILT_IN, () => false)).toEqual(['general', 'submit']);
    });

    it('should place a custom section that has a slot, and drop one that has none', () => {
        const hasSlot = (key: string) => key === 'password';

        expect(resolveFormSectionOrder(['general', 'submit', 'password', 'typo'], BUILT_IN, hasSlot))
            .toEqual(['general', 'submit', 'password']);
    });

    it('should list a key once', () => {
        expect(resolveFormSectionOrder(['general', 'general', 'submit', 'submit'], BUILT_IN, () => false)).toEqual(['general', 'submit']);
    });
});
