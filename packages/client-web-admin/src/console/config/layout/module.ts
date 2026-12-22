/*
 * Copyright (c) 2021-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { type Store, StoreAuthStatus } from '@authup/client-web-kit';
import type { IdentityPolicyData } from '@authup/access';
import { BuiltInPolicyType, PolicyData } from '@authup/access';
import type { NavigationItem } from '@vuecs/navigation';

import type { IAdmin } from '../../../admin/types.ts';
import { buildLayoutSideNavigation } from './constants.ts';
import type { NavigationItemMeta, NavigationTranslate } from './types.ts';

export class Navigation {
    protected store: Store;

    protected admin: IAdmin;

    protected translate?: NavigationTranslate;

    constructor(store: Store, admin: IAdmin, translate?: NavigationTranslate) {
        this.store = store;
        this.admin = admin;
        this.translate = translate;
    }

    /**
     * Resolve the sidebar navigation items, filtered against the current
     * session (login state + permissions). Used as the `:data` resolver of
     * the sidebar's `<VCNavItems>`; the permission checks run after an
     * `await`, so the component re-runs this via its `:watch` whenever the
     * session changes.
     *
     * It resolves no session of its own. The console mounts inside
     * `router.isReady()`, so the routing guard's `store.resolve()` has always
     * settled before this component exists, and in cookie mode that call is
     * unconditional per navigation. A second one here was one extra
     * `GET /sessions/@me/introspect` on every page load: the shared-promise
     * wrapper around `resolve()` clears a macrotask after it settles, and the
     * lazy route-component import between `beforeEach` and `isReady` crosses
     * that boundary, so the two never shared.
     */
    getSideItems(): Promise<NavigationItem[]> {
        return this.reduce(buildLayoutSideNavigation(this.admin));
    }

    protected async reduce(items: NavigationItem[]) : Promise<NavigationItem[]> {
        const promises = items.map(
            (item) => this.reduceItem(item),
        );

        const output = await Promise.all(promises);

        return output.filter((item) => !!item);
    }

    /**
     * Filter one item against the session and localize its label.
     *
     * The localized name and the filtered children go onto a copy, so an item
     * a host keeps is never pruned for a later, wider session.
     */
    protected async reduceItem(item: NavigationItem<NavigationItemMeta>) : Promise<NavigationItem | undefined> {
        let { name } = item;

        if (item.meta) {
            const authenticated = this.store.status === StoreAuthStatus.AUTHENTICATED;
            let identity: IdentityPolicyData | undefined;

            if (this.store.userId) {
                identity = {
                    type: 'user',
                    id: this.store.userId,
                };
            }

            if (
                !authenticated &&
                    typeof item.meta.requireLoggedIn !== 'undefined' &&
                    item.meta.requireLoggedIn
            ) {
                return undefined;
            }

            if (
                authenticated &&
                    typeof item.meta.requireLoggedOut !== 'undefined' &&
                    item.meta.requireLoggedOut
            ) {
                return undefined;
            }

            if (item.meta.requirePermissions) {
                const permissions : string[] = Array.isArray(item.meta.requirePermissions) ?
                    item.meta.requirePermissions :
                    [item.meta.requirePermissions];

                if (permissions.length > 0) {
                    try {
                        await this.store.permissionEvaluator.preEvaluateOneOf({
                            name: permissions,
                            data: new PolicyData({ [BuiltInPolicyType.IDENTITY]: identity }),
                        });
                    } catch {
                        return undefined;
                    }
                }
            }

            if (this.translate && item.meta.i18n) {
                name = await this.translate(item.meta.i18n);
            }
        }

        const output : NavigationItem<NavigationItemMeta> = { ...item, name };

        if (item.children) {
            const children = await this.reduce(item.children);

            // A group whose children were all filtered away renders as a leaf,
            // so without a url of its own it would sit there as a dead entry.
            if (children.length === 0 && !item.url) {
                return undefined;
            }

            output.children = children;
        }

        return output;
    }
}
