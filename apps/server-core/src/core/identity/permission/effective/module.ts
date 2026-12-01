/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PermissionPolicyBinding } from '@authup/access';
import { maxRealmScope, normalizeRealmScope } from '@authup/access';
import type { EffectivePermission, EffectivePermissionSource, Permission } from '@authup/core-kit';
import type { ActorContext } from '@authup/server-kit';
import { authorizeCheckFor } from '../checker/data.ts';
import { toIdentityPolicyData } from '../identity-policy-data.ts';
import type { IdentityPermissionSubject, SourcedPermissionBinding } from '../types.ts';
import type { EffectivePermissionServiceContext, IEffectivePermissionService } from './types.ts';

function bindingKey(binding: PermissionPolicyBinding) : string {
    const permission = binding.permission as Partial<Permission>;

    if (permission.id) {
        return permission.id;
    }

    return [permission.name, permission.realmId ?? '', permission.clientId ?? ''].join('|');
}

/**
 * One grant: its permission, realm reach and policies. The actor's own read
 * matches grants by it, so a source or reach its token does not carry (a
 * role owned by another client, #3597) never shows.
 */
function grantKey(binding: PermissionPolicyBinding) : string {
    const policies = (binding.policies ?? [])
        .map((policy) => (policy as { id?: string }).id ?? '')
        .sort()
        .join(',');

    return [bindingKey(binding), normalizeRealmScope(binding.realmScope), policies].join('#');
}

/**
 * The permissions a user or client holds, one row per permission with the
 * sources it is held through (#3957). Reading another identity's needs
 * PERMISSION_CHECK, exactly like checking for it (#3604); the actor's own
 * reads only the grants its request resolved, so a token without `global`
 * sees none.
 */
export class EffectivePermissionService implements IEffectivePermissionService {
    protected ctx: EffectivePermissionServiceContext;

    constructor(ctx: EffectivePermissionServiceContext) {
        this.ctx = ctx;
    }

    async getFor(subject: IdentityPermissionSubject, actor: ActorContext) : Promise<EffectivePermission[]> {
        const own = toIdentityPolicyData(actor.identity);
        const isOwn = !!own && own.type === subject.type && own.id === subject.id;

        if (!isOwn) {
            await authorizeCheckFor(subject, own, actor, this.ctx.identityResolver);
        }

        let bindings = await this.ctx.identityPermissionProvider.getSourcedFor(subject);

        if (isOwn) {
            const held = new Set((actor.grants ? await actor.grants() : []).map(grantKey));

            bindings = bindings.filter((binding) => held.has(grantKey(binding)));
        }

        return this.group(bindings);
    }

    protected group(bindings: SourcedPermissionBinding[]) : EffectivePermission[] {
        const rows = new Map<string, {
            permission: Permission, 
            sources: EffectivePermissionSource[], 
            scopes: PermissionPolicyBinding['realmScope'][] 
        }>();

        for (const binding of bindings) {
            const key = bindingKey(binding);
            let row = rows.get(key);

            if (!row) {
                row = {
                    permission: binding.permission as Permission, 
                    sources: [], 
                    scopes: [], 
                };
                rows.set(key, row);
            }

            row.scopes.push(binding.realmScope);

            const { role } = binding;

            if (role) {
                const known = row.sources.some((source) => source.type === 'role' && source.role.id === role.id);

                if (!known) {
                    row.sources.push({
                        type: 'role',
                        role: {
                            id: role.id,
                            name: role.name,
                            displayName: role.displayName,
                            realmId: role.realmId,
                            clientId: role.clientId,
                        },
                    });
                }
            } else {
                const known = row.sources.some((source) => source.type === 'direct');

                if (!known) {
                    row.sources.unshift({ type: 'direct' });
                }
            }
        }

        return rows.values().toArray()
            .map((row) => ({
                permission: row.permission,
                sources: row.sources,
                realmScope: maxRealmScope(row.scopes),
            }))
            .sort((a, b) => a.permission.name.localeCompare(b.permission.name));
    }
}
