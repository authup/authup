/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionError } from '@authup/access';
import type { Identity, User } from '@authup/core-kit';
import { pickRecord } from '@authup/kit';
import { OAuth2SubKind } from '@authup/specs';
import { OAuth2ScopeAttributesResolver } from '../scope/resolver.ts';
import { OAuth2OpenIDClaimsBuilder } from './claims.ts';
import type { OpenIDUserInfo } from './types.ts';

/**
 * The OIDC Core 5.3.2 userinfo claims of a token's subject, narrowed to what
 * the token's scopes cover. `sub` is always present: a relying party must
 * discard a response without it.
 *
 * A client subject is refused. Userinfo describes an end user, and a relying
 * party reads a successful answer as one having signed in.
 */
export function buildOpenIDUserInfo(identity: Identity, scopes: string[]) : OpenIDUserInfo {
    if (identity.type !== OAuth2SubKind.USER) {
        throw new PermissionError({ message: 'The userinfo endpoint serves user tokens only.' });
    }

    const attributes = new OAuth2ScopeAttributesResolver().resolveForUser(scopes);
    const claims = new OAuth2OpenIDClaimsBuilder().fromUser(
        pickRecord(identity.data, attributes as (keyof User)[]) as User,
    );

    return { ...claims, sub: identity.data.id };
}
