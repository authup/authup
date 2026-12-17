/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import './reflect.ts';
import {
    AuthorityKeyIdentifierExtension,
    BasicConstraintsExtension,
    ExtendedKeyUsage,
    ExtendedKeyUsageExtension,
    URL as GENERAL_NAME_URL,
    KeyUsageFlags,
    KeyUsagesExtension,
    SubjectAlternativeNameExtension,
    SubjectKeyIdentifierExtension,
    X509Certificate,
} from '@peculiar/x509';
import type { Client, ClientCertificateIdentity, TrustAnchor } from '@authup/core-kit';
import {
    CLIENT_CERTIFICATE_URI_PREFIX,
    ClientCertificateIdentityType,
    IdentityType,
    buildClientCertificateURI,
} from '@authup/core-kit';
import { ValidationError, isValidationError } from '@authup/errors';
import { base64URLEncode } from '@authup/kit';
import { assertCertificateNamesComparable, readCertificateValues } from './value.ts';
import type {
    ClientCertificateEvidence,
    ClientCertificateValidatorContext,
    IClientCertificateValidator,
} from './types.ts';

// As ids are stored; anything else is a driver error on postgres.
const CLIENT_ID_PATTERN = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const MAX_CHAIN_DEPTH = 10;
const CERTIFICATE_BLOCK_PATTERN = /-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g;

/**
 * Hard ceiling on signature verifications performed while searching a
 * certification path to one anchor. A legitimate chain of the maximum accepted
 * length only needs O(depth²) verifications; the ceiling exists to defuse the
 * factorial backtracking blow-up an attacker can induce with certificates
 * that mutually "issue" one another (shared key, identical subject/issuer
 * DNs). Reaching the ceiling is treated as "no path found" (fail closed).
 */
const MAX_PATH_SIGNATURE_VERIFICATIONS = 64;

/**
 * OIDs of the certificate extensions this validator actually processes. A
 * certificate carrying a *critical* extension outside this set is rejected
 * (RFC 5280 §4.2): an unprocessed critical constraint must never be silently
 * ignored. Because RFC 5280 requires the NameConstraints extension to be
 * marked critical, this also fails a name-constrained CA closed rather than
 * trusting a chain whose name constraints we do not evaluate.
 */
const HANDLED_CRITICAL_EXTENSION_OIDS = new Set<string>([
    '2.5.29.19', // basicConstraints
    '2.5.29.15', // keyUsage
    '2.5.29.37', // extKeyUsage
    '2.5.29.17', // subjectAltName
    '2.5.29.35', // authorityKeyIdentifier
    '2.5.29.14', // subjectKeyIdentifier
]);

const WEAK_SIGNATURE_HASHES = new Set<string>(['SHA-1', 'MD5', 'MD2', 'MD4']);

// anyExtendedKeyUsage (RFC 5280 §4.2.1.12) — a CA carrying it is unconstrained.
const ANY_EXTENDED_KEY_USAGE_OID = '2.5.29.37.0';

const DECODED_CERTIFICATE_PROPERTIES = [
    'subject',
    'issuer',
    'notBefore',
    'notAfter',
    'signatureAlgorithm',
    'extensions',
] as const satisfies (keyof X509Certificate)[];

type SignatureVerificationBudget = { remaining: number };

/**
 * Validates client certificates without performing network I/O. AIA, CRL,
 * and OCSP retrieval are deliberately outside the external-PKI first slice.
 */
export class ClientCertificateValidator implements IClientCertificateValidator {
    protected trustAnchorRepository: ClientCertificateValidatorContext['trustAnchorRepository'];

    protected identityRepository: ClientCertificateValidatorContext['identityRepository'];

    protected identityResolver: ClientCertificateValidatorContext['identityResolver'];

    protected crypto?: Crypto;

    constructor(ctx: ClientCertificateValidatorContext) {
        this.trustAnchorRepository = ctx.trustAnchorRepository;
        this.identityRepository = ctx.identityRepository;
        this.identityResolver = ctx.identityResolver;
        this.crypto = ctx.crypto;
    }

