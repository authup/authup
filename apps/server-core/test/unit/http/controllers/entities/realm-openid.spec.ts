/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { Realm } from '@authup/core-kit';
import {
    describe,
    expect,
    it,
} from 'vitest';
import type { Repository } from 'typeorm';
import type { IRealmService } from '../../../../../src/core/index.ts';
import { RealmController } from '../../../../../src/adapters/http/controllers/entities/realm/module.ts';
import type { KeyEntity } from '../../../../../src/adapters/database/domains/index.ts';

function createController(realm: Realm, baseURL = 'https://auth.example.com') {
    const notImplemented = async () => {
        throw new Error('not implemented');
    };
    const service: IRealmService = {
        getOne: async () => realm,
        getMany: notImplemented,
        create: notImplemented,
        update: notImplemented,
        save: notImplemented,
        delete: notImplemented,
    };

    return new RealmController({
        options: {
            baseURL,
            features: {
                registrationEnabled: false,
                passwordRecoveryEnabled: false,
                emailVerificationEnabled: false,
            },
        },
        service,
        keyRepository: {} as Repository<KeyEntity>,
        statsService: { getMany: notImplemented },
    });
}

const realmId = randomUUID();
const realm: Realm = {
    id: realmId,
    name: 'master',
    displayName: null,
    description: null,
    builtIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('RealmController.get', () => {
    it('should carry the realm endpoints under meta for a sub-path base', async () => {
        const controller = createController(realm, 'https://auth.example.com/api');
        const { meta } = await controller.get(realmId);

        expect(meta.endpoints).toEqual({
            issuer: 'https://auth.example.com/api/realms/master',
            openidConfiguration: 'https://auth.example.com/api/realms/master/.well-known/openid-configuration',
            jwks: 'https://auth.example.com/api/realms/master/jwks',
        });
    });
});

describe('RealmController.getOpenIdConfiguration', () => {
    it('should construct issuer from realm name (matching the JWT iss claim format)', async () => {
        const controller = createController(realm);
        const config = await controller.getOpenIdConfiguration(realmId);

        expect(config.issuer).toEqual('https://auth.example.com/realms/master');
    });

    it('should construct jwks_uri from realm name', async () => {
        const controller = createController(realm);
        const config = await controller.getOpenIdConfiguration(realmId);

        expect(config.jwks_uri).toEqual('https://auth.example.com/realms/master/jwks');
    });

    it('should strip a trailing slash from baseURL when building issuer', async () => {
        const controller = createController(realm, 'https://auth.example.com/');
        const config = await controller.getOpenIdConfiguration(realmId);

        expect(config.issuer).toEqual('https://auth.example.com/realms/master');
    });

    it('should resolve realm via service so name and id forms produce the same issuer', async () => {
        const controller = createController(realm);

        const byId = await controller.getOpenIdConfiguration(realmId);
        const byName = await controller.getOpenIdConfiguration('master');

        expect(byId.issuer).toEqual(byName.issuer);
        expect(byId.jwks_uri).toEqual(byName.jwks_uri);
    });

    it('should advertise the revocation endpoint at token/revoke (RFC 7009)', async () => {
        const controller = createController(realm);
        const config = await controller.getOpenIdConfiguration(realmId);

        expect(config.revocation_endpoint).toEqual('https://auth.example.com/token/revoke');
    });

    it('should advertise the supported prompt values', async () => {
        const controller = createController(realm);
        const config = await controller.getOpenIdConfiguration(realmId);

        // `none` (silent auth) is handled by the hosted SSR authorize page
        // (plan 042 item 10) — the kit either auto-consents a built_in client
        // silently or redirects the OIDC error to a verified redirect_uri.
        expect(config.prompt_values_supported).toEqual([
            'none',
            'login',
            'consent',
            'select_account',
        ]);
    });

    it('should advertise the end_session_endpoint', async () => {
        const controller = createController(realm);
        const config = await controller.getOpenIdConfiguration(realmId);

        expect(config.end_session_endpoint).toEqual('https://auth.example.com/logout');
    });

    it('should advertise the supported acr values (urn-style, two coarse levels)', async () => {
        const controller = createController(realm);
        const config = await controller.getOpenIdConfiguration(realmId);

        expect(config.acr_values_supported).toEqual([
            'urn:authup:pwd',
            'urn:authup:mfa',
        ]);
    });
});
