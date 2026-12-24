/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { createFakeClient } from '../../src/testing/index.ts';

const ID = '00000000-0000-4000-8000-000000000000';

describe('empty strings in entity writes', () => {
    it('should send null on a junction create', async () => {
        const client = createFakeClient({ fallback: () => ({ data: {}, meta: {} }) });

        await client.rolePermission.create({
            roleId: ID,
            permissionId: ID,
            policyId: '',
        });

        expect(client.requests[0].body).toEqual({
            roleId: ID,
            permissionId: ID,
            policyId: null,
        });
    });

    it('should send null on a mapping update', async () => {
        const client = createFakeClient({ fallback: () => ({ data: {}, meta: {} }) });

        await client.identityProviderRoleMapping.update(ID, { name: '', value: 'admin' });

        expect(client.requests[0].body).toEqual({ name: null, value: 'admin' });
    });
});
