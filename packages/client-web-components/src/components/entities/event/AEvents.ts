/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EntityType } from '@authup/core-kit';
import { defineEntityCollectionComponent } from '../../utility/index.ts';

export const AEvents = defineEntityCollectionComponent(`${EntityType.EVENT}`);

export default AEvents;
