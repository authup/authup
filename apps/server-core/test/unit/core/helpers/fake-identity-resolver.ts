/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Identity, IdentityType } from '@authup/core-kit';
import type { RealmReadOptions } from '../../../../src/core/entities/realm/types.ts';
import type { IIdentityResolver } from '../../../../src/core/identity/resolver/types.ts';

export class FakeIdentityResolver implements IIdentityResolver {
    public resolveCalls: {
        type: `${IdentityType}`;
        key: string;
        realmKey?: string
    }[] = [];

    private identity: Identity | null = null;

    setIdentity(identity: Identity | null) {
        this.identity = identity;
    }

    async resolve(type: `${IdentityType}`, key: string, options: RealmReadOptions = {}): Promise<Identity | null> {
        this.resolveCalls.push({
            type,
            key,
            realmKey: options.realmKey,
        });

        return this.identity;
    }

    /**
     * By id only, like the real resolver: the set identity answers its own
     * id, nothing else.
     */
    async resolveById(type: `${IdentityType}`, id: string): Promise<Identity | null> {
        this.resolveCalls.push({ type, key: id });

        return this.identity && this.identity.data.id === id ? this.identity : null;
    }
}
