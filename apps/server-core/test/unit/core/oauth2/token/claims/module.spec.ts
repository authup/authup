/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { IdentityType } from '@authup/core-kit';
import type { Identity } from '@authup/core-kit';
import {
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { OAuth2TokenClaimsResolver } from '../../../../../../src/core/oauth2/token/claims/module.ts';
import { FakeRealmRepository } from '../../../entities/realm/fake-repository.ts';
import { FakeIdentityResolver } from '../../../helpers/fake-identity-resolver.ts';

describe('OAuth2TokenClaimsResolver', () => {
    const clientId = randomUUID();

    let identityResolver: FakeIdentityResolver;
    let realmRepository: FakeRealmRepository;
    let resolver: OAuth2TokenClaimsResolver;

    beforeEach(() => {
        identityResolver = new FakeIdentityResolver();
        identityResolver.setIdentity({
            type: IdentityType.CLIENT,
            data: { id: clientId, name: 'web-app' },
        } as Identity);

        realmRepository = new FakeRealmRepository();
        resolver = new OAuth2TokenClaimsResolver({ identityResolver, realmRepository });
    });

    it('should name the realm and the client the ids name', async () => {
        const realm = await realmRepository.resolve(undefined, true);

        const claims = await resolver.resolve({
            realm_id: realm.id,
            realm_name: 'renamed-since',
            client_id: clientId,
            client_name: 'renamed-since',
        });

        expect(claims).toEqual({ realm_name: realm.name, client_name: 'web-app' });
    });

    it('should answer no name for an id that names no record', async () => {
        const claims = await resolver.resolve({ realm_id: randomUUID(), client_id: randomUUID() });

        expect(claims).toEqual({});
    });

    it('should look nothing up for a token without a realm or a client', async () => {
        const claims = await resolver.resolve({ sub: randomUUID() });

        expect(claims).toEqual({});
        expect(identityResolver.resolveCalls).toHaveLength(0);
    });
});
