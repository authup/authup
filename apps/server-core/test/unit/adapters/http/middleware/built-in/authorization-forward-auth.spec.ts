/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { X509Certificate } from '@peculiar/x509';
import { PermissionMemoryProvider } from '@authup/access';
import type { Client } from '@authup/core-kit';
import { IdentityType, ScopeName } from '@authup/core-kit';
import { createNoopLogger } from '@authup/server-kit';
import type { Logger } from '@authup/server-kit';
import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { ForwardAuthController } from '../../../../../../src/adapters/http/controllers/workflows/index.ts';
import {
    describeCertificateSubject,
    isForwardAuthPath,
} from '../../../../../../src/adapters/http/middleware/built-in/authorization/forward-auth.ts';
import { AuthorizationMiddleware } from '../../../../../../src/adapters/http/middleware/built-in/authorization/module.ts';
import {
    setRequestIdentity,
    setRequestScopes,
    useRequestForwardAuthClient,
    useRequestIdentity,
} from '../../../../../../src/adapters/http/request/index.ts';
import { PolicyTypeRegistry } from '../../../../../../src/core/security/policy/registry.ts';
import { FakeSessionRepository } from '../../../../core/entities/session/fake-repository.ts';
import {
    FakeIdentityPermissionProvider,
    FakeIdentityResolver,
    FakeOAuth2TokenVerifier,
    FakeSessionManager,
} from '../../../../core/helpers/index.ts';
import { createFakeEvent } from '../../request/fake-event.ts';

const CERTIFICATE_HEADER = encodeURIComponent(readFileSync(
    new URL('../../../../../data/certificates/client-direct-leaf.pem', import.meta.url),
    'utf8',
));

const REALM_ID = randomUUID();

function createClient(data: Partial<Client> = {}): Client {
    return {
        id: randomUUID(),
        name: 'etl',
        active: true,
        authMethod: 'tls',
        realmId: REALM_ID,
        ...data,
    } as Client;
}

