/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IEntitySchemaAPI, IEntityStatsAPI } from '../../stats/index.ts';
import type {
    APIRequestOptions,
    ClientOwnedRequestOptions,
    EntityCollectionResponse,
    EntityRecordResponse,
} from '../../types-base.ts';
import type { EntityQueryInput } from '../../../helpers/index.ts';

import type { BuiltInPolicies, PolicyTypeDescriptor } from '@authup/access';
import type { Policy } from '@authup/core-kit';

export type PolicyAPICheckResponse = {
    status: 'success' | 'error',
    data?: Record<string, any>
};

export type PolicyResponse = Policy & Record<string, any>;

/**
 * A policy type as a UI sees it: no code, only what it takes and reads.
 */
export type PolicyTypeDescription = PolicyTypeDescriptor & {
    type: string,
    builtIn: boolean,
};

/**
 * Every policy type the deployment can evaluate, built-in and registered.
 * Not the entity envelope: a type is code, not a record.
 */
export type PolicyTypeCollectionResponse = {
    data: PolicyTypeDescription[],
    meta: { total: number },
};

export type BuiltInPolicyResponse<
    T extends Record<string, any> = Record<string, any>,
> = Omit<Policy, 'type'> & BuiltInPolicies<T>;

// Mirrors `PolicyValidator` mounts in @authup/core-kit. Policies carry dynamic per-type
// options stored as attribute rows; the `& Record<string, any>` keeps those open.
type PolicyValidatedFields = Pick<Policy, 'name' | 'type'> &
    Partial<Pick<Policy, 'displayName' | 'invert' | 'parentId' | 'clientId' | 'realmId' | 'pathId'>>;
export type PolicyCreatePayload = PolicyValidatedFields & Record<string, any>;
export type PolicyUpdatePayload = Partial<Omit<PolicyValidatedFields, 'clientId'>> & Record<string, any>;
export type PolicySavePayload = PolicyCreatePayload;

export type BuiltInPolicyCreatePayload<
    T extends Record<string, any> = Record<string, any>,
> = Omit<PolicyValidatedFields, 'type'> & BuiltInPolicies<T>;
export type BuiltInPolicyUpdatePayload<
    T extends Record<string, any> = Record<string, any>,
> = Partial<Omit<PolicyValidatedFields, 'type'>> & Partial<BuiltInPolicies<T>>;

export interface IPolicyAPI extends IEntitySchemaAPI, IEntityStatsAPI<Policy> {
    getTypes(options?: APIRequestOptions) : Promise<PolicyTypeCollectionResponse>;
    getMany<OUTPUT extends PolicyResponse = PolicyResponse>(
        data?: EntityQueryInput<Policy & { parentId?: string | null }>,
        options?: APIRequestOptions,
    ) : Promise<EntityCollectionResponse<OUTPUT>>;
    delete<OUTPUT extends PolicyResponse = PolicyResponse>(id: Policy['id'], options?: APIRequestOptions) : Promise<EntityRecordResponse<OUTPUT>>;
    getOne<OUTPUT extends PolicyResponse = PolicyResponse>(id: Policy['id'], record?: EntityQueryInput<Policy>, options?: ClientOwnedRequestOptions) : Promise<EntityRecordResponse<OUTPUT>>;
    getOneExpanded<OUTPUT extends PolicyResponse = PolicyResponse>(id: Policy['id'], record?: EntityQueryInput<Policy>, options?: ClientOwnedRequestOptions) : Promise<EntityRecordResponse<OUTPUT>>;
    create<INPUT extends PolicyCreatePayload = PolicyCreatePayload, OUTPUT extends PolicyResponse = PolicyResponse>(
        data: INPUT,
        options?: APIRequestOptions,
    ) : Promise<EntityRecordResponse<OUTPUT>>;
    createBuiltIn(data: BuiltInPolicyCreatePayload, options?: APIRequestOptions) : Promise<EntityRecordResponse<BuiltInPolicyResponse>>;
    update<INPUT extends PolicyUpdatePayload = PolicyUpdatePayload, OUTPUT extends PolicyResponse = PolicyResponse>(
        id: Policy['id'],
        data: INPUT,
        options?: APIRequestOptions,
    ) : Promise<EntityRecordResponse<OUTPUT>>;
    updateBuiltIn(id: Policy['id'], data: BuiltInPolicyUpdatePayload, options?: APIRequestOptions) : Promise<EntityRecordResponse<BuiltInPolicyResponse>>;
    createOrUpdate<INPUT extends PolicyCreatePayload = PolicyCreatePayload, OUTPUT extends PolicyResponse = PolicyResponse>(
        idOrName: string,
        data: INPUT,
        options?: APIRequestOptions,
    ) : Promise<EntityRecordResponse<OUTPUT>>;
    createOrUpdateBuiltin(
        idOrName: string,
        data: BuiltInPolicyCreatePayload,
        options?: APIRequestOptions,
    ) : Promise<EntityRecordResponse<BuiltInPolicyResponse>>;
    check(idOrName: string, data?: Record<string, any>, options?: ClientOwnedRequestOptions) : Promise<PolicyAPICheckResponse>;
}
