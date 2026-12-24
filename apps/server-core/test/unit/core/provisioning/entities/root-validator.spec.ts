/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType, RealmScope } from '@authup/access';
import { flattenIssueItems } from '@ebec/core';
import { ValidatorGroup } from '@authup/kit';
import { describe, expect, it } from 'vitest';
import type { ValidupError } from 'validup';
import { isValidupError } from 'validup';
import { RootProvisioningValidator } from '../../../../../src/core/provisioning/entities/index.ts';

const validator = new RootProvisioningValidator();
const run = (data: Record<string, any>) => validator.run(data, { group: ValidatorGroup.PROVISIONING });

async function readIssues(promise: Promise<unknown>) {
    const error = await promise.then(() => undefined, (e: unknown) => e);

    if (!isValidupError(error)) {
        throw new Error('The run did not reject with a ValidupError.');
    }

    return flattenIssueItems(error.issues);
}

describe('core/provisioning/entities/root-validator', () => {
    it('should reject a non-string entity name', async () => {
        await expect(run({ roles: [{ attributes: { name: 123 } }] })).rejects.toThrow();
    });

    it('should reject a too-short entity name with its code, data and nested path', async () => {
        const issues = await readIssues(run({ roles: [{ attributes: { name: 'ab' } }] }));

        expect(issues).toHaveLength(1);
        expect(issues[0]).toMatchObject({
            code: 'min_length',
            data: { min: 3 },
            path: ['roles', 0, 'attributes', 'name'],
        });
    });

    it('should reject a missing entity name with its code and nested path', async () => {
        const issues = await readIssues(run({ roles: [{ attributes: { displayName: 'No Name' } }] }));

        expect(issues).toHaveLength(1);
        expect(issues[0]).toMatchObject({
            code: 'required',
            path: ['roles', 0, 'attributes', 'name'],
        });
    });

    it('should reject a realm path relation with a malformed path', async () => {
        await expect(run({
            realms: [
                {
                    attributes: { name: 'foo' },
                    relations: { paths: [{ attributes: { path: '/bad' } }] },
                },
            ],
        })).rejects.toSatisfy((e: unknown) => {
            expect(isValidupError(e)).toBe(true);
            expect(JSON.stringify((e as ValidupError).issues)).toMatch(/"paths"/);

            return true;
        });
    });

    it('should reject an invalid nested realm-relation entity', async () => {
        await expect(run({
            realms: [
                {
                    attributes: { name: 'foo' },
                    relations: { users: [{ attributes: { name: 'x' } }] },
                },
            ],
        })).rejects.toThrow();
    });

    it('should canonicalize entity names in the run output', async () => {
        const output = await run({ roles: [{ attributes: { name: ' FOO ' } }] });

        expect(output.roles![0].attributes.name).toEqual('foo');
    });

    it('should preserve builtIn in the run output', async () => {
        const output = await run({
            roles: [{ attributes: { name: 'foo', builtIn: true } }],
            permissions: [{ attributes: { name: 'foo', builtIn: true } }],
            scopes: [{ attributes: { name: 'foo', builtIn: true } }],
            realms: [
                {
                    attributes: { name: 'foo', builtIn: true },
                    relations: { clients: [{ attributes: { name: 'foo', builtIn: true } }] },
                },
            ],
        });

        expect(output.roles![0].attributes.builtIn).toBe(true);
        expect(output.permissions![0].attributes.builtIn).toBe(true);
        expect(output.scopes![0].attributes.builtIn).toBe(true);
        expect(output.realms![0].attributes.builtIn).toBe(true);
        expect(output.realms![0].relations!.clients![0].attributes.builtIn).toBe(true);
    });

    it('should strip unmounted attribute keys', async () => {
        const output = await run({ roles: [{ attributes: { name: 'foo', id: '5e94bb43-cb1c-4324-a3fa-9a3f34595d5c' } }] });

        expect(output.roles![0].attributes).not.toHaveProperty('id');
    });

    it('should accept a user without an email', async () => {
        const output = await run({
            realms: [
                {
                    attributes: { name: 'foo' },
                    relations: { users: [{ attributes: { name: 'foo' } }] },
                },
            ],
        });

        expect(output.realms![0].relations!.users![0].attributes.name).toEqual('foo');
    });

    it('should reject a user with an invalid email and lowercase a valid one', async () => {
        await expect(run({
            realms: [
                {
                    attributes: { name: 'foo' },
                    relations: { users: [{ attributes: { name: 'foo', email: 'not-an-email' } }] },
                },
            ],
        })).rejects.toThrow();

        const output = await run({
            realms: [
                {
                    attributes: { name: 'foo' },
                    relations: { users: [{ attributes: { name: 'foo', email: 'Foo@Example.com' } }] },
                },
            ],
        });

        expect(output.realms![0].relations!.users![0].attributes.email).toEqual('foo@example.com');
    });

    it('should preserve permission policy relations', async () => {
        const output = await run({
            permissions: [
                {
                    attributes: { name: 'foo' },
                    relations: { policies: ['system.default'] },
                },
            ],
        });

        expect(output.permissions![0].relations!.policies).toEqual(['system.default']);
    });

    it('should preserve role realm-scope relations', async () => {
        const output = await run({
            roles: [
                {
                    attributes: { name: 'realm_admin' },
                    relations: {
                        globalPermissions: ['*'],
                        globalPermissionsExcluded: ['realm_create'],
                        globalPermissionsRealmScope: RealmScope.OWN,
                        globalPermissionsRealmScopeOverrides: { [RealmScope.OWN_OR_NULL]: ['realm_read'] },
                    },
                },
            ],
        });

        const { relations } = output.roles![0];

        expect(relations!.globalPermissionsExcluded).toEqual(['realm_create']);
        expect(relations!.globalPermissionsRealmScope).toEqual(RealmScope.OWN);
        expect(relations!.globalPermissionsRealmScopeOverrides).toEqual({ [RealmScope.OWN_OR_NULL]: ['realm_read'] });
    });

    it('should preserve the declared-only wildcard flag of a role', async () => {
        const output = await run({
            roles: [
                {
                    attributes: { name: 'ops' },
                    relations: { globalPermissions: ['*'], globalPermissionsDeclaredOnly: true },
                },
            ],
        });

        expect(output.roles![0].relations!.globalPermissionsDeclaredOnly).toBe(true);
    });

    it('should refuse the old name of the role permission exclusion and name the new one', async () => {
        const issues = await readIssues(run({
            roles: [
                {
                    attributes: { name: 'ops' },
                    relations: { globalPermissions: ['*'], globalPermissionsExclude: ['realm_create'] },
                },
            ],
        }));

        expect(issues.map((issue) => issue.message).join(' ')).toContain('globalPermissionsExcluded');
    });

    it('should reject the wildcard as a role permission exclusion', async () => {
        await expect(run({
            roles: [
                {
                    attributes: { name: 'ops' },
                    relations: { globalPermissions: ['*'], globalPermissionsExcluded: ['*'] },
                },
            ],
        })).rejects.toThrow();
    });

    it('should refuse a policy under the old name of a built-in one and name the new one', async () => {
        const issues = await readIssues(run({
            policies: [
                {
                    attributes: {
                        name: 'system.user-names-self-manage',
                        type: BuiltInPolicyType.ATTRIBUTE_NAMES,
                        invert: true,
                        builtIn: true,
                    },
                    extraAttributes: { names: ['active'] },
                },
            ],
        }));

        expect(issues).toHaveLength(1);
        expect(issues[0].path).toEqual(['policies', 0, 'attributes', 'name']);
        expect(issues[0].message).toContain('system.user_names_self_manage');
    });

    it('should accept a policy named like an Object.prototype member', async () => {
        const output = await run({
            policies: [
                {
                    attributes: { name: 'constructor', type: BuiltInPolicyType.ATTRIBUTE_NAMES },
                    extraAttributes: { names: ['active'] },
                },
            ],
        });

        expect(output.policies![0].attributes.name).toEqual('constructor');
    });

    it('should validate and preserve top-level policies including children', async () => {
        const output = await run({
            policies: [
                {
                    attributes: {
                        name: 'my-policy',
                        type: BuiltInPolicyType.COMPOSITE,
                        builtIn: true,
                    },
                    extraAttributes: { decisionStrategy: 'unanimous' },
                    children: [
                        {
                            attributes: {
                                name: 'my-child',
                                type: BuiltInPolicyType.ATTRIBUTE_NAMES,
                                invert: true,
                            },
                            extraAttributes: { names: ['active'] },
                        },
                    ],
                },
            ],
        });

        const [policy] = output.policies!;

        expect(policy.attributes.name).toEqual('my-policy');
        expect(policy.attributes.builtIn).toBe(true);
        expect(policy.extraAttributes).toEqual({ decisionStrategy: 'unanimous' });
        expect(policy.children![0].attributes.name).toEqual('my-child');
        expect(policy.children![0].extraAttributes).toEqual({ names: ['active'] });
    });

    it('should reject an invalid policy child', async () => {
        await expect(run({
            policies: [
                {
                    attributes: { name: 'my-policy', type: BuiltInPolicyType.COMPOSITE },
                    children: [
                        { attributes: { name: 'my-child' } },
                    ],
                },
            ],
        })).rejects.toThrow();
    });

    it('should reject a childless composite policy', async () => {
        await expect(run({
            policies: [
                { attributes: { name: 'empty-composite', type: BuiltInPolicyType.COMPOSITE } },
            ],
        })).rejects.toThrow();
    });

    it('should reject a composite policy with an empty children array', async () => {
        await expect(run({
            policies: [
                {
                    attributes: { name: 'empty-composite', type: BuiltInPolicyType.COMPOSITE },
                    children: [],
                },
            ],
        })).rejects.toThrow();
    });

    it('should reject an invalid strategy', async () => {
        await expect(run({
            roles: [
                {
                    strategy: { type: 'not-a-strategy' },
                    attributes: { name: 'foo' },
                },
            ],
        })).rejects.toThrow();
    });

    it('should accept a merge strategy with attributes', async () => {
        const output = await run({
            roles: [
                {
                    strategy: { type: 'merge', attributes: ['builtIn'] },
                    attributes: { name: 'foo', builtIn: true },
                },
            ],
        });

        expect(output.roles![0].strategy).toEqual({ type: 'merge', attributes: ['builtIn'] });
    });
});