describe('the forward-auth branch of the authorization middleware', () => {
    const resolveClientId = vi.fn<(realmId: string) => Promise<string | null>>();
    const resolveId = vi.fn<(key: string) => Promise<string | null>>();

    let client: Client;
    let warnings: string[];
    let tokenVerifier: FakeOAuth2TokenVerifier;
    let identityResolver: FakeIdentityResolver;
    let middleware: AuthorizationMiddleware;

    beforeEach(() => {
        client = createClient();
        warnings = [];
        tokenVerifier = new FakeOAuth2TokenVerifier();
        identityResolver = new FakeIdentityResolver();
        identityResolver.setIdentity({ type: IdentityType.CLIENT, data: client });
        resolveClientId.mockReset().mockResolvedValue(client.id);
        resolveId.mockReset().mockResolvedValue(REALM_ID);

        const logger = createNoopLogger();

        logger.warn = ((message: unknown) => {
            warnings.push(String(message));

            return logger;
        }) as Logger['warn'];

        middleware = new AuthorizationMiddleware({
            identityResolver,
            identityPermissionProvider: new FakeIdentityPermissionProvider(),
            sessionManager: new FakeSessionManager(),
            sessionRepository: new FakeSessionRepository(),
            oauth2TokenVerifier: tokenVerifier,
            permissionProvider: new PermissionMemoryProvider(),
            policyTypes: new PolicyTypeRegistry(),
            forwardAuth: {
                certificateValidator: {
                    resolveClientId,
                    validateForAuthentication: vi.fn(),
                    validateForBinding: vi.fn(),
                },
                realmRepository: { resolveId },
            },
            logger,
            options: { baseURL: 'https://authup.test', certificateSource: 'forwarded' },
        });
    });

    function createEvent(query: Record<string, unknown> = {}) {
        return createFakeEvent({
            path: '/forward-auth',
            headers: {
                authorization: 'Bearer foreign',
                'x-forwarded-tls-client-cert': CERTIFICATE_HEADER,
            },
            query,
        });
    }

    it('sets the proved client and never reads the Authorization header', async () => {
        const event = createEvent();

        await middleware.run(event);

        expect(useRequestForwardAuthClient(event)).toBe(client);
        expect(useRequestIdentity(event)?.id).toBe(client.id);
        expect(tokenVerifier.verifyCalls).toHaveLength(0);
        expect(resolveId).toHaveBeenCalledWith('master');
        expect(resolveClientId).toHaveBeenCalledWith(REALM_ID, expect.anything());
        expect(warnings).toEqual([]);
    });

    it.each([
        ['inactive', { active: false }],
        ['of another realm', { realmId: randomUUID() }],
        ['of another authentication method', { authMethod: 'secret' }],
        ['another one than resolved', { id: randomUUID() }],
    ] as [string, Partial<Client>][])('refuses a client that is %s', async (_name, data) => {
        identityResolver.setIdentity({ type: IdentityType.CLIENT, data: { ...client, ...data } });

        const event = createEvent();

        await middleware.run(event);

        expect(useRequestForwardAuthClient(event)).toBeUndefined();
        expect(useRequestIdentity(event)).toBeUndefined();
        expect(warnings).toEqual([expect.stringContaining(`the client ${client.id} is inactive`)]);
    });

    it('never looks up a realm that is not one string', async () => {
        const event = createEvent({ realm: ['master', 'other'] });

        await middleware.run(event);

        expect(resolveId).not.toHaveBeenCalled();
        expect(warnings).toEqual([expect.stringContaining('the realm is unknown')]);
        expect(useRequestForwardAuthClient(event)).toBeUndefined();
    });

    it('raises a failing lookup', async () => {
        resolveClientId.mockRejectedValue(new Error('connection lost'));

        await expect(middleware.run(createEvent())).rejects.toThrow('connection lost');
        expect(warnings).toEqual([]);
    });

    it('leaves every other path alone', async () => {
        const event = createFakeEvent({
            path: '/users',
            headers: { 'x-forwarded-tls-client-cert': CERTIFICATE_HEADER },
        });

        await middleware.run(event);

        expect(resolveClientId).not.toHaveBeenCalled();
        expect(useRequestIdentity(event)).toBeUndefined();
    });
});

describe('ForwardAuthController', () => {
    it('is not admitted by a request identity alone', async () => {
        const event = createFakeEvent();

        setRequestScopes(event, [ScopeName.GLOBAL]);
        setRequestIdentity(event, { type: IdentityType.CLIENT, data: createClient() });

        const response = await new ForwardAuthController({}).check(event, 'etl');

        expect(response.status).toBe(401);
    });
});

describe('isForwardAuthPath', () => {
    it.each(['/forward-auth', '/forward-auth/', '/Forward-Auth', '//forward-auth//'])('covers %s', (path) => {
        expect(isForwardAuthPath(path)).toBe(true);
    });

    it.each(['/', '/forward-auth/x', '/forward-authx', '/realms/master/forward-auth', '/users'])('leaves out %s', (path) => {
        expect(isForwardAuthPath(path)).toBe(false);
    });
});

describe('describeCertificateSubject', () => {
    const describeSubject = (subject: string) => describeCertificateSubject({ subject } as X509Certificate);

    it('quotes the subject', () => {
        expect(describeSubject('CN=Universitätsklinik')).toBe('"CN=Universitätsklinik"');
        expect(describeSubject('CN=a". Forward auth')).toBe('"CN=a\\". Forward auth"');
    });

    it('lets no character through that could forge or hide a line', () => {
        expect(describeSubject('CN=a\nwarn: b')).toBe('unreadable');
        expect(describeSubject('CN=a\u{2028}b‮c')).toBe('"CN=a?b?c"');
    });

    it('is bounded', () => {
        expect(describeSubject(`CN=${'a'.repeat(10_000)}`).length).toBeLessThan(600);
    });
});
