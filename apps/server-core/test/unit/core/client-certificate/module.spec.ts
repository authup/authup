/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
    AuthorityKeyIdentifierExtension,
    BasicConstraintsExtension,
    ExtendedKeyUsage,
    ExtendedKeyUsageExtension,
    Extension,
    SubjectAlternativeNameExtension,
    X509Certificate,
    X509CertificateGenerator,
} from '@peculiar/x509';
import type { JsonGeneralName } from '@peculiar/x509';
import { IdentityType, buildClientCertificateURI } from '@authup/core-kit';
import type { Client, ClientCertificateIdentity, TrustAnchor } from '@authup/core-kit';
import { ErrorCode } from '@authup/errors';
import { MemoryEntityRepository } from '@repoly/memory';
import {
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { IAppEvent } from 'routup';
import {
    type ClientCertificateEvidence,
    ClientCertificateValidator,
    buildClientCertificateThumbprint,
} from '../../../../src/core/client-certificate/index.ts';
import { extractClientCertificateEvidence } from '../../../../src/adapters/http/request/index.ts';
import { FakeClientCertificateIdentityRepository } from '../entities/client-certificate-identity/fake-repository.ts';
import { FakeIdentityResolver } from '../helpers/index.ts';

const CLIENT_ID = '00000000-0000-4000-8000-000000000072';
const REALM_ID = '00000000-0000-4000-8000-000000000001';

function readCertificate(name: string): string {
    return readFileSync(
        new URL(`../../../data/certificates/${name}`, import.meta.url),
        'utf8',
    );
}

const ROOT_PEM = readCertificate('certificate.pem');
const INTERMEDIATE_PEM = readCertificate('client-intermediate.pem');
const LEAF_PEM = readCertificate('client-leaf.pem');
const DIRECT_LEAF_PEM = readCertificate('client-direct-leaf.pem');
const WRONG_LEAF_PEM = readCertificate('client-wrong-leaf.pem');
const SELF_SIGNED_LEAF_PEM = readCertificate('non-ca-certificate.pem');

function evidence(leafPEM: string, chainPEMs: string[] = []): ClientCertificateEvidence {
    const certificate = new X509Certificate(leafPEM);

    return {
        certificate,
        chain: chainPEMs.map((pem) => new X509Certificate(pem)),
        thumbprint: 'unused-by-validator',
    };
}

function createValidator(enabled = true, crypto?: Crypto) {
    const anchor = {
        certificate: ROOT_PEM,
        enabled,
        realmId: REALM_ID,
    } as TrustAnchor;
    const findManyBy = vi.fn(async () => (enabled ? [anchor] : []));

    return {
        findManyBy,
        validator: new ClientCertificateValidator({
            trustAnchorRepository: { findManyBy },
            identityRepository: new FakeClientCertificateIdentityRepository(),
            identityResolver: new FakeIdentityResolver(),
            crypto,
        }),
    };
}

function client(): Pick<Client, 'id' | 'realmId'> {
    return { id: CLIENT_ID, realmId: REALM_ID };
}

function event(headers: HeadersInit): IAppEvent {
    return { headers: new Headers(headers) } as unknown as IAppEvent;
}

function structured(certificatePEM: string): string {
    return `:${new X509Certificate(certificatePEM).toString('base64')}:`;
}

describe('ClientCertificateValidator', () => {
    it('accepts a directly trusted client certificate with the exact client URI SAN', async () => {
        const { validator, findManyBy } = createValidator();

        await expect(validator.validateForAuthentication(client(), evidence(DIRECT_LEAF_PEM)))
            .resolves.toBeUndefined();
        expect(findManyBy).toHaveBeenCalledWith({ realmId: REALM_ID, enabled: true });
    });

    it('accepts a supplied intermediate chain and permits unrelated SAN entries', async () => {
        const { validator } = createValidator();

        await expect(validator.validateForAuthentication(
            client(),
            evidence(LEAF_PEM, [INTERMEDIATE_PEM]),
        )).resolves.toBeUndefined();
    });

    it('uses the configured WebCrypto provider for certificate signatures', async () => {
        const verify = vi.fn(async () => false);
        const subtle = new Proxy(globalThis.crypto.subtle, {
            get(target, property) {
                if (property === 'verify') {
                    return verify;
                }

                const value = Reflect.get(target, property, target);

                return typeof value === 'function' ? value.bind(target) : value;
            },
        });
        const crypto = {
            getRandomValues: globalThis.crypto.getRandomValues.bind(globalThis.crypto),
            randomUUID: globalThis.crypto.randomUUID.bind(globalThis.crypto),
            subtle,
        } as Crypto;
        const { validator } = createValidator(true, crypto);

        await expect(validator.validateForAuthentication(client(), evidence(DIRECT_LEAF_PEM)))
            .rejects.toThrow();
        expect(verify).toHaveBeenCalled();
    });

    it('rejects a missing intermediate, an untrusted realm, and the wrong client URI', async () => {
        const { validator } = createValidator();
        const { validator: untrustedValidator } = createValidator(false);

        await expect(validator.validateForAuthentication(client(), evidence(LEAF_PEM)))
            .rejects.toThrow();
        await expect(untrustedValidator.validateForAuthentication(client(), evidence(DIRECT_LEAF_PEM)))
            .rejects.toThrow();
        await expect(validator.validateForAuthentication(client(), evidence(WRONG_LEAF_PEM)))
            .rejects.toThrow();
    });

    it('accepts a current self-signed leaf for token binding without trusting its issuer', () => {
        const { validator, findManyBy } = createValidator(false);

        expect(() => validator.validateForBinding(evidence(SELF_SIGNED_LEAF_PEM)))
            .not.toThrow();
        expect(findManyBy).not.toHaveBeenCalled();
    });
});

function bare(pem: string): string {
    return pem.replace(/-----[^-]+-----|\s/g, '');
}

const KEY_ALGORITHM = { name: 'ECDSA', namedCurve: 'P-256' };
const SIGNING_ALGORITHM = { name: 'ECDSA', hash: 'SHA-256' };
const CA_NAME = 'CN=Site CA';
const SUBJECT = 'C=DE, O=UKx, CN=etl';
const DAY = 86_400_000;

type CertificateInput = {
    subject: string,
    issuer: string,
    keys: CryptoKeyPair,
    signingKey: CryptoKey,
    ca?: boolean,
    expired?: boolean,
    usages?: string[],
    pathLength?: number,
    hash?: string,
    extensions?: Extension[],
};

function createKeys(): Promise<CryptoKeyPair> {
    return crypto.subtle.generateKey(KEY_ALGORITHM, true, ['sign', 'verify']);
}

function createCertificate(input: CertificateInput): Promise<X509Certificate> {
    return X509CertificateGenerator.create({
        subject: input.subject,
        issuer: input.issuer,
        notBefore: new Date(Date.now() - (2 * DAY)),
        notAfter: new Date(Date.now() + (input.expired ? -DAY : DAY)),
        publicKey: input.keys.publicKey,
        signingKey: input.signingKey,
        signingAlgorithm: { ...SIGNING_ALGORITHM, ...(input.hash ? { hash: input.hash } : {}) },
        extensions: [
            new BasicConstraintsExtension(!!input.ca, input.pathLength, true),
            ...(input.usages ? [new ExtendedKeyUsageExtension(input.usages)] : []),
            ...(input.extensions ?? []),
        ],
    });
}

/**
 * A certificate signed with RSA-PSS whose signature parameters are no PSS
 * parameters. It still parses, and fails once the algorithm is read.
 */
async function createCertificateWithInvalidSignatureParameters(): Promise<X509Certificate> {
    const keys = await crypto.subtle.generateKey({
        name: 'RSA-PSS',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
    }, true, ['sign', 'verify']);
    const certificate = await X509CertificateGenerator.create({
        subject: SUBJECT,
        issuer: CA_NAME,
        publicKey: keys.publicKey,
        signingKey: keys.privateKey,
        signingAlgorithm: {
            name: 'RSA-PSS',
            hash: 'SHA-256',
            saltLength: 32,
        } as EcdsaParams,
    });
    const raw = Buffer.from(certificate.rawData);
    const oid = Buffer.from(Uint8Array.fromHex('06092a864886f70d01010a'));
    const parameters = raw.lastIndexOf(oid) + oid.length;

    expect(raw[parameters]).toBe(0x30);
    raw[parameters] = 0x31;

    return new X509Certificate(raw);
}

function createRoot(keys: CryptoKeyPair, name = CA_NAME): Promise<X509Certificate> {
    return createCertificate({
        subject: name,
        issuer: name,
        keys,
        signingKey: keys.privateKey,
        ca: true,
    });
}

describe('ClientCertificateValidator with certificate identities', () => {
    let leafKeys: CryptoKeyPair;
    let caKeys: CryptoKeyPair;
    let otherCaKeys: CryptoKeyPair;

    let ca: X509Certificate;
    let otherCa: X509Certificate;
    let leaf: X509Certificate;
    let otherLeaf: X509Certificate;

    let trustAnchorRepository: MemoryEntityRepository<TrustAnchor>;
    let identityRepository: FakeClientCertificateIdentityRepository;
    let identityResolver: FakeIdentityResolver;
    let validator: ClientCertificateValidator;

    function issue(data: Partial<CertificateInput> = {}): Promise<X509Certificate> {
        return createCertificate({
            subject: SUBJECT,
            issuer: CA_NAME,
            keys: leafKeys,
            signingKey: caKeys.privateKey,
            ...data,
        });
    }

    function present(certificate: X509Certificate, chain: X509Certificate[] = []): ClientCertificateEvidence {
        return {
            certificate,
            chain,
            thumbprint: 'unused-by-validator',
        };
    }

    function trust(certificate: X509Certificate, data: Partial<TrustAnchor> = {}): TrustAnchor {
        return trustAnchorRepository.seed({
            certificate: certificate.toString('pem'),
            enabled: true,
            realmId: REALM_ID,
            ...data,
        });
    }

    function identify(trustAnchor: TrustAnchor, data: Partial<ClientCertificateIdentity> = {}): ClientCertificateIdentity {
        return identityRepository.seed({
            clientId: CLIENT_ID,
            trustAnchorId: trustAnchor.id,
            type: 'subject',
            value: SUBJECT,
            realmId: REALM_ID,
            ...data,
        });
    }

    async function expectRefused(input: ClientCertificateEvidence) {
        await expect(validator.validateForAuthentication(client(), input))
            .rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        await expect(validator.resolveClientId(REALM_ID, input)).resolves.toBeNull();
    }

    async function expectAccepted(input: ClientCertificateEvidence) {
        await expect(validator.validateForAuthentication(client(), input)).resolves.toBeUndefined();
        await expect(validator.resolveClientId(REALM_ID, input)).resolves.toBe(CLIENT_ID);
    }

    beforeAll(async () => {
        [leafKeys, caKeys, otherCaKeys] = await Promise.all([createKeys(), createKeys(), createKeys()]);
        [ca, otherCa, leaf, otherLeaf] = await Promise.all([
            createRoot(caKeys),
            createRoot(otherCaKeys, 'CN=Other CA'),
            issue(),
            issue({ issuer: 'CN=Other CA', signingKey: otherCaKeys.privateKey }),
        ]);
    });

    beforeEach(() => {
        trustAnchorRepository = new MemoryEntityRepository<TrustAnchor>();
        identityRepository = new FakeClientCertificateIdentityRepository();
        identityResolver = new FakeIdentityResolver();
        validator = new ClientCertificateValidator({
            trustAnchorRepository,
            identityRepository,
            identityResolver,
        });
    });

    it('accepts a certificate without an authup URI through its identity', async () => {
        identify(trust(ca));

        await expectAccepted(present(leaf));
    });

    it('accepts a supplied intermediate below the anchor of the identity', async () => {
        const intermediateKeys = await createKeys();
        const intermediate = await issue({
            subject: 'CN=Site Sub CA',
            keys: intermediateKeys,
            ca: true,
        });
        const certificate = await issue({ issuer: 'CN=Site Sub CA', signingKey: intermediateKeys.privateKey });

        identify(trust(ca));

        await expectAccepted(present(certificate, [intermediate]));
        await expectRefused(present(certificate));
    });

    it('accepts an intermediate that is the anchor of the identity', async () => {
        const intermediateKeys = await createKeys();
        const intermediate = await issue({
            subject: 'CN=Site Sub CA',
            keys: intermediateKeys,
            ca: true,
        });
        const certificate = await issue({ issuer: 'CN=Site Sub CA', signingKey: intermediateKeys.privateKey });

        identify(trust(intermediate));

        await expectAccepted(present(certificate));
        await expectRefused(present(leaf));
    });

    it('refuses the right subject signed by another enabled anchor of the realm', async () => {
        identify(trust(ca));
        trust(otherCa);

        await expectRefused(present(otherLeaf));
    });

    it('refuses the right subject signed by a CA that only copies the name of the anchor', async () => {
        identify(trust(ca));

        await expectRefused(present(
            await issue({ signingKey: otherCaKeys.privateKey }),
            [await createRoot(otherCaKeys)],
        ));
    });

    it('refuses a matching URI SAN once the client has an identity', async () => {
        const anchor = trust(new X509Certificate(ROOT_PEM));

        await expect(validator.validateForAuthentication(client(), evidence(DIRECT_LEAF_PEM))).resolves.toBeUndefined();

        identify(anchor);

        await expectRefused(evidence(DIRECT_LEAF_PEM));
    });

    it('accepts either of two identities during a CA change', async () => {
        identify(trust(ca));
        identify(trust(otherCa));

        await expectAccepted(present(leaf));
        await expectAccepted(present(otherLeaf));
    });

    it('refuses through a disabled anchor', async () => {
        identify(trust(ca, { enabled: false }));

        await expectRefused(present(leaf));
    });

    it('refuses through an anchor of another realm', async () => {
        identify(trust(ca, { realmId: randomUUID() }));

        await expectRefused(present(leaf));
    });

    it('refuses through an expired anchor', async () => {
        identify(trust(await createCertificate({
            subject: CA_NAME,
            issuer: CA_NAME,
            keys: caKeys,
            signingKey: caKeys.privateKey,
            ca: true,
            expired: true,
        })));

        await expectRefused(present(leaf));
    });

    it('refuses a subject differing only in case', async () => {
        const identity = identify(trust(ca), { value: SUBJECT.toLowerCase() });

        await expectRefused(present(leaf));

        // A case-insensitive collation hands the row out for either spelling.
        vi.spyOn(identityRepository, 'findManyBy').mockResolvedValue([identity]);

        await expectRefused(present(leaf));
    });

    it('checks the purpose and the validity of the certificate', async () => {
        identify(trust(ca));

        await expectAccepted(present(await issue({ usages: [ExtendedKeyUsage.clientAuth] })));
        await expectRefused(present(await issue({ usages: [ExtendedKeyUsage.serverAuth] })));
        await expectRefused(present(await issue({ expired: true })));
        await expectRefused(present(await issue({ ca: true })));
    });

    it('refuses an unsupported critical extension', async () => {
        const build = async (critical: boolean) => present(await issue({ extensions: [new Extension('1.2.3.4', critical, new Uint8Array([5, 0]))] }));

        identify(trust(ca));

        await expectAccepted(await build(false));
        await expectRefused(await build(true));
    });

    it('refuses a weak signature', async () => {
        identify(trust(ca));

        await expectRefused(present(await issue({ hash: 'SHA-1' })));
    });

    it('refuses an intermediate that breaks a path length', async () => {
        const [upperKeys, lowerKeys] = await Promise.all([createKeys(), createKeys()]);
        const lower = await issue({
            subject: 'CN=Lower CA',
            issuer: 'CN=Upper CA',
            keys: lowerKeys,
            signingKey: upperKeys.privateKey,
            ca: true,
        });
        const certificate = await issue({ issuer: 'CN=Lower CA', signingKey: lowerKeys.privateKey });
        const buildUpper = (pathLength: number) => issue({
            subject: 'CN=Upper CA',
            keys: upperKeys,
            ca: true,
            pathLength,
        });

        identify(trust(ca));

        await expectAccepted(present(certificate, [lower, await buildUpper(1)]));
        await expectRefused(present(certificate, [lower, await buildUpper(0)]));
    });

    it('refuses an intermediate that may not issue client certificates', async () => {
        const keys = await createKeys();
        const certificate = await issue({ issuer: 'CN=Site Sub CA', signingKey: keys.privateKey });
        const buildIntermediate = (usage: string) => issue({
            subject: 'CN=Site Sub CA',
            keys,
            ca: true,
            usages: [usage],
        });

        identify(trust(ca));

        await expectAccepted(present(certificate, [await buildIntermediate(ExtendedKeyUsage.clientAuth)]));
        await expectRefused(present(certificate, [await buildIntermediate(ExtendedKeyUsage.serverAuth)]));
    });

    describe('with intermediates of one subject and key', () => {
        const uri = buildClientCertificateURI(CLIENT_ID);

        let certificate: X509Certificate;
        let usable: X509Certificate;
        let unusable: [string, X509Certificate][];

        beforeAll(async () => {
            const keys = await createKeys();
            const buildIntermediate = (data: Partial<CertificateInput> = {}) => issue({
                subject: 'CN=Site Sub CA',
                keys,
                ca: true,
                ...data,
            });

            certificate = await issue({
                issuer: 'CN=Site Sub CA',
                signingKey: keys.privateKey,
                extensions: [new SubjectAlternativeNameExtension([{ type: 'url', value: uri }])],
            });
            usable = await buildIntermediate();
            unusable = [
                ['for servers only', await buildIntermediate({ usages: [ExtendedKeyUsage.serverAuth] })],
                ['expired', await buildIntermediate({ expired: true })],
                ['no CA', await buildIntermediate({ ca: false })],
            ];
        });

        it.each([
            ['with an identity', true],
            ['by the URI rule', false],
        ])('finds the usable one in any order %s', async (_label, withIdentity) => {
            const anchor = trust(ca);

            if (withIdentity) {
                identify(anchor);
            }

            for (const [label, other] of unusable) {
                for (const chain of [[other, usable], [usable, other]]) {
                    await expect(
                        validator.validateForAuthentication(client(), present(certificate, chain)),
                        label,
                    ).resolves.toBeUndefined();
                }

                await expect(validator.validateForAuthentication(client(), present(certificate, [other])), label)
                    .rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
            }
        });

        it('finds the anchor below an issuer that may not issue client certificates', async () => {
            const [upperKeys, lowerKeys] = await Promise.all([createKeys(), createKeys()]);
            const buildUpper = (usages?: string[]) => issue({
                subject: 'CN=Upper CA',
                keys: upperKeys,
                ca: true,
                usages,
            });
            const lower = await issue({
                subject: 'CN=Lower CA',
                issuer: 'CN=Upper CA',
                keys: lowerKeys,
                signingKey: upperKeys.privateKey,
                ca: true,
            });
            const below = await issue({ issuer: 'CN=Lower CA', signingKey: lowerKeys.privateKey });

            identify(trust(ca));

            await expectAccepted(present(below, [
                lower,
                await buildUpper([ExtendedKeyUsage.serverAuth]),
                await buildUpper(),
            ]));
        });

        it('bounds the signature verifications when no path is usable', async () => {
            const chain = await Promise.all(Array.from({ length: 12 }, () => issue({
                subject: CA_NAME,
                keys: caKeys,
                ca: true,
                usages: [ExtendedKeyUsage.serverAuth],
            })));
            const verify = vi.spyOn(crypto.subtle, 'verify');

            try {
                identify(trust(await createCertificate({
                    subject: CA_NAME,
                    issuer: CA_NAME,
                    keys: caKeys,
                    signingKey: caKeys.privateKey,
                    ca: true,
                    expired: true,
                })));

                await expectRefused(present(leaf, chain));
                expect(verify.mock.calls.length).toBeGreaterThan(64);
                expect(verify.mock.calls.length).toBeLessThanOrEqual(128);
            } finally {
                verify.mockRestore();
            }
        });
    });

    it('refuses through an anchor that can not be decoded and tries the next', async () => {
        const broken = await issue({
            subject: CA_NAME,
            keys: caKeys,
            ca: true,
            extensions: [new Extension('2.5.29.15', false, new Uint8Array())],
        });
        const anchor = trust(broken);

        identify(anchor);
        await expectRefused(present(leaf));

        identify(trust(ca));
        await expectAccepted(present(leaf));
    });

    describe('with a certificate that can not be decoded', () => {
        const EXTENSIONS = [
            ['basicConstraints', '2.5.29.19'],
            ['keyUsage', '2.5.29.15'],
            ['extKeyUsage', '2.5.29.37'],
            ['subjectAltName', '2.5.29.17'],
            ['authorityKeyIdentifier', '2.5.29.35'],
        ] as const;

        // The library keeps the extensions read so far, so a second look at
        // the same certificate finds none of them and no error.
        async function expectRefusedRepeatedly(input: ClientCertificateEvidence) {
            await expectRefused(input);
            await expectRefused(input);
            expect(() => validator.validateForBinding(input)).toThrow(expect.objectContaining({ code: ErrorCode.BAD_REQUEST }));
        }

        it.each(EXTENSIONS)('refuses a leaf with a malformed %s extension', async (_name, type) => {
            identify(trust(ca));

            await expectRefusedRepeatedly(present(await issue({ extensions: [new Extension(type, false, new Uint8Array())] })));
        });

        it('refuses a malformed leaf for binding first', async () => {
            const certificate = await issue({ extensions: [new Extension('2.5.29.19', false, new Uint8Array())] });

            expect(() => validator.validateForBinding(present(certificate)))
                .toThrow(expect.objectContaining({ code: ErrorCode.BAD_REQUEST }));
            identify(trust(ca));
            await expectRefused(present(certificate));
        });

        it('refuses malformed RSA-PSS parameters', async () => {
            identify(trust(ca));

            await expectRefusedRepeatedly(present(await createCertificateWithInvalidSignatureParameters()));
        });

        it('refuses a malformed leaf of a client without identities', async () => {
            trust(ca);

            await expectRefused(present(await issue({ extensions: [new Extension('2.5.29.17', false, new Uint8Array())] })));
        });

        it.each(EXTENSIONS)('takes no chain certificate with a malformed %s extension as an issuer', async (_name, type) => {
            const keys = await createKeys();
            const intermediate = {
                subject: 'CN=Site Sub CA',
                keys,
                ca: true,
            };
            const malformed = await issue({ ...intermediate, extensions: [new Extension(type, false, new Uint8Array())] });
            const certificate = await issue({ issuer: 'CN=Site Sub CA', signingKey: keys.privateKey });

            identify(trust(otherCa));
            identify(trust(ca));

            const input = present(certificate, [malformed]);

            await expectRefused(input);
            await expectRefused(input);
            await expectAccepted(present(certificate, [malformed, await issue(intermediate)]));
        });

        it.each(EXTENSIONS)('takes no stored anchor with a malformed %s extension as an issuer', async (_name, type) => {
            const malformed = trust(await issue({
                subject: CA_NAME,
                keys: caKeys,
                ca: true,
                extensions: [new Extension(type, false, new Uint8Array())],
            }));

            // Naming the issuer key makes the issuer's extensions be read.
            const input = present(await issue({ extensions: [await AuthorityKeyIdentifierExtension.create(caKeys.publicKey)] }));

            identify(malformed);

            await expectRefused(input);

            identify(trust(ca));

            await expectAccepted(input);
        });
    });

    describe('with the type of an identity', () => {
        const HOST = 'etl.example.com';
        const ADDRESS = 'spiffe://example.org/Etl';

        function issueWithNames(names: JsonGeneralName[], data: Partial<CertificateInput> = {}): Promise<X509Certificate> {
            return issue({ ...data, extensions: [new SubjectAlternativeNameExtension(names)] });
        }

        it('accepts each type by its own value', async () => {
            const certificate = present(await issueWithNames([
                { type: 'dns', value: HOST },
                { type: 'url', value: ADDRESS },
            ]));
            const anchor = trust(ca);

            for (const [type, value] of [['subject', SUBJECT], ['dns', HOST], ['uri', ADDRESS]] as const) {
                identityRepository.clear();
                identify(anchor, { type, value });

                await expectAccepted(certificate);
                await expectRefused(present(await issue({ subject: 'CN=another' })));
            }
        });

        it('refuses the right value with the wrong type', async () => {
            const name = 'CN=etl';
            const certificate = present(await issueWithNames([
                { type: 'dns', value: HOST },
                { type: 'url', value: ADDRESS },
                { type: 'email', value: 'etl@example.com' },
                { type: 'dn', value: 'CN=inner' },
            ], { subject: name }));
            const anchor = trust(ca);

            for (const [type, value] of [
                ['uri', HOST],
                ['subject', HOST],
                ['dns', ADDRESS],
                ['subject', ADDRESS],
                ['dns', name],
                ['uri', name],
                ['subject', 'CN=inner'],
                ['dns', 'etl@example.com'],
                ['uri', 'etl@example.com'],
            ] as const) {
                identityRepository.clear();
                identify(anchor, { type, value });

                await expectRefused(certificate);
            }
        });

        it('does not read a host name from the subject', async () => {
            identify(trust(ca), { type: 'dns', value: HOST });

            await expectRefused(present(await issue({ subject: `CN=${HOST}` })));
        });

        it.each([
            ['dns', { type: 'dns', value: HOST }],
            ['uri', { type: 'url', value: ADDRESS }],
        ] as const)('refuses the right %s below another anchor', async (type, name) => {
            identify(trust(ca), { type, value: name.value });
            trust(otherCa);

            await expectAccepted(present(await issueWithNames([name])));
            await expectRefused(present(await issueWithNames([name], {
                issuer: 'CN=Other CA',
                signingKey: otherCaKeys.privateKey,
            })));
        });

        it('takes the anchor of the matching identity only', async () => {
            identify(trust(ca), { type: 'dns', value: 'other.example.com' });
            identify(trust(otherCa), { type: 'dns', value: HOST });

            await expectRefused(present(await issueWithNames([{ type: 'dns', value: HOST }])));
        });

        it('accepts any one of several names', async () => {
            identify(trust(ca), { type: 'dns', value: HOST });

            await expectAccepted(present(await issueWithNames([
                { type: 'dns', value: 'first.example.com' },
                { type: 'url', value: ADDRESS },
                { type: 'dns', value: HOST },
                { type: 'dns', value: 'last.example.com' },
            ])));
        });

        it('accepts a certificate without a subject by its name', async () => {
            identify(trust(ca), { type: 'uri', value: ADDRESS });

            await expectAccepted(present(await issueWithNames([{ type: 'url', value: ADDRESS }], { subject: '' })));
        });

        it('compares a host name without case and an address with it', async () => {
            const anchor = trust(ca);

            identify(anchor, { type: 'dns', value: HOST });
            await expectAccepted(present(await issueWithNames([{ type: 'dns', value: HOST.toUpperCase() }])));

            const other = present(await issueWithNames([{ type: 'url', value: ADDRESS.toLowerCase() }]));

            identityRepository.clear();

            const identity = identify(anchor, { type: 'uri', value: ADDRESS });

            await expectRefused(other);

            // A case-insensitive collation hands the row out for either spelling.
            vi.spyOn(identityRepository, 'findManyBy').mockResolvedValue([identity]);

            await expectRefused(other);
        });

        it('never matches a wildcard name', async () => {
            const certificate = present(await issueWithNames([{ type: 'dns', value: '*.example.com' }]));
            const anchor = trust(ca);

            for (const value of ['a.example.com', 'example.com', '*.example.com']) {
                identityRepository.clear();
                identify(anchor, { type: 'dns', value });

                await expectRefused(certificate);
            }
        });

        it('refuses a certificate with its URI only once the client has a dns identity', async () => {
            const certificate = present(await issueWithNames([{ type: 'url', value: buildClientCertificateURI(CLIENT_ID) }]));
            const anchor = trust(ca);

            await expect(validator.validateForAuthentication(client(), certificate)).resolves.toBeUndefined();

            identify(anchor, { type: 'dns', value: HOST });

            await expectRefused(certificate);
        });

        it('pins the URI of the client to one anchor', async () => {
            const name = { type: 'url' as const, value: buildClientCertificateURI(CLIENT_ID) };
            const foreign = present(await issueWithNames([name], {
                issuer: 'CN=Other CA',
                signingKey: otherCaKeys.privateKey,
            }));
            const anchor = trust(ca);

            trust(otherCa);

            await expect(validator.validateForAuthentication(client(), foreign)).resolves.toBeUndefined();

            identify(anchor, { type: 'uri', value: name.value });

            await expectAccepted(present(await issueWithNames([name])));
            await expectRefused(foreign);
        });

        it('resolveClientId answers null when one certificate names two clients', async () => {
            const anchor = trust(ca);
            const certificate = present(await issueWithNames([
                { type: 'dns', value: HOST },
                { type: 'dns', value: 'other.example.com' },
                { type: 'url', value: ADDRESS },
            ]));

            identify(anchor, { type: 'dns', value: HOST });

            const other = identify(anchor, {
                type: 'dns',
                value: 'other.example.com',
                clientId: randomUUID(),
            });

            await expect(validator.resolveClientId(REALM_ID, certificate)).resolves.toBeNull();

            other.type = 'uri';
            other.value = ADDRESS;
            await identityRepository.save(other);

            await expect(validator.resolveClientId(REALM_ID, certificate)).resolves.toBeNull();

            other.type = 'subject';
            other.value = SUBJECT;
            await identityRepository.save(other);

            await expect(validator.resolveClientId(REALM_ID, certificate)).resolves.toBeNull();

            other.value = 'CN=another';
            await identityRepository.save(other);

            await expect(validator.resolveClientId(REALM_ID, certificate)).resolves.toBe(CLIENT_ID);
        });

        it('bounds the names it looks up', async () => {
            const names = Array.from({ length: 101 }, (_, index) => ({ type: 'dns' as const, value: `a${index}.example.com` }));
            const findManyBy = vi.spyOn(identityRepository, 'findManyBy');

            identify(trust(ca), { type: 'dns', value: 'a1.example.com' });

            await expectAccepted(present(await issueWithNames(names.slice(0, 100))));
            expect(findManyBy).toHaveBeenLastCalledWith({ realmId: REALM_ID, value: expect.toSatisfy((value: string[]) => value.length === 101) });

            findManyBy.mockClear();

            await expectRefused(present(await issueWithNames(names)));
            expect(findManyBy).toHaveBeenCalledTimes(1);
            expect(findManyBy).toHaveBeenCalledWith({ clientId: CLIENT_ID });
        });

        it.each([
            ['too many names', [Array.from({ length: 101 }, (_, index) => `a${index}.example.com`)]],
            ['two lists of names', [['a0.example.com'], ['b.example.com']]],
        ])('refuses a certificate with %s whatever identities a client has', async (_label, lists) => {
            const anchor = trust(ca);
            const certificate = present(await issue({ extensions: lists.map((names) => new SubjectAlternativeNameExtension(names.map((value) => ({ type: 'dns' as const, value })))) }));

            identify(anchor);
            await expectRefused(certificate);
            await expectAccepted(present(leaf));

            identify(anchor, { type: 'dns', value: 'a0.example.com' });
            await expectRefused(certificate);
            await expectAccepted(present(leaf));
        });

        it('keeps the URI rule for a client without identities whatever the number of names', async () => {
            const certificate = present(await issueWithNames([
                { type: 'url', value: buildClientCertificateURI(CLIENT_ID) },
                ...Array.from({ length: 101 }, (_, index) => ({ type: 'dns' as const, value: `a${index}.example.com` })),
            ]));

            trust(ca);

            await expect(validator.validateForAuthentication(client(), certificate)).resolves.toBeUndefined();
        });

        it('refuses a certificate with two lists of names', async () => {
            identify(trust(ca), { type: 'dns', value: HOST });

            await expectRefused(present(await issue({
                extensions: [
                    new SubjectAlternativeNameExtension([{ type: 'dns', value: HOST }]),
                    new SubjectAlternativeNameExtension([{ type: 'dns', value: 'other.example.com' }]),
                ],
            })));
        });

        // A constructed or universal string is no dNSName, though other
        // parsers may read the same text from it.
        it.each([0xa2, 0x16, 0x42, 0xc2])('refuses a name with the tag 0x%s', async (tag) => {
            const inner = new TextEncoder().encode(HOST);
            const content = tag === 0xa2 ? [0x16, inner.length, ...inner] : [...inner];
            const extension = new Extension(
                '2.5.29.17',
                false,
                new Uint8Array([0x30, content.length + 2, tag, content.length, ...content]),
            );

            identify(trust(ca), { type: 'dns', value: HOST });

            await expectRefused(present(await issue({ extensions: [extension] })));
        });

        it('ignores an identity of an unknown type', async () => {
            const identity = identify(trust(ca));

            Object.assign(identity, { type: 'email' });
            await identityRepository.save(identity);

            await expectRefused(present(leaf));
        });
    });

    it('refuses the identity of another client', async () => {
        const otherClientId = randomUUID();
        const anchor = trust(ca);

        identify(anchor, { clientId: otherClientId });
        identify(anchor, { value: 'CN=other' });

        await expect(validator.validateForAuthentication(client(), present(leaf)))
            .rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        await expect(validator.resolveClientId(REALM_ID, present(leaf))).resolves.toBe(otherClientId);
    });

    it('tells clients with the same subject apart by the authority', async () => {
        const otherClientId = randomUUID();

        identify(trust(ca));
        identify(trust(otherCa), { clientId: otherClientId });

        await expectAccepted(present(leaf));
        await expect(validator.resolveClientId(REALM_ID, present(otherLeaf))).resolves.toBe(otherClientId);
        await expect(validator.validateForAuthentication(client(), present(otherLeaf)))
            .rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
    });

    it('keeps the URI SAN rule for a client without identities', async () => {
        identify(trust(ca), { clientId: randomUUID() });
        trust(new X509Certificate(ROOT_PEM));

        await expect(validator.validateForAuthentication(client(), evidence(DIRECT_LEAF_PEM))).resolves.toBeUndefined();
        await expect(validator.validateForAuthentication(client(), evidence(WRONG_LEAF_PEM)))
            .rejects.toThrow(buildClientCertificateURI(CLIENT_ID));
        await expect(validator.validateForAuthentication(client(), present(leaf)))
            .rejects.toThrow(buildClientCertificateURI(CLIENT_ID));
    });

    it('resolveClientId answers null for an unknown subject, a self-signed and an expired certificate', async () => {
        identify(trust(ca));

        await expect(validator.resolveClientId(REALM_ID, present(await issue({ subject: 'CN=unknown' })))).resolves.toBeNull();
        await expect(validator.resolveClientId(REALM_ID, present(await issue({
            issuer: SUBJECT,
            signingKey: leafKeys.privateKey,
        })))).resolves.toBeNull();
        await expect(validator.resolveClientId(REALM_ID, present(await issue({ expired: true })))).resolves.toBeNull();
    });

    describe('resolveClientId by the URI of a client without identities', () => {
        const uri = (id: string) => new SubjectAlternativeNameExtension([{ type: 'url', value: buildClientCertificateURI(id) }]);
        const resolve = (certificate: X509Certificate, realmId = REALM_ID) => validator.resolveClientId(realmId, present(certificate));

        const register = (data: Partial<Client> = {}) => identityResolver.setIdentity({
            type: IdentityType.CLIENT,
            data: { ...client(), ...data } as Client,
        });

        beforeEach(() => {
            register();
        });

        it('lets a URI that names no client of the realm aside', async () => {
            const otherClientId = randomUUID();

            identify(trust(ca), { clientId: otherClientId });

            for (const realmId of [randomUUID(), undefined]) {
                identityResolver = new FakeIdentityResolver();

                if (realmId) {
                    register({ realmId });
                }

                validator = new ClientCertificateValidator({
                    trustAnchorRepository,
                    identityRepository,
                    identityResolver,
                });

                await expect(resolve(await issue({ extensions: [uri(CLIENT_ID)] }))).resolves.toBe(otherClientId);
                await expect(resolve(await issue({ subject: 'CN=other', extensions: [uri(CLIENT_ID)] }))).resolves.toBeNull();
            }
        });

        it('finds the client the URI names', async () => {
            trust(ca);

            await expect(resolve(await issue({ extensions: [uri(CLIENT_ID)] }))).resolves.toBe(CLIENT_ID);
        });

        it('needs an enabled anchor of the realm that issued it', async () => {
            const certificate = await issue({ extensions: [uri(CLIENT_ID)] });

            trust(otherCa);
            trust(ca, { enabled: false });
            trust(ca, { realmId: randomUUID() });

            await expect(resolve(certificate)).resolves.toBeNull();
        });

        it('ignores the URI once the client has an identity', async () => {
            const certificate = await issue({ subject: 'CN=other', extensions: [uri(CLIENT_ID)] });

            identify(trust(ca));

            await expect(resolve(certificate)).resolves.toBeNull();
        });

        it('answers null when the URI and an identity name two clients', async () => {
            const otherClientId = randomUUID();

            identify(trust(ca), { clientId: otherClientId });

            await expect(resolve(await issue({ extensions: [uri(CLIENT_ID)] }))).resolves.toBeNull();
            await expect(resolve(await issue({ extensions: [uri(otherClientId)] }))).resolves.toBe(otherClientId);
        });

        it('refuses two client URIs and one that names no uuid', async () => {
            const two = new SubjectAlternativeNameExtension([CLIENT_ID, randomUUID()]
                .map((id) => ({ type: 'url' as const, value: buildClientCertificateURI(id) })));

            trust(ca);

            await expect(resolve(await issue({ extensions: [two] }))).resolves.toBeNull();

            for (const id of ['', 'etl', `${CLIENT_ID}x`, CLIENT_ID.replace('72', 'AB')]) {
                await expect(resolve(await issue({ extensions: [uri(id)] }))).resolves.toBeNull();
            }
        });
    });

    it('resolveClientId answers null in another realm', async () => {
        identify(trust(ca));

        await expect(validator.resolveClientId(randomUUID(), present(leaf))).resolves.toBeNull();
    });

    it('resolveClientId answers null when the identities of two clients match', async () => {
        const first = trust(ca);
        const second = trust(await createRoot(caKeys));

        identify(first);

        const identity = identify(second, { clientId: randomUUID() });

        await expect(validator.resolveClientId(REALM_ID, present(leaf))).resolves.toBeNull();

        identity.clientId = CLIENT_ID;
        await identityRepository.save(identity);

        await expect(validator.resolveClientId(REALM_ID, present(leaf))).resolves.toBe(CLIENT_ID);
    });

    it('resolveClientId rethrows a repository failure', async () => {
        const error = new Error('The database is unreachable.');

        identify(trust(ca));

        vi.spyOn(trustAnchorRepository, 'findManyBy').mockRejectedValueOnce(error);
        await expect(validator.resolveClientId(REALM_ID, present(leaf))).rejects.toBe(error);

        vi.spyOn(identityRepository, 'findManyBy').mockRejectedValueOnce(error);
        await expect(validator.resolveClientId(REALM_ID, present(leaf))).rejects.toBe(error);
    });

    it('bounds the signature verifications of a chain whose certificates issue each other', async () => {
        const loopKeys = await createKeys();
        const chain = await Promise.all(Array.from({ length: 9 }, () => createCertificate({
            subject: CA_NAME,
            issuer: CA_NAME,
            keys: loopKeys,
            signingKey: loopKeys.privateKey,
            ca: true,
        })));
        const certificate = await issue({ signingKey: loopKeys.privateKey });
        const verify = vi.spyOn(crypto.subtle, 'verify');

        try {
            identify(trust(ca));

            await expect(validator.validateForAuthentication(client(), present(certificate, chain))).rejects.toThrow();
            expect(verify.mock.calls.length).toBeLessThanOrEqual(64);

            verify.mockClear();

            await expect(validator.resolveClientId(REALM_ID, present(certificate, chain))).resolves.toBeNull();
            expect(verify.mock.calls.length).toBeGreaterThan(0);
            expect(verify.mock.calls.length).toBeLessThanOrEqual(64);
        } finally {
            verify.mockRestore();
        }
    });
});

describe('extractClientCertificateEvidence', () => {
    it('reads RFC 9440 structured leaf and chain headers', async () => {
        const result = await extractClientCertificateEvidence(event({
            'client-cert': structured(LEAF_PEM),
            'client-cert-chain': structured(INTERMEDIATE_PEM),
        }), 'standard');

        // eslint-disable-next-line unicorn/prefer-uint8array-base64 -- These are X509Certificate serializers, not Buffer encoders.
        expect(result?.certificate.toString('base64')).toEqual(new X509Certificate(LEAF_PEM).toString('base64'));
        expect(result?.chain).toHaveLength(1);
        expect(result?.thumbprint).toEqual(
            await buildClientCertificateThumbprint(new X509Certificate(LEAF_PEM)),
        );
    });

    it('reads one URL-escaped forwarded PEM and rejects a forwarded chain', async () => {
        const result = await extractClientCertificateEvidence(event({ 'x-forwarded-tls-client-cert': encodeURIComponent(DIRECT_LEAF_PEM) }), 'forwarded');

        expect(result?.chain).toEqual([]);

        await expect(extractClientCertificateEvidence(event({ 'x-forwarded-tls-client-cert': encodeURIComponent(`${DIRECT_LEAF_PEM}${ROOT_PEM}`) }), 'forwarded')).rejects.toThrow();
    });

    it('reads the bare base64 leaf and chain Traefik forwards', async () => {
        const value = [LEAF_PEM, INTERMEDIATE_PEM].map(bare).join(',');

        // an unescaped plus is data here, not an escaped space
        expect(value).toContain('+');
        expect(value).not.toContain('%');

        for (const header of [value, encodeURIComponent(value)]) {
            const result = await extractClientCertificateEvidence(event({ 'x-forwarded-tls-client-cert': header }), 'forwarded');

            expect(result?.certificate.equal(new X509Certificate(LEAF_PEM))).toBe(true);
            expect(result?.chain).toHaveLength(1);
            expect(result?.chain[0]?.equal(new X509Certificate(INTERMEDIATE_PEM))).toBe(true);
        }
    });

    it.each([
        // a proxy that appends instead of replacing: the runtime joins both values with a comma and a space
        ['a caller header joined in front', `${bare(WRONG_LEAF_PEM)}, ${bare(LEAF_PEM)}`],
        ['an empty chain entry', `${bare(LEAF_PEM)},`],
        ['text that is no certificate', 'AAAA'],
        ['trailing bytes after the certificate', new Uint8Array([...new Uint8Array(new X509Certificate(LEAF_PEM).rawData), 0, 0, 0]).toBase64()],
        ['more certificates than a chain may hold', Array.from({ length: 12 }, () => bare(LEAF_PEM)).join(',')],
    ])('refuses a bare forwarded value with %s', async (_name, header) => {
        await expect(extractClientCertificateEvidence(event({ 'x-forwarded-tls-client-cert': header }), 'forwarded')).rejects.toThrow();
    });

    it('does not fall back between configured sources and rejects malformed evidence', async () => {
        await expect(extractClientCertificateEvidence(event({ 'x-forwarded-tls-client-cert': encodeURIComponent(DIRECT_LEAF_PEM) }), 'standard')).resolves.toBeUndefined();

        await expect(extractClientCertificateEvidence(event({ 'client-cert': structured(DIRECT_LEAF_PEM) }), 'disabled')).resolves.toBeUndefined();

        await expect(extractClientCertificateEvidence(event({ 'client-cert': ':not-base64:' }), 'standard')).rejects.toThrow();
    });
});