    validateForBinding(evidence: ClientCertificateEvidence): void {
        assertClientCertificateEvidenceValidForBinding(evidence);
    }

    async validateForAuthentication(
        client: Pick<Client, 'id' | 'realmId'>,
        input: ClientCertificateEvidence,
    ): Promise<void> {
        const evidence = this.readForAuthentication(input);

        const identities = await this.identityRepository.findManyBy({ clientId: client.id });

        // One identity switches the URI SAN rule off: otherwise every other
        // CA of the realm could still vouch for the client.
        let isTrusted: boolean;

        if (identities.length > 0) {
            assertCertificateNamesComparable(evidence.certificate);

            const presented = await this.filterPresented(identities, client.realmId, evidence);

            isTrusted = presented.length > 0;
        } else {
            isTrusted = await this.isTrustedByURI(client, evidence);
        }

        if (!isTrusted) {
            throw new ValidationError('The client certificate is not trusted in this realm.');
        }
    }

    async resolveClientId(
        realmId: string,
        input: ClientCertificateEvidence,
    ): Promise<string | null> {
        try {
            const evidence = this.readForAuthentication(input);

            assertCertificateNamesComparable(evidence.certificate);

            const values = Object.values(ClientCertificateIdentityType)
                .flatMap((type) => readCertificateValues(evidence.certificate, type));

            if (values.length === 0) {
                return null;
            }

            // Narrowed by value alone; the type is compared with it below.
            const identities = await this.identityRepository.findManyBy({
                realmId,
                value: [...new Set(values)],
            });
            const presented = await this.filterPresented(identities, realmId, evidence);

            // One certificate can carry the names of two clients, and two
            // anchors can hold the same CA key. Neither client is preferred.
            const clientIds = new Set(presented.map((identity) => identity.clientId));
            const clientIdByURI = await this.findClientIdByURI(realmId, evidence);

            if (clientIdByURI) {
                clientIds.add(clientIdByURI);
            }

            const [clientId] = clientIds;

            return clientId && clientIds.size === 1 ? clientId : null;
        } catch (e) {
            if (isValidationError(e)) {
                return null;
            }

            throw e;
        }
    }

    // ------------------------------------------------------------------

    /**
     * Checks the leaf and leaves out chain certificates that can not be
     * decoded: those issue nothing, and another path may still be valid.
     */
    private readForAuthentication(evidence: ClientCertificateEvidence): ClientCertificateEvidence {
        this.validateForBinding(evidence);
        assertClientCertificatePurpose(evidence.certificate);
        assertCertificateExtensionsUnderstood(evidence.certificate);
        assertStrongSignature(evidence.certificate);

        return {
            ...evidence,
            chain: evidence.chain.filter((certificate) => isCertificateDecodable(certificate)),
        };
    }

    /**
     * The client the URI SAN names, under the rule `validateForAuthentication`
     * applies: only while that client has no identity. A URI naming no client
     * of the realm says nothing here, another deployment may have issued it.
     */
    private async findClientIdByURI(
        realmId: string,
        evidence: ClientCertificateEvidence,
    ): Promise<string | null> {
        const [uri, ...others] = readClientCertificateURIs(evidence.certificate);
        const clientId = uri?.slice(CLIENT_CERTIFICATE_URI_PREFIX.length);

        if (!clientId || others.length > 0 || !CLIENT_ID_PATTERN.test(clientId)) {
            return null;
        }

        const client = await this.identityResolver.resolveById(IdentityType.CLIENT, clientId);

        if (client?.type !== IdentityType.CLIENT || client.data.realmId !== realmId) {
            return null;
        }

        const identities = await this.identityRepository.findManyBy({ clientId });

        if (identities.length > 0) {
            return null;
        }

        return await this.isTrustedByURI({ id: clientId, realmId }, evidence) ? clientId : null;
    }

    private async isTrustedByURI(
        client: Pick<Client, 'id' | 'realmId'>,
        evidence: ClientCertificateEvidence,
    ): Promise<boolean> {
        assertClientCertificateIdentity(evidence.certificate, client.id);

        const anchors = await this.trustAnchorRepository.findManyBy({
            realmId: client.realmId,
            enabled: true,
        });

        for (const anchor of anchors) {
            if (await this.isIssuedByAnchor(evidence, anchor)) {
                return true;
            }
        }

        return false;
    }

