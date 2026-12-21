/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 *
 * Released together with the other @authup packages, at one version.
 */

import tailwindTheme, { merge } from '@vuecs/theme-tailwind';
import { defineTheme, extend } from '@vuecs/core';

// `ThemeElements` in @vuecs/core is empty until a component package's module
// augmentation loads; these imports pull in the declarations for the element
// keys styled below, so they type-check in every consumer compiling this file.
import type {} from '@vuecs/button';
import type {} from '@vuecs/forms';
import type {} from '@vuecs/tree';

export { merge };

/**
 * Kit-level theme. Composes `@vuecs/theme-tailwind` with the per-element
 * overrides the components in `@authup/client-web-components` need.
 *
 * Consumers register this side-by-side with any app-level theme (e.g.
 * `@authup/client-web-theme`):
 *
 *     app.use(vuecs, {
 *         themes: [clientWebComponentsTheme(), clientWebTheme()],
 *     });
 *
 * The split keeps app-specific tweaks (heading sizes, the Bootstrap
 * compat layer, brand tokens) out of the kit-level theme so the kit
 * stays portable across host apps.
 */
export default function clientWebComponentsTheme() {
    return defineTheme({
        extends: [tailwindTheme()],
        elements: {
            // Bottom margin between stacked form groups. theme-tailwind's
            // default formGroup root is `flex flex-col gap-1` (gap inside
            // the group); without `mb-3` the entity forms stack flush.
            //
            // `extend()` is load-bearing: vuecs's `applyOverrides` REPLACES
            // by default, so a raw `'mb-3'` would drop `flex flex-col gap-1`
            // and the form-group children render inline.
            formGroup: { classes: { root: extend('mb-3') } },
            // A form's sections are separated by a rule and breathe
            // vertically; the switches of a section read as one list.
            // vuecs leaves both to the theme (structure only in
            // `@vuecs/forms/style.css`).
            formSection: { classes: { root: extend('border-t border-border py-8 first:border-t-0') } },
            // The selected row of a tree reads like the other active controls.
            treeItem: {
                classes: {
                    root: extend([
                        'data-[selected]:bg-primary-600/15 data-[selected]:text-fg data-[selected]:font-semibold',
                        'dark:data-[selected]:bg-primary-600/30 dark:data-[selected]:text-fg',
                    ].join(' ')),
                },
            },
            formSwitchRow: { classes: { row: extend('border-b border-border py-3 last:border-b-0') } },
        },
    });
}

