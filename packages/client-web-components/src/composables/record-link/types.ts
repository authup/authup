/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityType } from '@authup/core-kit';

/**
 * The url of a record's own page, or undefined when the host has none or the
 * viewer may not open it. Read inside a render or a computed, so a resolver
 * backed by reactive permission checks re-resolves when they settle.
 */
export type RecordLinkResolver = (type: `${EntityType}`, id: string) => string | undefined;