    /**
     * The identities the certificate proves. A row trusts nothing by itself:
     * its anchor counts only while it is enabled and in the given realm.
     */
    private async filterPresented(
        identities: ClientCertificateIdentity[],
        realmId: string,
        evidence: ClientCertificateEvidence,
    ): Promise<ClientCertificateIdentity[]> {
        // Compared here as well as in a query: mysql's collation ignores case.
        const values = new Map([...new Set(identities.map((identity) => identity.type))]
            .map((type) => [type, readCertificateValues(evidence.certificate, type)]));
        const candidates = identities.filter((identity) => values.get(identity.type)?.includes(identity.value));

        if (candidates.length === 0) {
            return [];
        }

        const anchors = await this.trustAnchorRepository.findManyBy({
            id: [...new Set(candidates.map((identity) => identity.trustAnchorId))],
            realmId,
            enabled: true,
        });
        const issuerIds = new Set<string>();

        for (const anchor of anchors) {
            if (await this.isIssuedByAnchor(evidence, anchor)) {
                issuerIds.add(anchor.id);
            }
        }

        return candidates.filter((identity) => issuerIds.has(identity.trustAnchorId));
    }

    private async isIssuedByAnchor(
        evidence: ClientCertificateEvidence,
        anchor: TrustAnchor,
    ): Promise<boolean> {
        const anchorCertificate = parseAnchorCertificate(anchor);

        if (!anchorCertificate) {
            return false;
        }

        const budget: SignatureVerificationBudget = { remaining: MAX_PATH_SIGNATURE_VERIFICATIONS };

        return hasCertificationPath(
            evidence.certificate,
            evidence.chain,
            anchorCertificate,
            [evidence.certificate],
            budget,
            this.crypto,
        );
    }
}

/**
 * The library decodes a certificate on access and throws a plain error, which
 * would read as a server fault. It also keeps an empty extension list after a
 * failed access, so a copy is decoded: the verdict must not depend on whether
 * the certificate was looked at before.
 */
function isCertificateDecodable(certificate: X509Certificate): boolean {
    try {
        const copy = new X509Certificate(certificate.rawData);

        DECODED_CERTIFICATE_PROPERTIES.forEach((property) => copy[property]);

        return true;
    } catch {
        return false;
    }
}

export function assertCertificateDecodable(certificate: X509Certificate): void {
    if (!isCertificateDecodable(certificate)) {
        throw new ValidationError('The certificate could not be decoded.');
    }
}

export function assertClientCertificateEvidenceValidForBinding(
    evidence: ClientCertificateEvidence,
): void {
    assertCertificateDecodable(evidence.certificate);
    assertCertificateCurrent(evidence.certificate);

    const constraints = evidence.certificate.getExtension(BasicConstraintsExtension);

    if (constraints?.ca) {
        throw new ValidationError('A CA certificate cannot be used as a client certificate.');
    }
}

export function parseClientCertificateChain(pem: string): X509Certificate[] {
    const blocks = pem.match(CERTIFICATE_BLOCK_PATTERN);

    if (!blocks || blocks.length === 0) {
        throw new ValidationError('The certificate chain could not be parsed.');
    }

    try {
        return blocks.map((block) => new X509Certificate(block));
    } catch {
        throw new ValidationError('The certificate chain could not be parsed.');
    }
}

export async function buildClientCertificateThumbprint(
    certificate: X509Certificate,
    crypto?: Crypto,
): Promise<string> {
    const digest = await certificate.getThumbprint('SHA-256', crypto);

    return base64URLEncode(
        String.fromCharCode(...new Uint8Array(digest)),
    );
}

function parseAnchorCertificate(anchor: TrustAnchor): X509Certificate | undefined {
    // Rows are validated on create. Treat a corrupt legacy/database row as
    // unusable trust material instead of turning client authentication into
    // a 500 or accidentally trusting another certificate in its PEM chain.
    try {
        const [certificate] = parseClientCertificateChain(anchor.certificate);

        return certificate && isCertificateDecodable(certificate) ? certificate : undefined;
    } catch {
        return undefined;
    }
}

