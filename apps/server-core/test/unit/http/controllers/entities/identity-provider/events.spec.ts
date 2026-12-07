/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EntityType, IDENTITY_PROVIDER_PROPERTY_NAMES_ALL } from '@authup/core-kit';
import type { DomainEventPublishContext, DomainEventPublisher } from '@authup/server-kit';
import type { DataSource } from 'typeorm';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { IdentityProviderAttributeEntity } from '../../../../../../src/adapters/database/index.ts';
import { DatabaseInjectionKey } from '../../../../../../src/app/modules/database/index.ts';
import { createTestApplication } from '../../../../../app/index.ts';
import {
    createFakeLdapIdentityProvider,
    createFakeOAuth2IdentityProvider,
} from '../../../../../utils/index.ts';

const suite = createTestApplication();

describe('src/http/controllers/identity-provider (domain events)', () => {
    let dataSource: DataSource;
    let published: DomainEventPublishContext[];

    beforeAll(async () => {
        await suite.setup();

        dataSource = suite.container.resolve(DatabaseInjectionKey.DataSource);

        const publisher = suite.container.resolve(DatabaseInjectionKey.DomainEventPublisher) as DomainEventPublisher;

        publisher.register({
            async handle(ctx) {
                published.push(ctx);
            },
        });
    });

    beforeEach(() => {
        published = [];
    });

    afterAll(async () => {
        await suite.teardown();
    });

    async function storedBlobs(providerId: string): Promise<string[]> {
        const rows = await dataSource
            .getRepository(IdentityProviderAttributeEntity)
            .findBy({ providerId });

        return rows
            .filter((row) => row.name === 'clientSecret' || row.name === 'password')
            .map((row) => row.value!);
    }

    function providerEvents() {
        return published.filter((ctx) => ctx.content.type === EntityType.IDENTITY_PROVIDER);
    }

    function expectNoSettings(ctx: DomainEventPublishContext, secrets: string[]) {
        for (const payload of [ctx.content.data, ctx.dataPrevious]) {
            if (!payload) {
                continue;
            }

            for (const name of IDENTITY_PROVIDER_PROPERTY_NAMES_ALL) {
                expect(payload).not.toHaveProperty(name);
            }
        }

        const serialized = JSON.stringify([ctx.content, ctx.dataPrevious]);

        expect(serialized).not.toMatch(/"v1\./);

        for (const secret of secrets) {
            expect(serialized).not.toContain(secret);
        }
    }

    it('publishes no OAuth2 setting on create and update', async () => {
        const input = createFakeOAuth2IdentityProvider();
        const { data: created } = await suite.client.identityProvider.create(input);

        await suite.client.identityProvider.update(created.id, { ...input, clientSecret: 'rotated-secret' });

        const events = providerEvents();

        expect(events.map((ctx) => ctx.content.event)).toEqual(['created', 'updated']);
        expect(events[0].content.data.id).toEqual(created.id);

        const secrets = [input.clientSecret, 'rotated-secret', ...await storedBlobs(created.id)];

        for (const ctx of events) {
            expectNoSettings(ctx, secrets);
        }
    });

    it('publishes no LDAP setting on create and update', async () => {
        const input = createFakeLdapIdentityProvider();
        const { data: created } = await suite.client.identityProvider.create(input);

        await suite.client.identityProvider.update(created.id, { ...input, password: 'rotated-password' });

        const events = providerEvents();

        expect(events.map((ctx) => ctx.content.event)).toEqual(['created', 'updated']);

        const secrets = [input.password, 'rotated-password', ...await storedBlobs(created.id)];

        for (const ctx of events) {
            expectNoSettings(ctx, secrets);
        }
    });
});
