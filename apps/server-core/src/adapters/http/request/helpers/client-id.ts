/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { useRequestQuery } from '@routup/basic/query';
import type { IAppEvent } from 'routup';

/**
 * The owning client a name key of a permission, role or policy addresses
 * (`?clientId=`). Without it a name addresses the clientless row.
 */
export function getRequestOwnerClientID(event: IAppEvent): string | undefined {
    const value = useRequestQuery(event, 'clientId');

    if (typeof value !== 'string' || value.length === 0) {
        return undefined;
    }

    return value;
}
