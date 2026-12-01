/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * What deleting a folder takes with it.
 *
 * A folder delete is never refused on occupancy: the `parentId` cascade
 * removes the subtree and the `pathId` SET NULL unfiles every occupant in the
 * same statement, so the console is the only place the operator learns how
 * much that is. `subtree` is the reading the confirmation is built from; when
 * a count could not be read the dialog says so rather than naming a number it
 * does not have.
 */
export type PathDeleteImpact = {
    /** Folders below the one being deleted, the folder itself excluded. */
    paths: number,
    /** Users filed anywhere in the subtree, unfiled by the delete. */
    users: number,
    /** Clients filed anywhere in the subtree, unfiled by the delete. */
    clients: number,
    /**
     * False when the subtree outgrew the page ceiling or a count read was
     * refused: the numbers above are then meaningless and must not be shown.
     */
    resolved: boolean
};
