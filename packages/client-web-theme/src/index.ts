/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 *
 * Released together with the other @authup packages, at one version.
 */

import { defineTheme, extend } from '@vuecs/core';

// `ThemeElements` in @vuecs/core is empty until a component package's module
// augmentation loads; these imports pull in the declarations for the element
// keys styled below, so they type-check in every consumer compiling this file.
import type {} from '@vuecs/button';
import type {} from '@vuecs/elements';
import type {} from '@vuecs/navigation';
import type {} from '@vuecs/table';
import type {} from '@vuecs/table-card';

/**
 * App-level theme. Layers authup app-specific concerns (Bootstrap-compat
 * class shims, heading scale, brand tokens) on top of the kit theme.
 *
 * Consumers register both themes — order matters: the kit-level theme
 * first so its element class strings are the baseline, then the app
 * theme so its overrides win:
 *
 *     import clientWebComponentsTheme from '@authup/client-web-components-theme';
 *     import clientWebTheme from '@authup/client-web-theme';
 *
 *     app.use(vuecs, {
 *         themes: [clientWebComponentsTheme(), clientWebTheme()],
 *     });
 *
 * The split lets host apps without the Bootstrap-compat needs (e.g. a
 * future fresh app built fully on `<VCButton>` / `<VCAlert>`) register
 * only the kit theme and skip the compat layer.
 *
 * Reskinning (palette swap, dark mode) is handled by redefining
 * `--vc-color-*` variables — `setColorPalette()` from
 * `@vuecs/theme-tailwind` or toggling `.dark` on `<html>` works without
 * any theme configuration here.
 */
export default function clientWebTheme() {
    return defineTheme({
        elements: {
            /*
             * theme-tailwind's button root sets only
             * `disabled:cursor-not-allowed`, leaving the enabled button
             * with the default cursor. Append `cursor-pointer` so enabled
             * buttons get the pointer affordance; the `disabled:` variant
             * keeps priority on disabled buttons via its higher
             * pseudo-class specificity (same pattern theme-tailwind already
             * uses for the switch element). `extend()` appends to the
             * resolved class string instead of replacing it, so the full
             * upstream root (sizes, colors, focus ring) is preserved.
             */
            button: { classes: { root: extend('cursor-pointer') } },

            /*
             * Strip the baked `text-left` from theme-tailwind's
             * `tableHeadCell.classes.root` (default:
             * `"px-3 text-left font-medium"`).
             *
             * Without this override, a consumer-side
             * `headerClass: 'text-center'` on a `TableColumn` loses to
             * the theme's `text-left` on CSS source-order, so authup's
             * entity index pages would have to use Tailwind v4's
             * `!important` suffix (`'text-center!'`) just to override.
             * Centralising the strip here means the call sites stay
             * clean — `headerClass: 'text-center'` works as written
             * — and the single fix point makes future theme-tailwind
             * changes easy to absorb.
             *
             * Authup's entity tables always specify alignment per
             * column, so removing the default doesn't visually
             * regress anything; columns without an explicit alignment
             * would fall through to the browser default for `<th>`
             * (`text-align: center`), which is fine for the rare
             * unspecified case.
             */
            tableHeadCell: { classes: { root: 'px-3 font-medium' } },

            /*
             * A table card's columns take no per-column class (the
             * `@vuecs/assignments` list and assign dialog build them), so
             * its headings get back the left alignment stripped above and
             * line up with their left-aligned cells.
             */
            tableCard: { classes: { root: extend('[&_th]:text-left') } },

            /*
             * Restore the breadcrumb LAYOUT, which theme-tailwind 6.4.1
             * does not supply.
             *
             * Every other `@vuecs/navigation` element gets its layout from
             * theme-tailwind as utilities (`navItems` resolves to
             * `flex list-none flex-col p-0 m-0`, `navLink` to
             * `flex items-center gap-2`), so no consumer imports
             * `@vuecs/navigation/dist/style.css`. The breadcrumb entry is
             * the exception: it declares colour and typography only
             * (`breadcrumb.classes.list` and `breadcrumbItem.classes.root`
             * are the empty string, and link/page/separator/ellipsis carry
             * no display or gap). The component's own class-name defaults
             * survive the merge, but nothing defines them, so the crumbs
             * render as a plain `<ol>`: `display: block` on the list,
             * `list-item` on each crumb, i.e. one crumb per line with a
             * bullet-less indent instead of `Home > Clients > acme-app`.
             *
             * The values mirror `@vuecs/navigation`'s own stylesheet
             * (.375rem -> gap-1.5 on the list and item, .25rem -> gap-1
             * inside a crumb), so this reproduces the intended look rather
             * than inventing one. Drop the whole block once theme-tailwind
             * ships breadcrumb layout classes.
             */
            breadcrumb: {
                classes: {
                    list: extend('flex flex-wrap items-center gap-1.5 m-0 p-0 list-none'),
                    link: extend('inline-flex items-center gap-1'),
                    page: extend('inline-flex items-center gap-1'),
                    ellipsis: extend('inline-flex items-center justify-center'),
                },
            },
            breadcrumbItem: { classes: { root: extend('inline-flex items-center gap-1.5') } },
            breadcrumbSeparator: { classes: { root: extend('inline-flex items-center select-none') } },

            /*
             * Stat cards sit on the elevated surface like every other card
             * (the dashboard's chart panels, table cards). theme-tailwind
             * paints them `bg-bg`, the page background, so a row of them
             * reads as outlined holes next to the panels. The whole root is
             * restated: a second `bg-*` utility next to `bg-bg` would be
             * decided by CSS source order.
             */
            statCard: { classes: { root: 'gap-1 rounded-lg border border-border bg-bg-elevated p-4 text-fg no-underline' } },
        },
    });
}

