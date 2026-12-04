/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { UserAttribute } from '@authup/core-kit';
import type { DomainEventPublishContext, IDomainEventPublisher } from '@authup/server-kit';
import type { InsertEvent, UpdateEvent } from 'typeorm';
import { describe, expect, it } from 'vitest';
import { UserAttributeSubscriber } from '../../../../src/adapters/database/domains/user-attribute/subscriber.ts';

function createPublisherSpy() {
    const calls : DomainEventPublishContext[] = [];

    const publisher : IDomainEventPublisher = {
        async publish(ctx) {
            calls.push(ctx);
        },
        async safePublish(ctx) {
            calls.push(ctx);
        },
    };

    return { calls, publisher };
}

function buildRow(valueType: string, value: string): UserAttribute {
    return {
        id: randomUUID(),
        name: 'team',
        kind: 'custom',
        valueType,
        value,
        userId: randomUUID(),
        realmId: randomUUID(),
    } as UserAttribute;
}

describe('UserAttributeSubscriber', () => {
    it('publishes the decoded value, not the stored text', async () => {
        const { calls, publisher } = createPublisherSpy();
        const subscriber = new UserAttributeSubscriber();

        subscriber.setPublisher(publisher);

        const row = buildRow('json', '["dev","ops"]');

        await subscriber.afterInsert({ entity: row } as unknown as InsertEvent<UserAttribute>);

        expect(calls).toHaveLength(1);
        expect(calls[0].content.data.value).toEqual(['dev', 'ops']);
        // the saved row itself is left as it was stored
        expect(row.value).toEqual('["dev","ops"]');
    });

    it('decodes the previous payload of an update', async () => {
        const { calls, publisher } = createPublisherSpy();
        const subscriber = new UserAttributeSubscriber();

        subscriber.setPublisher(publisher);

        await subscriber.afterUpdate({
            entity: buildRow('number', '42'),
            databaseEntity: buildRow('boolean', 'true'),
        } as unknown as UpdateEvent<UserAttribute>);

        expect(calls[0].content.data.value).toBe(42);
        expect(calls[0].dataPrevious?.value).toBe(true);
    });
});
