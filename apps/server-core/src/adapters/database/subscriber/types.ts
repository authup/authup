/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityType } from '@authup/core-kit';
import type { DomainEventDestinations, IDomainEventPublisher } from '@authup/server-kit';
import type { ObjectLiteral } from 'typeorm';

export type EntitySubscriberContext<T extends ObjectLiteral> = {
    type: `${EntityType}`,
    // eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
    target: Function,
    destinations: (data: T) => DomainEventDestinations,
    publisher?: IDomainEventPublisher,
    /**
     * The payload shape of a stored row, when it differs from it (an
     * attribute row is stored encoded). Runs on a copy.
     */
    present?: (data: T) => T,
    /**
     * Publish the target's columns and relations only. A key the repository
     * stores elsewhere (an attribute store's properties, the identity
     * provider secrets among them) rides the saved object into the hook.
     */
    columnsOnly?: boolean,
};