describe('core/provisioning/entities/root-validator collections', () => {
    it.each([
        ['a string', 'foo'],
        ['an object', {}],
        ['null', null],
    ])('should refuse %s where a collection is expected', async (_label, value) => {
        const issues = await readIssues(run({ roles: value }));

        expect(issues).toHaveLength(1);
        expect(issues[0]).toMatchObject({
            type: 'item',
            code: 'value_invalid',
            message: 'Value must be an array.',
            path: ['roles'],
        });
    });

    it('should refuse a nested collection that is not a list at its own path', async () => {
        const issues = await readIssues(run({
            realms: [{ attributes: { name: 'foo' }, relations: { clients: 'foo' } }],
            policies: [{ attributes: { name: 'foo', type: BuiltInPolicyType.COMPOSITE }, children: 'foo' }],
        }));

        expect(issues.map((issue) => issue.path)).toEqual([
            ['policies', 0, 'children'],
            ['realms', 0, 'relations', 'clients'],
        ]);
    });

    it('should accept an absent, an undefined and an empty collection', async () => {
        await expect(run({})).resolves.toEqual({});
        await expect(run({ roles: undefined })).resolves.toEqual({});
        await expect(run({ roles: [], realms: [] })).resolves.toEqual({ roles: [], realms: [] });
    });

    it('should report every invalid element with its index', async () => {
        const issues = await readIssues(run({
            roles: [
                { attributes: { name: 'ab' } },
                { attributes: { name: 'valid' } },
                { attributes: {} },
            ],
        }));

        expect(issues.map((issue) => [issue.path, issue.code])).toEqual([
            [['roles', 0, 'attributes', 'name'], 'min_length'],
            [['roles', 2, 'attributes', 'name'], 'required'],
        ]);
    });

    it('should report an element that is not an object at its index', async () => {
        const issues = await readIssues(run({ roles: ['foo'] }));

        expect(issues).toHaveLength(1);
        expect(issues[0]).toMatchObject({
            type: 'item',
            code: 'required',
            path: ['roles', 0, 'attributes', 'name'],
        });
    });

    it('should report the elements of nested collections with every index', async () => {
        const issues = await readIssues(run({
            realms: [
                { attributes: { name: 'foo' } },
                {
                    attributes: { name: 'bar' },
                    relations: {
                        clients: [
                            { attributes: { name: 'valid' } },
                            {
                                attributes: { name: 'app' },
                                relations: {
                                    roles: [{ attributes: { name: 'valid' } }, { attributes: { name: 'x' } }],
                                    permissions: [{ attributes: {} }],
                                },
                            },
                        ],
                        users: [{ attributes: { name: 'x' } }],
                    },
                },
            ],
        }));

        expect(issues.map((issue) => [issue.path, issue.code])).toEqual([
            [['realms', 1, 'relations', 'clients', 1, 'relations', 'permissions', 0, 'attributes', 'name'], 'required'],
            [['realms', 1, 'relations', 'clients', 1, 'relations', 'roles', 1, 'attributes', 'name'], 'min_length'],
            [['realms', 1, 'relations', 'users', 0, 'attributes', 'name'], 'min_length'],
        ]);
    });

    it('should report policy children at every depth, a childless composite included', async () => {
        const issues = await readIssues(run({
            policies: [
                {
                    attributes: { name: 'root', type: BuiltInPolicyType.COMPOSITE },
                    children: [
                        {
                            attributes: { name: 'inner', type: BuiltInPolicyType.COMPOSITE },
                            children: [{ attributes: { name: 'x', type: BuiltInPolicyType.ATTRIBUTE_NAMES } }],
                        },
                        { attributes: { name: 'empty', type: BuiltInPolicyType.COMPOSITE } },
                    ],
                },
                { attributes: { name: 'top-empty', type: BuiltInPolicyType.COMPOSITE }, children: [] },
            ],
        }));

        expect(issues.map((issue) => [issue.path, issue.message])).toEqual([
            [['policies', 0, 'children', 0, 'children', 0, 'attributes', 'name'], 'Too small: expected string to have >=3 characters'],
            [['policies', 0, 'children', 1, 'children'], 'A composite policy must define at least one child policy.'],
            [['policies', 1, 'children'], 'A composite policy must define at least one child policy.'],
        ]);
    });

    it('should hand a wildcard realm inside the collection to its own contract', async () => {
        const output = await run({ realms: [{ attributes: { name: '*' }, relations: { clients: [{ attributes: { name: 'App' } }] } }] });

        expect(output.realms![0].relations!.clients![0].attributes.name).toEqual('app');

        const issues = await readIssues(run({ realms: [{ attributes: { name: '*', displayName: 'foo' } }] }));

        expect(issues).toHaveLength(1);
        expect(issues[0]).toMatchObject({ type: 'item', path: ['realms', 0, 'attributes'] });
    });

    it.each([
        ['no group', undefined],
        ['another group', ValidatorGroup.CREATE],
    ])('should run every element with the provisioning group when the run carries %s', async (_label, group) => {
        const output = await validator.run({
            roles: [{ attributes: { name: ' FOO ', builtIn: true } }],
            realms: [
                {
                    attributes: { name: 'Foo', builtIn: true },
                    relations: {
                        clients: [
                            {
                                attributes: { name: 'App', builtIn: true },
                                relations: { roles: [{ attributes: { name: 'Bar', builtIn: true } }] },
                            },
                        ],
                        users: [{ attributes: { name: 'Baz' } }],
                    },
                },
            ],
            policies: [
                {
                    attributes: {
                        name: 'Root',
                        type: BuiltInPolicyType.COMPOSITE,
                        builtIn: true,
                    },
                    children: [{
                        attributes: {
                            name: 'Leaf',
                            type: BuiltInPolicyType.ATTRIBUTE_NAMES,
                            builtIn: true,
                        },
                    }],
                },
            ],
        }, { group });

        expect(output.roles![0].attributes).toEqual({ name: 'foo', builtIn: true });
        expect(output.realms![0].attributes).toEqual({ name: 'foo', builtIn: true });

        const [client] = output.realms![0].relations!.clients!;

        expect(client.attributes).toEqual({ name: 'app', builtIn: true });
        expect(client.relations!.roles![0].attributes).toEqual({ name: 'bar', builtIn: true });
        expect(output.realms![0].relations!.users![0].attributes).toEqual({ name: 'baz' });
        expect(output.policies![0].attributes.builtIn).toBe(true);
        expect(output.policies![0].children![0].attributes).toMatchObject({ name: 'leaf', builtIn: true });
    });

    it('should accept top-level folders in canonical form and refuse one naming a realm', async () => {
        const output = await run({
            paths: [{
                strategy: { type: 'merge' },
                attributes: { path: ' Forum/Mods ', displayName: 'Moderators' },
            }],
        });

        expect(output.paths).toEqual([{
            strategy: expect.objectContaining({ type: 'merge' }),
            attributes: { path: 'forum/mods', displayName: 'Moderators' },
        }]);

        const issues = await readIssues(run({ paths: [{ attributes: { path: 'forum', realmId: '5e94bb43-cb1c-4324-a3fa-9a3f34595d5c' } }] }));

        expect(issues).toEqual([expect.objectContaining({ path: ['paths', 0, 'attributes', 'realmId'] })]);
    });

    const policy = { name: 'gate', type: BuiltInPolicyType.IDENTITY };
    const wrap = (key: string, entry: Record<string, any>) => ({
        realms: [{
            attributes: { name: 'acme' },
            relations: { [key]: [entry] },
        }],
    });

    describe.each<[string, (relations: Record<string, any>) => Record<string, any>]>([
        ['global role', (relations) => ({ roles: [{ attributes: { name: 'ops' }, relations }] })],
        ['realm role', (relations) => wrap('roles', { attributes: { name: 'ops' }, relations })],
        ['permission', (relations) => ({ permissions: [{ attributes: { name: 'ship' }, relations }] })],
        ['policy', (relations) => ({ policies: [{ attributes: policy, relations }] })],
        ['child policy', (relations) => ({
            policies: [{
                attributes: { name: 'all', type: BuiltInPolicyType.COMPOSITE },
                children: [{ attributes: policy, relations }],
            }],
        })],
        ['user', (relations) => wrap('users', { attributes: { name: 'alice' }, relations })],
        ['client', (relations) => wrap('clients', { attributes: { name: 'app' }, relations })],
    ])('folder relation of a %s', (_label, build) => {
        it.each(['path', 'globalPath'])('should keep %s in canonical form', async (key) => {
            const output = await run(build({ [key]: ' Forum/Mods ' }));

            expect(JSON.stringify(output)).toContain(`"relations":{"${key}":"forum/mods"}`);
        });

        it('should refuse a malformed globalPath', async () => {
            const [issue] = await readIssues(run(build({ globalPath: '/bad' })));

            expect(issue!.path.slice(-2)).toEqual(['relations', 'globalPath']);
        });

        it('should refuse both keys in one entry', async () => {
            const issues = await readIssues(run(build({ path: 'forum', globalPath: 'forum' })));

            expect(issues).toHaveLength(1);
            expect(issues[0]!.path.slice(-2)).toEqual(['relations', 'globalPath']);
            expect(issues[0]!.message).toMatch(/either path or globalPath/);
        });
    });
});
