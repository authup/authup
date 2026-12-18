/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * What deleting a folder takes with it.
 *
 * A folder delete is never refused on occupancy: it removes the subtree and
 * unfiles every occupant, so the console is the only place the operator learns
 * how much that is. A number that could not be read is null, and the dialog
 * then leaves it out rather than naming one it does not have.
 */
export type PathDeleteImpact = {
    /**
     * Folders below the one being deleted, the folder itself excluded. Null
     * when the subtree could not be read or outgrew the page ceiling; nothing
     * is counted then.
     */
    paths: number | null,
    /** Rows filed anywhere in the subtree, unfiled by the delete. */
    users: number | null,
    clients: number | null,
    roles: number | null,
    permissions: number | null,
    policies: number | null
};
