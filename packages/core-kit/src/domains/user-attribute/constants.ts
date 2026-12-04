/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * The user properties stored as attribute rows (`kind = 'internal'`): the
 * fields `locale` and `colorMode`, served as the `locale` / `color_mode`
 * claims. They are written through the user; a custom attribute row of
 * the same name is refused.
 */
export enum UserAttributeName {
    LOCALE = 'locale',
    COLOR_MODE = 'colorMode',
}
