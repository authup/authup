/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IEntitySchemaAPI, IEntityStatsAPI } from '../../stats/index.ts';
import type {
    APIRequestOptions,
    DomainEntityID,
    EntityCollectionResponse,
    EntityRecordMeta,
    EntityRecordResponse,
    IEntityAPI,
} from '../../types-base.ts';
import type { EntityQueryInput } from '../../../helpers/index.ts';

import type { Realm, RealmFeatures, RealmSettings } from '@authup/core-kit';

// Mirrors `RealmValidator` mounts in @authup/core-kit.
/**
 * A realm as the realm routes answer it: its columns and its settings.
 */
export type RealmWithSettings = Realm & RealmSettings;

export type RealmCreatePayload = Pick<Realm, 'name'> &
    Partial<Pick<Realm, 'displayName' | 'description'>> &
    RealmSettings;
export type RealmUpdatePayload = Partial<RealmCreatePayload>;
export type RealmSavePayload = RealmCreatePayload;

/**
 * The realm's OpenID surface, derived from the deployment's public url and
 * the realm name. Rides the record read's `meta` only: `data` stays the
 * entity row, and the collection carries none of it.
 */
export type RealmEndpoints = {
    issuer: string,
    openidConfiguration: string,
    jwks: string,
};

export type RealmRecordMeta = EntityRecordMeta & {
    endpoints: RealmEndpoints,
    /**
     * The effective settings: the realm's own value where it narrows the
     * deployment, else the deployment value (#4004).
     */
    features: RealmFeatures,
};

export type RealmRecordResponse = EntityRecordResponse<RealmWithSettings, RealmRecordMeta>;

export interface IRealmAPI extends IEntityAPI<RealmWithSettings, RealmCreatePayload, RealmUpdatePayload>,
    IEntitySchemaAPI, IEntityStatsAPI<Realm> {
    // a query names realm columns only: the settings are no query key
    getMany(data?: EntityQueryInput<Realm>, options?: APIRequestOptions) : Promise<EntityCollectionResponse<RealmWithSettings>>;

    getOne(id: DomainEntityID<Realm>, record?: EntityQueryInput<Realm>, options?: APIRequestOptions) : Promise<RealmRecordResponse>;

    createOrUpdate(idOrName: string, data: RealmSavePayload, options?: APIRequestOptions) : Promise<EntityRecordResponse<RealmWithSettings>>;
}
