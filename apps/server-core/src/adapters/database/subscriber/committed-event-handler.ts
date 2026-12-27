/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    DomainEventPublishContext,
    IDomainEventHandler,
    IDomainEventPublisher,
} from '@authup/server-kit';
import type {
    EntityManager,
    EntitySubscriberInterface,
    QueryRunner,
    TransactionCommitEvent,
    TransactionRollbackEvent,
    TransactionStartEvent,
} from 'typeorm';

/**
 * Hands the events of a write on once its transaction committed, and drops
 * them when it was rolled back: the hooks publish inside of the transaction,
 * and what was delivered to a realtime consumer can not be taken back.
 *
 * It has to be registered twice: on the publisher, and as a subscriber of the
 * data source, which tells it how the transaction ended.
 */
export class CommittedEventHandler implements IDomainEventHandler, EntitySubscriberInterface {
    protected publisher: IDomainEventPublisher;

    /**
     * The events of each open transaction, one list per savepoint level.
     */
    protected pending: WeakMap<QueryRunner, DomainEventPublishContext[][]>;

    constructor(publisher: IDomainEventPublisher) {
        this.publisher = publisher;
        this.pending = new WeakMap();
    }

    async handle(ctx: DomainEventPublishContext): Promise<void> {
        const queryRunner = (ctx.transaction as EntityManager | undefined)?.queryRunner;
        const levels = queryRunner?.isTransactionActive ?
            this.pending.get(queryRunner) :
            undefined;

        if (!levels) {
            await this.publisher.publish(ctx);

            return;
        }

        // The row is copied with what it nests: the caller keeps working with
        // the saved entity (a policy tree restores the children it detached).
        levels[levels.length - 1]!.push({
            ...ctx,
            content: structuredClone(ctx.content),
        });
    }

    afterTransactionStart({ queryRunner }: TransactionStartEvent): void {
        const levels = this.pending.get(queryRunner);

        if (levels) {
            levels.push([]);
        } else {
            this.pending.set(queryRunner, [[]]);
        }
    }

    async afterTransactionCommit({ queryRunner }: TransactionCommitEvent): Promise<void> {
        const levels = this.pending.get(queryRunner);

        if (!levels) {
            return;
        }

        if (queryRunner.isTransactionActive && levels.length > 1) {
            // a released savepoint: its events wait for the outer transaction
            const released = levels.pop()!;

            levels[levels.length - 1]!.push(...released);

            return;
        }

        this.pending.delete(queryRunner);

        for (const ctx of levels.flat()) {
            await this.publisher.safePublish(ctx);
        }
    }

    afterTransactionRollback({ queryRunner }: TransactionRollbackEvent): void {
        const levels = this.pending.get(queryRunner);

        if (levels && levels.length > 1 && queryRunner.isTransactionActive) {
            levels.pop();

            return;
        }

        this.pending.delete(queryRunner);
    }
}
