/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Event } from './entity.ts';

export type EventReference = {
    id: string,
    eventId: string,
    refType: string,
    refId: string,
    event?: Event,
};