/**
 * A path that reaches the anchor but breaks a constraint does not end the
 * search: the chain may hold another certificate of the same CA.
 */
async function hasCertificationPath(
    current: X509Certificate,
    available: X509Certificate[],
    anchor: X509Certificate,
    path: X509Certificate[],
    budget: SignatureVerificationBudget,
    crypto?: Crypto,
): Promise<boolean> {
    if (path.length > MAX_CHAIN_DEPTH) {
        return false;
    }

    if (sameCertificate(current, anchor)) {
        return isCertificationPathValid(path);
    }

    if (
        await isIssuedBy(current, anchor, budget, crypto) &&
        isCertificationPathValid([...path, anchor])
    ) {
        return true;
    }

    for (let index = 0; index < available.length; index += 1) {
        const candidate = available[index];

        if (
            !candidate ||
            sameCertificate(current, candidate) ||
            !await isIssuedBy(current, candidate, budget, crypto)
        ) {
            continue;
        }

        const isFound = await hasCertificationPath(
            candidate,
            available.filter((_item, candidateIndex) => candidateIndex !== index),
            anchor,
            [...path, candidate],
            budget,
            crypto,
        );

        if (isFound) {
            return true;
        }
    }

    return false;
}

async function isIssuedBy(
    certificate: X509Certificate,
    issuer: X509Certificate,
    budget: SignatureVerificationBudget,
    crypto?: Crypto,
): Promise<boolean> {
    if (certificate.issuer !== issuer.subject) {
        return false;
    }

    const authorityKeyIdentifier = certificate.getExtension(AuthorityKeyIdentifierExtension);

    if (authorityKeyIdentifier?.keyId) {
        const subjectKeyIdentifier = issuer.getExtension(SubjectKeyIdentifierExtension);

        if (subjectKeyIdentifier && subjectKeyIdentifier.keyId !== authorityKeyIdentifier.keyId) {
            return false;
        }
    }

    // Spend from the shared verification budget only for the expensive
    // cryptographic check (the DN / key-id pre-filters above are cheap). Once
    // exhausted, treat every further edge as unverified so a maliciously
    // crafted mutually-issuing certificate set cannot force factorial work.
    if (budget.remaining <= 0) {
        return false;
    }

    budget.remaining -= 1;

    try {
        return await certificate.verify({
            publicKey: issuer,
            signatureOnly: true,
        }, crypto);
    } catch {
        return false;
    }
}

function sameCertificate(left: X509Certificate, right: X509Certificate): boolean {
    const leftRaw = new Uint8Array(left.rawData);
    const rightRaw = new Uint8Array(right.rawData);

    return leftRaw.length === rightRaw.length &&
        leftRaw.every((value, index) => value === rightRaw[index]);
}

function isCertificationPathValid(path: X509Certificate[]): boolean {
    try {
        assertCertificationPath(path);

        return true;
    } catch (e) {
        if (isValidationError(e)) {
            return false;
        }

        throw e;
    }
}

function assertCertificationPath(path: X509Certificate[]): void {
    if (path.length < 2) {
        throw new ValidationError('The client certificate chain is invalid.');
    }

    for (let index = 1; index < path.length; index += 1) {
        const certificate = path[index];

        if (!certificate) {
            throw new ValidationError('The client certificate chain is invalid.');
        }

        // The last path element is the configured trust anchor, trusted a
        // priori — its self-signature algorithm and any critical extensions
        // it carries are the operator's responsibility, so the RFC 5280
        // conformance checks below apply only to the issued intermediates.
        const isAnchor = index === path.length - 1;

        if (!isAnchor) {
            assertCertificateExtensionsUnderstood(certificate);
            assertStrongSignature(certificate);
            assertIssuerExtendedKeyUsage(certificate);
        }

        assertCertificateCurrent(certificate);

        const constraints = certificate.getExtension(BasicConstraintsExtension);

        if (!constraints?.ca) {
            throw new ValidationError('The client certificate chain contains a non-CA issuer.');
        }

        const keyUsage = certificate.getExtension(KeyUsagesExtension);

        if (keyUsage && (keyUsage.usages & KeyUsageFlags.keyCertSign) === 0) {
            throw new ValidationError('A client certificate issuer cannot sign certificates.');
        }

        // `index - 1` is the number of non-leaf CA certificates below this
        // issuer in the selected path. A pathLenConstraint of zero therefore
        // permits a directly-issued client leaf and no subordinate CA.
        if (
            typeof constraints.pathLength === 'number' &&
            (index - 1) > constraints.pathLength
        ) {
            throw new ValidationError('The client certificate chain exceeds a CA path-length constraint.');
        }
    }
}

