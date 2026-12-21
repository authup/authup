/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ObjectLiteral } from '@authup/kit';
import type { Ref, VNode } from 'vue';
import type { EntityCollectionView } from '../../composables/entity-collection-view/index.ts';
import type { ListBodySlotProps, ListFooterSlotProps, ListHeaderSlotProps } from '../utility/entity/collection/types.ts';

/**
 * A kit collection component (`AUsers`, ...) listing `Row`s. Its typed
 * slots are what let an {@link AEntityCollectionView} infer the row type.
 */
export type EntityCollectionComponent<Row extends ObjectLiteral> = new (...args: unknown[]) => {
    $slots: {
        header?: (props: ListHeaderSlotProps<Row>) => VNode[],
        body?: (props: ListBodySlotProps<Row>) => VNode[],
        footer?: (props: ListFooterSlotProps<Row>) => VNode[],
    },
};

/** The page an {@link AEntityCollectionView} presentation draws, and the row actions. */
export type EntityCollectionPage<Row extends ObjectLiteral> = {
    /** The rows of the current page. */
    data: Row[],
    /** True while the page loads. */
    busy: boolean,
    /** Drops a removed row from the page. */
    deleted: (entity: Row) => void,
    /** Replaces a changed row on the page. */
    updated: (entity: Row) => void,
    /** Reads the current page again. */
    reload: () => Promise<void>,
};

/**
 * The `body` slot of an entity view (`AUsersView`, ...): the page, and the
 * view an {@link AEntityTable} in the slot sorts.
 */
export type EntityCollectionViewBodySlotProps<Row extends ObjectLiteral> = EntityCollectionPage<Row> & {
    view: EntityCollectionView<string, Record<string, unknown>>,
};

/**
 * What an {@link AEntityCollectionView} hands the components inside it: its
 * view, and how many presentation switches are placed in it. The view draws
 * its own switch only while none is.
 */
export type EntityCollectionViewContext = {
    view: EntityCollectionView<string, Record<string, unknown>>,
    switches: Ref<number>,
};
