/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyConfig } from '@authup/access';
import type {
    IAuthorizationCatalogRepository,
    PermissionPolicies,
} from '../../../../src/core/authorization/types.ts';

export class FakeAuthorizationCatalogRepository implements IAuthorizationCatalogRepository {
    private definitions: PermissionPolicies[] = [];

    private grantPolicies: PolicyConfig[] = [];

    setDefinitions(definitions: PermissionPolicies[]) {
        this.definitions = definitions;
    }

    setGrantPolicies(policies: PolicyConfig[]) {
        this.grantPolicies = policies;
    }

    async findDefinitions(): Promise<PermissionPolicies[]> {
        return this.definitions;
    }

    async findGrantPolicies(): Promise<PolicyConfig[]> {
        return this.grantPolicies;
    }
}
