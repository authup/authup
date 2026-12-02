/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ComponentDefaultValues } from '@vuecs/core';

/** The title and hint beside the fields (`aside`), or above them (`stacked`). */
export type FormSectionLayout = 'aside' | 'stacked';

/** The field columns a section uses when it has room for them. */
export type FormSectionColumns = 1 | 2;

export type FormSectionDefaults = {
    layout: FormSectionLayout,
    columns: FormSectionColumns,
};

declare module '@vuecs/core' {
    interface ComponentDefaults {
        formSection?: ComponentDefaultValues<FormSectionDefaults>;
    }
}
