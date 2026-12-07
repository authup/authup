/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { BuiltInPolicyType } from '@authup/access';
import type { Event, PermissionPolicy, Policy } from '@authup/core-kit';
import { EntityType, EventScope } from '@authup/core-kit';
import { In } from 'typeorm';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import {
    EventEntity,
    PermissionPolicyEntity,
    PolicyAttributeEntity,
    PolicyEntity,
    RealmEntity,
} from '../../../../../src/adapters/database/domains/index.ts';
import {
    PermissionPolicyRepositoryAdapter,
    PolicyRepository,
    PolicyRepositoryAdapter,
} from '../../../../../src/app/modules/database/repositories/index.ts';
import { PolicyProvisioningSynchronizer } from '../../../../../src/core/index.ts';
import type { PolicyProvisioningEntity } from '../../../../../src/core/provisioning/entities/policy/index.ts';
import { createTestDatabaseApplication } from '../../../../app/index.ts';

const CUSTOM_TYPE = 'custom-option-type';

describe('app/modules/database/repositories/policy', () => {
    const suite = createTestDatabaseApplication();

    let adapter : PolicyRepositoryAdapter;
    let synchronizer : PolicyProvisioningSynchronizer;

    const tree = (id: string) => new PolicyRepository(suite.dataSource).findDescendantsTreeById(id) as Promise<Record<string, any> | null>;

    const countEvents = (ids: string[]) => suite.dataSource.getRepository<Event>(EventEntity).countBy({
        scope: EventScope.ENTITY,
        refType: In([EntityType.POLICY, EntityType.POLICY_ATTRIBUTE]),
        refId: In(ids),
    });

    const countAttributeEvents = async (policyIds: string[]) => {
        const rows = await suite.dataSource.getRepository(PolicyAttributeEntity).findBy({ policyId: In(policyIds) });

        return countEvents([...policyIds, ...rows.map((row) => row.id)]);
    };

    const buildInput = (name: string, child: string) : PolicyProvisioningEntity => ({
        attributes: {
            name,
            type: BuiltInPolicyType.COMPOSITE,
            realmId: null,
        },
        extraAttributes: { decisionStrategy: 'unanimous', foo: 'root' },
        children: [{
            attributes: {
                name: child,
                type: CUSTOM_TYPE,
                realmId: null,
            },
            extraAttributes: { foo: 'child', limit: 3 },
        }],
    });

    beforeAll(async () => {
        await suite.setup();

        adapter = new PolicyRepositoryAdapter({
            repository: new PolicyRepository(suite.dataSource),
            realmRepository: suite.dataSource.getRepository(RealmEntity),
        });

        synchronizer = new PolicyProvisioningSynchronizer({
            repository: adapter,
            permissionPolicyRepository: new PermissionPolicyRepositoryAdapter(
                suite.dataSource.getRepository<PermissionPolicy>(PermissionPolicyEntity),
            ),
        });
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('should serve a provisioned custom type\'s options on every node of the tree read', async () => {
        const name = `policy-${randomUUID()}`;
        const child = `policy-${randomUUID()}`;
        const { attributes: root } = await synchronizer.synchronize(buildInput(name, child));

        const output = await tree(root.id!);

        expect(output).toBeDefined();
        expect(output!.type).toEqual(BuiltInPolicyType.COMPOSITE);
        expect(output!.decisionStrategy).toEqual('unanimous');
        expect(output!.foo).toEqual('root');
        expect(output!.children).toHaveLength(1);
        expect(output!.children[0].name).toEqual(child);
        expect(output!.children[0].type).toEqual(CUSTOM_TYPE);
        expect(output!.children[0].parentId).toEqual(root.id);
        expect(output!.children[0].foo).toEqual('child');
        expect(output!.children[0].limit).toEqual(3);
        expect(output!.children[0].children).toEqual([]);
    });

    it('should drop the options a reprovisioning no longer declares', async () => {
        const name = `policy-${randomUUID()}`;
        const child = `policy-${randomUUID()}`;
        const input = buildInput(name, child);
        const { attributes: root } = await synchronizer.synchronize(input);

        input.extraAttributes = { decisionStrategy: 'affirmative' };
        input.children![0].extraAttributes = { foo: 'child' };
        await synchronizer.synchronize(input);

        const output = await tree(root.id!);

        expect(output!.decisionStrategy).toEqual('affirmative');
        expect(output).not.toHaveProperty('foo');
        expect(output!.children[0].foo).toEqual('child');
        expect(output!.children[0]).not.toHaveProperty('limit');
    });

    it('should store the options of children saved with their parent', async () => {
        const name = `policy-${randomUUID()}`;
        const child = `policy-${randomUUID()}`;

        const entity = adapter.create({
            name,
            type: BuiltInPolicyType.COMPOSITE,
            realmId: null,
            decisionStrategy: 'unanimous',
            children: [{
                name: child,
                type: CUSTOM_TYPE,
                realmId: null,
                foo: 'nested',
                children: [],
            } as Partial<Policy> as Policy],
        } as Partial<Policy>);

        await adapter.save(entity);

        const output = await tree(entity.id);

        expect(output!.decisionStrategy).toEqual('unanimous');
        expect(output!.children).toHaveLength(1);
        expect(output!.children[0].foo).toEqual('nested');
    });

    it('should write nothing when neither a column nor an option changes', async () => {
        const input = buildInput(`policy-${randomUUID()}`, `policy-${randomUUID()}`);
        const { attributes: root } = await synchronizer.synchronize(input);
        const ids = [root.id!, ...(await adapter.findDescendants(root as Policy)).map((policy) => policy.id)];

        const before = await countAttributeEvents(ids);
        const stored = await suite.dataSource.getRepository(PolicyEntity).findBy({ id: In(ids) });

        await synchronizer.synchronize(buildInput(input.attributes.name!, input.children![0].attributes.name!));

        expect(await countAttributeEvents(ids)).toEqual(before);

        const after = await suite.dataSource.getRepository(PolicyEntity).findBy({ id: In(ids) });

        expect(after.map((policy) => policy.updatedAt).sort()).toEqual(stored.map((policy) => policy.updatedAt).sort());

        input.children![0].extraAttributes = { foo: 'changed', limit: 3 };
        await synchronizer.synchronize(input);

        expect(await countAttributeEvents(ids)).toBeGreaterThan(before);
    });
});
