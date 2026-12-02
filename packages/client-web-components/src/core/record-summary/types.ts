/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/** What an overview card shows of a record view: the total and its first rows. */
export type RecordViewSummary = {
    total: number,
    items: { id: string, label: string }[],
    /**
     * The newest row and when it happened, for a summary whose rows repeat
     * (events): the card shows it instead of the item list.
     */
    latest?: { label: string, at: string },
};

/** What a summary loader may use beyond the client: the display name of an entity row. */
export type RecordSummaryContext = {
    translateEntityName: (type: string, entity: { name?: string, displayName?: string }) => string,
};
