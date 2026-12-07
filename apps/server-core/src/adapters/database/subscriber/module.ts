/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityType } from '@authup/core-kit';
import {
    EntityDefaultEventName,
    buildEntityChannelName,
    buildEntityNamespaceName,
} from '@authup/core-kit';
import type { DomainEventDestinations, IDomainEventPublisher } from '@authup/server-kit';
import type {
    EntityManager,
    EntitySubscriberInterface,
    InsertEvent,
    ObjectLiteral,
    RemoveEvent,
    UpdateEvent,
} from 'typeorm';
import { getMetadataArgsStorage } from 'typeorm';
import type { EntitySubscriberContext } from './types.ts';

export function buildEntityDestinations<T extends ObjectLiteral>(
    type: `${EntityType}`,
    realmIds?: (data: T) => (string | null | undefined)[],
) : (data: T) => DomainEventDestinations {
    return (data) => {
        const destinations : DomainEventDestinations = [
            { channel: (id) => buildEntityChannelName(type, id) },
        ];

        if (realmIds) {
            const items = realmIds(data);
            const seen = new Set<string>();

            for (const realmId of items) {
                if (realmId && !seen.has(realmId)) {
                    seen.add(realmId);
                    destinations.push({
                        channel: (id) => buildEntityChannelName(type, id),
                        namespace: buildEntityNamespaceName(realmId),
                    });
                }
            }
        }

        return destinations;
    };
}

export class EntitySubscriber<T extends ObjectLiteral> implements EntitySubscriberInterface<T> {
    protected ctx : EntitySubscriberContext<T>;

    protected publisher? : IDomainEventPublisher;

    /**
     * `select: false` columns (secrets, password and reset hashes, email)
     * are withheld from every read, so they are withheld from the domain
     * event payload too: `select` governs projection only, and the hook
     * receives the object that was saved, with those columns still set.
     */
    protected hiddenColumns : string[];

    protected storedKeys? : Set<string>;

    constructor(ctx: EntitySubscriberContext<T>) {
        this.ctx = ctx;
        this.publisher = ctx.publisher;

        const storage = getMetadataArgsStorage();

        this.hiddenColumns = storage.columns
            .filter((column) => column.target === ctx.target && column.options.select === false)
            .map((column) => column.propertyName);

        if (ctx.columnsOnly) {
            this.storedKeys = new Set([
                ...storage.columns.filter((column) => column.target === ctx.target),
                ...storage.relations.filter((relation) => relation.target === ctx.target),
            ].map((item) => item.propertyName));
        }
    }

    setPublisher(publisher: IDomainEventPublisher) : void {
        this.publisher = publisher;
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
    listenTo() : Function | string {
        return this.ctx.target;
    }

    async afterInsert(event: InsertEvent<T>): Promise<any> {
        if (!event.entity) {
            return;
        }

        await this.publish(EntityDefaultEventName.CREATED, event.entity, undefined, event.manager);
    }

    async afterUpdate(event: UpdateEvent<T>): Promise<any> {
        if (!event.entity) {
            return;
        }

        await this.publish(EntityDefaultEventName.UPDATED, event.entity as T, event.databaseEntity, event.manager);
    }

    async afterRemove(event: RemoveEvent<T>): Promise<any> {
        // remove() strips the primary key from event.entity before the
        // subscriber runs, so databaseEntity (the pre-removal row) keeps the
        // DELETED payload intact.
        const entity = event.databaseEntity ?? event.entity;

        if (!entity) {
            return;
        }

        await this.publish(EntityDefaultEventName.DELETED, entity, undefined, event.manager);
    }

    /**
     * `transaction` is the hook's `event.manager`: the after* hooks run inside
     * the persist transaction, so a handler that persists rides it (#3539).
     */
    protected async publish(
        event: `${EntityDefaultEventName}`,
        data: T,
        dataPrevious?: T,
        transaction?: EntityManager,
    ) : Promise<void> {
        if (!this.publisher) {
            return;
        }

        data = this.toPayload(data);

        if (dataPrevious) {
            dataPrevious = this.toPayload(dataPrevious);
        }

        await this.publisher.safePublish({
            content: {
                type: this.ctx.type,
                event,
                data,
            },
            destinations: this.ctx.destinations(data),
            ...(dataPrevious ? { dataPrevious } : {}),
            transaction,
        });
    }

    protected toPayload(data: T) : T {
        const output = this.withoutHiddenColumns(data);

        return this.ctx.present ? this.ctx.present({ ...output }) : output;
    }

    protected withoutHiddenColumns(data: T) : T {
        const { storedKeys } = this;

        if (!storedKeys && this.hiddenColumns.length === 0) {
            return data;
        }

        const output = { ...data };

        for (const column of this.hiddenColumns) {
            delete output[column];
        }

        if (storedKeys) {
            for (const key of Object.keys(output)) {
                if (!storedKeys.has(key)) {
                    delete output[key];
                }
            }
        }

        return output;
    }
}
