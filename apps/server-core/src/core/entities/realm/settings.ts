/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Realm, RealmFeatures, RealmSettings } from '@authup/core-kit';
import { REALM_PROPERTIES, flattenProperties } from '@authup/core-kit';

/**
 * The effective settings of a realm. A `narrow` setting only switches off
 * what the deployment allows: `false` disables it, `null` or unset
 * inherits the deployment value, and `true` cannot enable what the
 * deployment disables.
 */
export function resolveRealmFeature(
    realm: Partial<Realm> & RealmSettings,
    key: keyof RealmFeatures,
    deployment: boolean | undefined,
) : boolean {
    return !!deployment && realm[key] !== false;
}

export function resolveRealmFeatures(realm: Partial<Realm> & RealmSettings, deployment: RealmFeatures) : RealmFeatures {
    const output = { ...deployment };

    for (const [key, definition] of Object.entries(flattenProperties(REALM_PROPERTIES))) {
        if (definition.fallback === 'narrow') {
            const name = key as keyof RealmFeatures;

            output[name] = resolveRealmFeature(realm, name, deployment[name]);
        }
    }

    return output;
}