function assertClientCertificatePurpose(certificate: X509Certificate): void {
    const extendedKeyUsage = certificate.getExtension(ExtendedKeyUsageExtension);

    if (
        extendedKeyUsage &&
        !extendedKeyUsage.usages.includes(ExtendedKeyUsage.clientAuth)
    ) {
        throw new ValidationError('The certificate is not valid for TLS client authentication.');
    }

    const keyUsage = certificate.getExtension(KeyUsagesExtension);

    if (keyUsage && (keyUsage.usages & KeyUsageFlags.digitalSignature) === 0) {
        throw new ValidationError('The certificate cannot prove possession of its private key.');
    }
}

/**
 * EKU chaining (RFC 5280 §4.2.1.12): a CA whose Extended Key Usage is present
 * but omits both `clientAuth` and `anyExtendedKeyUsage` is not permitted to
 * issue TLS-client-authentication certificates, so a leaf beneath it must be
 * rejected. (A CA's EKU may be non-critical, so the critical-extension check
 * does not cover this.) A CA with no EKU extension is unconstrained.
 */
function assertIssuerExtendedKeyUsage(certificate: X509Certificate): void {
    const extendedKeyUsage = certificate.getExtension(ExtendedKeyUsageExtension);

    if (
        extendedKeyUsage &&
        !extendedKeyUsage.usages.includes(ExtendedKeyUsage.clientAuth) &&
        !extendedKeyUsage.usages.includes(ANY_EXTENDED_KEY_USAGE_OID)
    ) {
        throw new ValidationError('A client certificate issuer is not permitted to issue TLS client-authentication certificates.');
    }
}

function readClientCertificateURIs(certificate: X509Certificate): string[] {
    const subjectAlternativeName = certificate.getExtension(SubjectAlternativeNameExtension);

    return subjectAlternativeName ?
        subjectAlternativeName.names.items
            .filter((name) => name.type === GENERAL_NAME_URL)
            .map((name) => name.value)
            .filter((value) => value.startsWith(CLIENT_CERTIFICATE_URI_PREFIX)) :
        [];
}

function assertClientCertificateIdentity(certificate: X509Certificate, clientId: string): void {
    const authupUris = readClientCertificateURIs(certificate);
    const expected = buildClientCertificateURI(clientId);

    if (authupUris.length !== 1 || authupUris[0] !== expected) {
        throw new ValidationError(`The certificate must contain exactly one Authup client URI SAN: ${expected}.`);
    }
}

function assertCertificateCurrent(certificate: X509Certificate): void {
    const now = Date.now();

    if (
        certificate.notBefore.getTime() > now ||
        certificate.notAfter.getTime() < now
    ) {
        throw new ValidationError('The client certificate is not currently valid.');
    }
}

function assertCertificateExtensionsUnderstood(certificate: X509Certificate): void {
    for (const extension of certificate.extensions) {
        if (extension.critical && !HANDLED_CRITICAL_EXTENSION_OIDS.has(extension.type)) {
            throw new ValidationError(
                `The certificate carries an unsupported critical extension (${extension.type}).`,
            );
        }
    }
}

function assertStrongSignature(certificate: X509Certificate): void {
    const hash = certificate.signatureAlgorithm?.hash?.name;

    if (typeof hash === 'string' && WEAK_SIGNATURE_HASHES.has(hash.toUpperCase())) {
        throw new ValidationError(`The certificate is signed with a weak algorithm (${hash}).`);
    }
}
