/*
 * Copyright (c) 2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EntityType } from '@authup/core-kit';
import { defineEntityCollectionComponent } from '../../utility/index.ts';

export const AIdentityProviders = defineEntityCollectionComponent(`${EntityType.IDENTITY_PROVIDER}`);

export default AIdentityProviders;
