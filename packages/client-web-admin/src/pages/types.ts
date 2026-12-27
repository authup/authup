/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Path } from '@authup/core-kit';
import type { RecordHeading, RecordNamed } from '../composables/index.ts';

export type ShellRecord = RecordNamed & {
    id: string,
    /** `null` on a global record. */
    realmId?: string | null,
    /**
     * The folder the record is filed under, when its read includes the
     * relation; the full path on a record that is a folder itself.
     */
    path?: Pick<Path, 'id' | 'path'> | string | null,
};

export type ShellRecordLoadFn = (id: string) => Promise<ShellRecord>;

export type ShellRecordHeadingFn = (record: ShellRecord) => RecordHeading;
