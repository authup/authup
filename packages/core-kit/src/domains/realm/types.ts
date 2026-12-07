/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RealmAttributeName } from './constants.ts';

/**
 * The effective settings of a realm: its own value where it narrows the
 * deployment, else the deployment value (`GET /realms/:id` -> `meta.features`).
 */
export type RealmFeatures = {
    [K in `${RealmAttributeName}`]: boolean
};
