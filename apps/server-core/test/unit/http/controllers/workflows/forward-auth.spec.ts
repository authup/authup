/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { X509Certificate, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { request as createHTTPRequest } from 'node:http';
import { BuiltInPolicyType } from '@authup/access';
import type {
    Client,
    Permission,
    Realm,
    TrustAnchor,
} from '@authup/core-kit';
import { buildClientCertificateURI } from '@authup/core-kit';
import {
    BasicConstraintsExtension,
    SubjectAlternativeNameExtension,
    X509CertificateGenerator,
} from '@peculiar/x509';
import type { JsonGeneralName } from '@peculiar/x509';
import { createNoopLogger } from '@authup/server-kit';
import type { Logger } from '@authup/server-kit';
import {
    afterAll,
    afterEach,
    beforeAll,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { ClientCertificateIdentityEntity } from '../../../../../src/adapters/database/domains/index.ts';
import { TrustAnchorRepositoryAdapter } from '../../../../../src/app/modules/database/repositories/index.ts';
import { LoggerInjectionKey } from '../../../../../src/app/modules/logger/index.ts';
import type { TestHTTPApplication } from '../../../../app/index.ts';
import { createTestApplication } from '../../../../app/index.ts';
import {
    createFakeClient,
    createFakePermission,
    createFakeRealm,
    createFakeRole,
    httpRequest,
} from '../../../../utils/index.ts';

function readCertificate(name: string): string {
    return readFileSync(new URL(`../../../../data/certificates/${name}`, import.meta.url), 'utf8');
}

const CA_PEM = readCertificate('certificate.pem');
const LEAF_PEM = readCertificate('client-direct-leaf.pem');
const UNKNOWN_LEAF_PEM = readCertificate('non-ca-certificate.pem');

function certificateHeaders(pem: string): Record<string, string> {
    return { 'client-cert': `:${new X509Certificate(pem).raw.toBase64()}:` };
}

const CERTIFICATE = certificateHeaders(LEAF_PEM);

function recordWarnings(suite: TestHTTPApplication, warnings: string[]) {
    const logger = createNoopLogger();

    logger.warn = ((message: unknown) => {
        // a suite on a shared database logs warnings about the rows of other specs
        if (String(message).startsWith('Forward auth refused')) {
            warnings.push(String(message));
        }

        return logger;
    }) as Logger['warn'];
    suite.container.register(LoggerInjectionKey, { useValue: logger });
}

async function createTLSClient(suite: TestHTTPApplication, realmId: string) {
    const { data: trustAnchor } = await suite.client.trustAnchor.create({
        name: 'forward-auth-ca',
        certificate: CA_PEM,
        realmId,
    });
    const { data: client } = await suite.client.client.create(createFakeClient({
        authMethod: 'tls',
        secret: null,
        realmId,
    }));

    await suite.client.clientCertificateIdentity.create({
        clientId: client.id,
        trustAnchorId: trustAnchor.id,
        type: 'subject',
        certificate: LEAF_PEM,
    });

    return { client, trustAnchor };
}

async function createPermission(suite: TestHTTPApplication, data: Partial<Permission> = {}) {
    const { data: permission } = await suite.client.permission.create(createFakePermission(data));

    return permission;
}

describe('GET /forward-auth', () => {
    const suite = createTestApplication({
        config: (config) => {
            config.certificateSource = 'standard';
            config.forwardAuthEnabled = true;
        },
    });

    const warnings: string[] = [];

    let realm: Realm;
    let client: Client;
    let trustAnchor: TrustAnchor;
    let permission: Permission;
    let query: string;
    let bearer: string;

    beforeAll(async () => {
        recordWarnings(suite, warnings);

        await suite.setup();

        realm = (await suite.client.realm.create(createFakeRealm())).data;
        permission = await createPermission(suite);
        ({ client, trustAnchor } = await createTLSClient(suite, realm.id));
        await suite.client.clientPermission.create({ clientId: client.id, permissionId: permission.id });

        query = `?permission=${permission.name}&realm=${realm.name}`;

        const grant = await suite.client.token.createWithPassword({ username: 'admin', password: 'start123' });

        bearer = `Bearer ${grant.access_token}`;
    });

    afterEach(() => {
        warnings.length = 0;
    });

    afterAll(async () => {
        await suite.teardown();
    });

    function check(input: string, headers: Record<string, string> = {}) {
        return httpRequest(suite, 'GET', `/forward-auth${input}`, { headers });
    }

    // `fetch` rewrites dot segments before it sends them
    function checkRaw(path: string, options: { method?: string, headers?: Record<string, string> } = {}) {
        const { hostname, port } = new URL(suite.baseURL);

        return new Promise<number>((resolve, reject) => {
            const request = createHTTPRequest({
                hostname,
                port,
                path,
                method: options.method,
                headers: options.headers,
            }, (response) => {
                response.resume();
                resolve(response.statusCode!);
            });

            request.on('error', reject);
            request.end();
        });
    }

    describe('the client', () => {
        it('admits a permitted client', async () => {
            const response = await check(query, CERTIFICATE);

            expect(response.status).toBe(204);
            expect(response.headers.get('x-authup-subject')).toBe(client.id);
            expect(response.headers.get('x-authup-subject-name')).toBe(client.name);
            expect(response.headers.get('cache-control')).toBe('no-store');
            expect(warnings).toEqual([]);
        });

        it('takes the realm by id, too', async () => {
            expect((await check(`?permission=${permission.name}&realm=${realm.id}`, CERTIFICATE)).status).toBe(204);
        });

        it('looks in the master realm when none is named', async () => {
            const { data: master } = await suite.client.realm.getOne('master');

            // another spec file may have left one behind
            await suite.dataSource.getRepository(ClientCertificateIdentityEntity).delete({ realmId: master.id });

            expect((await check(`?permission=${permission.name}`, CERTIFICATE)).status).toBe(401);

            const other = await createTLSClient(suite, master.id);

            try {
                await suite.client.clientPermission.create({ clientId: other.client.id, permissionId: permission.id });

                const response = await check(`?permission=${permission.name}`, CERTIFICATE);

                expect(response.status).toBe(204);
                expect(response.headers.get('x-authup-subject')).toBe(other.client.id);
            } finally {
                await suite.client.client.delete(other.client.id);
                await suite.client.trustAnchor.delete(other.trustAnchor.id);
            }
        });

        it('refuses without a certificate', async () => {
            const response = await check(query);

            expect(response.status).toBe(401);
            expect(await response.text()).toBe('');
        });

        it.each([
            ['a malformed header', { 'client-cert': 'nonsense' }],
            ['a chain without a leaf', { 'client-cert-chain': CERTIFICATE['client-cert']! }],
            ['the header of another source', { 'x-forwarded-tls-client-cert': encodeURIComponent(LEAF_PEM) }],
            ['two leaves', { 'client-cert': `${CERTIFICATE['client-cert']}, ${CERTIFICATE['client-cert']}` }],
        ])('refuses %s', async (_name, headers) => {
            expect((await check(query, headers)).status).toBe(401);
        });

        it.each([
            'unknown-realm',
            '00000000-0000-4000-8000-000000000099',
            'master',
        ])('refuses in the realm %j', async (name) => {
            expect((await check(`?permission=${permission.name}&realm=${name}`, CERTIFICATE)).status).toBe(401);
        });

        it('refuses a repeated and an empty realm', async () => {
            expect((await check(`?permission=${permission.name}&realm=`, CERTIFICATE)).status).toBe(400);
            expect((await check(`${query}&realm=${realm.name}`, CERTIFICATE)).status).toBe(400);
        });

        it('refuses a deactivated client on the next request', async () => {
            try {
                await suite.client.client.update(client.id, { active: false });
                expect((await check(query, CERTIFICATE)).status).toBe(401);
            } finally {
                await suite.client.client.update(client.id, { active: true });
            }

            expect((await check(query, CERTIFICATE)).status).toBe(204);
        });

        it('refuses a client that does not authenticate by certificate', async () => {
            try {
                await suite.client.client.update(client.id, { authMethod: 'none' });
                expect((await check(query, CERTIFICATE)).status).toBe(401);
            } finally {
                await suite.client.client.update(client.id, { authMethod: 'tls' });
            }

            expect((await check(query, CERTIFICATE)).status).toBe(204);
        });

        it('refuses a disabled trust anchor on the next request', async () => {
            try {
                await suite.client.trustAnchor.update(trustAnchor.id, { enabled: false });
                expect((await check(query, CERTIFICATE)).status).toBe(401);
            } finally {
                await suite.client.trustAnchor.update(trustAnchor.id, { enabled: true });
            }

            expect((await check(query, CERTIFICATE)).status).toBe(204);
        });

        it('answers a failing repository with a server error', async () => {
            const spy = vi.spyOn(TrustAnchorRepositoryAdapter.prototype, 'findManyBy')
                .mockRejectedValue(new Error('connection lost'));

            try {
                expect((await check(query, CERTIFICATE)).status).toBe(500);
            } finally {
                spy.mockRestore();
            }
        });
    });

    describe('a name of the certificate', () => {
        const NAMES = {
            dns: { type: 'dns', value: 'etl.example.com' },
            uri: { type: 'url', value: 'spiffe://example.org/etl' },
        } as const;

        let names: Realm;
        let anchor: TrustAnchor;
        let issue: (...names: JsonGeneralName[]) => Promise<Record<string, string>>;
        let clients: Record<keyof typeof NAMES, Client>;

        beforeAll(async () => {
            const algorithm = {
                name: 'ECDSA',
                namedCurve: 'P-256',
                hash: 'SHA-256',
            };
            const keys = await crypto.subtle.generateKey(algorithm, true, ['sign', 'verify']);
            const ca = await X509CertificateGenerator.createSelfSigned({
                name: 'CN=Names CA',
                keys,
                signingAlgorithm: algorithm,
                extensions: [new BasicConstraintsExtension(true, undefined, true)],
            });

            issue = async (...items) => {
                const certificate = await X509CertificateGenerator.create({
                    subject: 'CN=any',
                    issuer: ca.subject,
                    publicKey: keys.publicKey,
                    signingKey: keys.privateKey,
                    signingAlgorithm: algorithm,
                    extensions: [new SubjectAlternativeNameExtension(items)],
                });

                return certificateHeaders(certificate.toString('pem'));
            };

            names = (await suite.client.realm.create(createFakeRealm())).data;
            anchor = (await suite.client.trustAnchor.create({
                name: 'names-ca',
                certificate: ca.toString('pem'),
                realmId: names.id,
            })).data;

            const build = async (type: keyof typeof NAMES) => {
                const { data } = await suite.client.client.create(createFakeClient({
                    authMethod: 'tls',
                    secret: null,
                    realmId: names.id,
                }));

                await suite.client.clientPermission.create({ clientId: data.id, permissionId: permission.id });
                await suite.client.clientCertificateIdentity.create({
                    clientId: data.id,
                    trustAnchorId: anchor.id,
                    type,
                    value: NAMES[type].value,
                });

                return data;
            };

            clients = { dns: await build('dns'), uri: await build('uri') };
        });

        const checkNames = (headers: Record<string, string>) => check(`?permission=${permission.name}&realm=${names.name}`, headers);

        it.each(['dns', 'uri'] as const)('admits a client by its %s', async (type) => {
            const response = await checkNames(await issue({ type: 'dns', value: 'other.example.com' }, NAMES[type]));

            expect(response.status).toBe(204);
            expect(response.headers.get('x-authup-subject')).toBe(clients[type].id);
        });

        it('admits a client without an identity by its own URI, like the token endpoint', async () => {
            const { data: plain } = await suite.client.client.create(createFakeClient({
                authMethod: 'tls',
                secret: null,
                realmId: names.id,
            }));
            const headers = await issue({ type: 'url', value: buildClientCertificateURI(plain.id) });

            expect((await checkNames(headers)).status).toBe(403);

            await suite.client.clientPermission.create({ clientId: plain.id, permissionId: permission.id });

            const response = await checkNames(headers);

            expect(response.status).toBe(204);
            expect(response.headers.get('x-authup-subject')).toBe(plain.id);

            await suite.client.clientCertificateIdentity.create({
                clientId: plain.id,
                trustAnchorId: anchor.id,
                type: 'dns',
                value: 'plain.example.com',
            });

            expect((await checkNames(headers)).status).toBe(401);
        });

        it('refuses the URI of a client of another realm, of another method and of none', async () => {
            const { data: secret } = await suite.client.client.create(createFakeClient({ realmId: names.id }));
            const { data: plain } = await suite.client.client.create(createFakeClient({
                authMethod: 'tls',
                secret: null,
                realmId: names.id,
            }));

            await suite.client.clientPermission.create({ clientId: plain.id, permissionId: permission.id });

            for (const id of [
                client.id,
                secret.id,
                '00000000-0000-4000-8000-000000000099',
                plain.id.toUpperCase(),
                plain.name,
            ]) {
                const response = await checkNames(await issue({ type: 'url', value: buildClientCertificateURI(id) }));

                expect(response.status).toBe(401);
            }
        });

        it('refuses a name no client has', async () => {
            const headers = await issue({ type: 'dns', value: '*.example.com' }, { type: 'url', value: NAMES.dns.value });

            expect((await checkNames(headers)).status).toBe(401);
        });

        it('refuses a certificate that names two clients', async () => {
            const response = await checkNames(await issue(NAMES.dns, NAMES.uri));

            expect(response.status).toBe(401);
            expect(response.headers.get('x-authup-subject')).toBeNull();
            expect(warnings).toHaveLength(1);
        });
    });

    describe('the permission', () => {
        it('admits every active client when none is named', async () => {
            const response = await check(`?realm=${realm.name}`, CERTIFICATE);

            expect(response.status).toBe(204);
            expect(response.headers.get('x-authup-subject')).toBe(client.id);
            expect((await check(`?realm=${realm.name}`)).status).toBe(401);
            expect((await check(`?realm=${realm.name}`, { authorization: bearer })).status).toBe(401);
        });

        it.each([
            'permisson=import',
            'Permission=import',
            'permissions=import',
            'scope=import',
            'permission[]=import',
            'permission[constructor]=import',
            'constructor=import',
            '__proto__=import',
            '=import',
            'permission%00=import',
        ])('refuses the unknown parameter %s instead of admitting without a permission', async (parameter) => {
            expect((await check(`?${parameter}&realm=${realm.name}`, CERTIFICATE)).status).toBe(400);
        });

        it('refuses an empty, a repeated and a nested one', async () => {
            expect((await check(`?permission&realm=${realm.name}`, CERTIFICATE)).status).toBe(400);
            expect((await check(`?permission=&realm=${realm.name}`, CERTIFICATE)).status).toBe(400);
            expect((await check(`${query}&permission=${permission.name}`, CERTIFICATE)).status).toBe(400);
            expect((await check(`?permission[name]=${permission.name}&realm=${realm.name}`, CERTIFICATE)).status).toBe(400);
        });

        it('refuses one the client does not hold', async () => {
            const response = await check(`?permission=user_read&realm=${realm.name}`, CERTIFICATE);

            expect(response.status).toBe(403);
            expect(await response.text()).toBe('');
            expect(response.headers.get('x-authup-subject')).toBeNull();
        });

        it('refuses an unknown one', async () => {
            expect((await check(`?permission=nope&realm=${realm.name}`, CERTIFICATE)).status).toBe(403);
        });

        it('refuses one that is not granted, even when no policy restricts it', async () => {
            const open = await createPermission(suite);
            const { data: bound } = await suite.client.permissionPolicy.getMany({ filters: { permissionId: open.id } });

            for (const row of bound) {
                await suite.client.permissionPolicy.delete(row.id);
            }

            const openQuery = `?permission=${open.name}&realm=${realm.name}`;

            expect((await check(openQuery, CERTIFICATE)).status).toBe(403);
            expect(warnings[0]).toContain('not granted');

            await suite.client.clientPermission.create({ clientId: client.id, permissionId: open.id });

            expect((await check(openQuery, CERTIFICATE)).status).toBe(204);
        });

        it('takes one held through a role', async () => {
            const held = await createPermission(suite);
            const { data: role } = await suite.client.role.create(createFakeRole({ realmId: null }));

            await suite.client.rolePermission.create({ roleId: role.id, permissionId: held.id });

            const heldQuery = `?permission=${held.name}&realm=${realm.name}`;

            expect((await check(heldQuery, CERTIFICATE)).status).toBe(403);

            const { data: clientRole } = await suite.client.clientRole.create({ clientId: client.id, roleId: role.id });

            expect((await check(heldQuery, CERTIFICATE)).status).toBe(204);

            await suite.client.clientRole.delete(clientRole.id);

            expect((await check(heldQuery, CERTIFICATE)).status).toBe(403);
        });

        it('names the global definition, never one of the realm', async () => {
            const owned = await createPermission(suite, { realmId: realm.id });

            await suite.client.clientPermission.create({ clientId: client.id, permissionId: owned.id });

            expect((await check(`?permission=${owned.name}&realm=${realm.name}`, CERTIFICATE)).status).toBe(403);
        });

        it.each([
            ['the realm', () => ({ realmId: realm.id })],
            ['the client', () => ({ realmId: realm.id, clientId: client.id })],
        ] as [string, () => Partial<Permission>][])('takes no permission of %s for the global one of its name', async (_name, owner) => {
            const global = await createPermission(suite);
            const owned = await createPermission(suite, { name: global.name, ...owner() });
            const globalQuery = `?permission=${global.name}&realm=${realm.name}`;

            await suite.client.clientPermission.create({ clientId: client.id, permissionId: owned.id });
            expect((await check(globalQuery, CERTIFICATE)).status).toBe(403);

            await suite.client.clientPermission.create({ clientId: client.id, permissionId: global.id });
            expect((await check(globalQuery, CERTIFICATE)).status).toBe(204);
        });

        it('refuses one whose policy needs data the request does not have', async () => {
            const restricted = await createPermission(suite);
            const { data: policy } = await suite.client.policy.create({
                name: `names-${restricted.name}`,
                type: BuiltInPolicyType.ATTRIBUTE_NAMES,
                names: ['name'],
                realmId: null,
            });

            await suite.client.clientPermission.create({
                clientId: client.id,
                permissionId: restricted.id,
                policyId: policy.id,
            });

            expect((await check(`?permission=${restricted.name}&realm=${realm.name}`, CERTIFICATE)).status).toBe(403);
        });
    });

    describe('every other way in', () => {
        it.each([
            '/forward-auth',
            '/forward-auth/',
            '/forward-auth//',
            '/FORWARD-AUTH',
            '//forward-auth',
            '/forward%2Dauth',
            '/%66orward-auth',
            '/forward-auth%2F',
            '/forward-auth;a=b',
            '/./forward-auth',
            '/token/../forward-auth',
            '/%2e/forward-auth',
            '/realms/master/forward-auth',
        ])('never admits a bearer on %s', async (path) => {
            for (const method of ['GET', 'HEAD']) {
                const status = await checkRaw(`${path}?permission=user_read`, {
                    method,
                    headers: { authorization: bearer },
                });

                expect(status).toBeGreaterThanOrEqual(400);
            }
        });

        it.each(['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'])('refuses the method %s', async (method) => {
            for (const path of ['/forward-auth', '/forward-auth/', '/FORWARD-AUTH']) {
                expect(await checkRaw(`${path}${query}`, { method, headers: CERTIFICATE })).toBe(405);
            }
        });

        it('refuses a CORS preflight', async () => {
            expect(await checkRaw(`/forward-auth${query}`, {
                method: 'OPTIONS',
                headers: {
                    origin: 'https://example.com',
                    'access-control-request-method': 'GET',
                },
            })).toBe(405);
        });

        it('answers HEAD like GET', async () => {
            expect(await checkRaw(`/forward-auth${query}`, { method: 'HEAD', headers: CERTIFICATE })).toBe(204);
            expect(await checkRaw(`/forward-auth${query}`, { method: 'HEAD' })).toBe(401);
        });

        it.each([
            'Digest x',
            'Bearer not-a-token',
            'Basic bm9wZTpub3Bl',
            'nonsense',
        ])('ignores the Authorization header %j', async (authorization) => {
            expect((await check(query, { ...CERTIFICATE, authorization })).status).toBe(204);
            expect((await check(query, { authorization })).status).toBe(401);
        });

        it('ignores the conditions of the checked request', async () => {
            const headers = {
                ...CERTIFICATE,
                'if-none-match': '*',
                'if-modified-since': new Date().toUTCString(),
                range: 'bytes=0-1',
            };

            expect((await check(query, headers)).status).toBe(204);
        });
    });

    describe('the log', () => {
        it('names the reason and the subject of a refusal once, never the certificate', async () => {
            const headers = certificateHeaders(UNKNOWN_LEAF_PEM);

            await check(query, headers);

            expect(warnings).toHaveLength(1);
            expect(warnings[0]).toContain(JSON.stringify(new X509Certificate(UNKNOWN_LEAF_PEM).subject.split('\n')[0]).slice(1, -1));
            expect(warnings[0]).toContain(createHash('sha256').update(new X509Certificate(UNKNOWN_LEAF_PEM).raw).digest('base64url'));
            expect(warnings[0]).not.toContain(headers['client-cert']!.slice(1, 40));
            expect(warnings[0]).not.toContain('\n');
        });

        it('names the client and the permission of a denial', async () => {
            await check(`?permission=user_read&realm=${realm.name}`, CERTIFICATE);

            expect(warnings).toHaveLength(1);
            expect(warnings[0]).toContain(client.id);
            expect(warnings[0]).toContain('user_read');
            expect(warnings[0]).not.toContain('could not be resolved');
        });

        it('tells a permission that does not exist from one that is not held', async () => {
            await check(`?permission=nope%0Aforged&realm=${realm.name}`, CERTIFICATE);

            expect(warnings).toHaveLength(1);
            expect(warnings[0]).toContain('could not be resolved');
            expect(warnings[0]).not.toContain('\n');
        });

        it('names what a policy of the permission missed', async () => {
            const bound = await createPermission(suite);
            const { data: policy } = await suite.client.policy.create({
                name: `names-${bound.name}`,
                type: BuiltInPolicyType.ATTRIBUTE_NAMES,
                names: ['name'],
                realmId: null,
            });

            await suite.client.permissionPolicy.create({ permissionId: bound.id, policyId: policy.id });
            await suite.client.clientPermission.create({ clientId: client.id, permissionId: bound.id });

            expect((await check(`?permission=${bound.name}&realm=${realm.name}`, CERTIFICATE)).status).toBe(403);
            expect(warnings).toHaveLength(1);
            expect(warnings[0]).toMatch(/attributes/i);
        });
    });
});

describe('GET /forward-auth without the query middleware', () => {
    const suite = createTestApplication({
        config: (config) => {
            config.certificateSource = 'standard';
            config.forwardAuthEnabled = true;
            config.middlewareQuery = false;
        },
    });

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('still reads the permission and the realm', async () => {
        const { data: realm } = await suite.client.realm.create(createFakeRealm());
        const permission = await createPermission(suite);
        const { client } = await createTLSClient(suite, realm.id);
        const request = (input: string) => httpRequest(suite, 'GET', `/forward-auth${input}`, { headers: CERTIFICATE });

        expect((await request(`?permission=${permission.name}&realm=${realm.name}`)).status).toBe(403);

        await suite.client.clientPermission.create({ clientId: client.id, permissionId: permission.id });

        expect((await request(`?permission=${permission.name}&realm=${realm.name}`)).status).toBe(204);
        expect((await request(`?permission=${permission.name}`)).status).toBe(401);
    });
});

describe('GET /forward-auth with rate limits', () => {
    const suite = createTestApplication({
        config: (config) => {
            config.certificateSource = 'standard';
            config.forwardAuthEnabled = true;
            config.middlewareRateLimit = true;
            config.rateLimitAnonymousMax = 5;
            config.trustProxy = 1;
        },
    });

    const warnings: string[] = [];

    let query: string;

    beforeAll(async () => {
        recordWarnings(suite, warnings);

        await suite.setup();

        const { data: realm } = await suite.client.realm.create(createFakeRealm());
        const permission = await createPermission(suite);
        const { client } = await createTLSClient(suite, realm.id);

        await suite.client.clientPermission.create({ clientId: client.id, permissionId: permission.id });

        query = `?permission=${permission.name}&realm=${realm.name}`;
    });

    afterAll(async () => {
        await suite.teardown();
    });

    async function burst(address: string, headers: Record<string, string> = {}) {
        const statuses: number[] = [];

        for (let i = 0; i < 10; i++) {
            const response = await httpRequest(suite, 'GET', `/forward-auth${query}`, {
                headers: {
                    'x-forwarded-for': address,
                    ...headers,
                },
            });

            statuses.push(response.status);
        }

        return statuses;
    }

    it('counts a known client against its own budget', async () => {
        expect(await burst('203.0.113.7')).toContain(429);
        expect(await burst('203.0.113.7', CERTIFICATE)).toEqual(Array.from({ length: 10 }, () => 204));
    });

    it('logs a refusal only within the budget of the address', async () => {
        warnings.length = 0;

        expect(await burst('203.0.113.8')).toEqual([
            ...Array.from({ length: 5 }, () => 401),
            ...Array.from({ length: 5 }, () => 429),
        ]);
        expect(warnings).toHaveLength(5);
    });
});

describe('GET /forward-auth while it is off', () => {
    const suite = createTestApplication({
        config: (config) => {
            config.certificateSource = 'standard';
        },
    });

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('answers 404', async () => {
        expect((await httpRequest(suite, 'GET', '/forward-auth?permission=user_read', { headers: CERTIFICATE })).status).toBe(404);
    });
});
