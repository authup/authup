/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Slots } from 'vue';

/** The reserved section key that places a form's submit button. */
export const FORM_SECTION_SUBMIT = 'submit';

/**
 * The keys a form renders, in order: the given ones (a built-in section,
 * the submit button, or a custom section with a slot), else every built-in
 * section. Without the submit key the button renders last. A key without a
 * section or a slot is dropped, so a typo leaves no empty gap.
 */
export function resolveFormSectionOrder(
    sections: readonly string[] | undefined,
    builtIn: readonly string[],
    hasSlot: (key: string) => boolean,
) : string[] {
    const output : string[] = [];

    for (const key of sections ?? builtIn) {
        const known = builtIn.includes(key) || key === FORM_SECTION_SUBMIT || hasSlot(key);

        if (known && !output.includes(key)) {
            output.push(key);
        }
    }

    if (!output.includes(FORM_SECTION_SUBMIT)) {
        output.push(FORM_SECTION_SUBMIT);
    }

    return output;
}

/**
 * The section keys a form renders, from its `sections` prop and its
 * `section-<key>` slots. A function the template calls on every render,
 * not a computed: slots are not reactive, so a cached order would miss a
 * slot a host adds later.
 */
export function useFormSectionOrder(
    sections: () => readonly string[] | undefined,
    builtIn: readonly string[],
    slots: Slots,
) : { order: () => string[], isCustom: (key: string) => boolean } {
    return {
        order: () => resolveFormSectionOrder(sections(), builtIn, (key) => !!slots[`section-${key}`]),
        // neither a built-in section nor the submit button: a host's `section-<key>` slot
        isCustom: (key) => key !== FORM_SECTION_SUBMIT && !builtIn.includes(key),
    };
}
