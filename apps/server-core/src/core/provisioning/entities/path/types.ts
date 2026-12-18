/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */
import type { Path, Realm } from '@authup/core-kit';
import type { BaseProvisioningEntity } from '../types.ts';

/**
 * The folder an entry is filed in, at most one of the two. The folder and its
 * missing parents are created when the path does not exist yet.
 */
export type PathProvisioningRelations = {
    /**
     * Full path of a folder in the realm of the row, so a global folder for a
     * global row.
     */
    path?: string,

    /**
     * Full path of a global folder.
     */
    globalPath?: string,
};

export type PathProvisioningEntity = BaseProvisioningEntity<Path> & {
    attributes: {
        /**
         * The full slash path of the folder. The chain above it is derived
         * from this value, so a file never spells `name` or `parentId`.
         */
        path: string,

        displayName?: string | null,

        description?: string | null,

        /**
         * Stamped by the realm synchronizer from the realm the entry is
         * nested in; a file never carries it. Without one the folder is
         * global.
         */
        realmId?: Realm['id'] | null,
    }
};
