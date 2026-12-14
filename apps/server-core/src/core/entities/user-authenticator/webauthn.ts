/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    SimpleWebAuthnError,
    generateAuthenticationOptions,
    generateRegistrationOptions,
    verifyAuthenticationResponse,
    verifyRegistrationResponse,
} from '@simplewebauthn/server';
import { isoBase64URL } from '@simplewebauthn/server/helpers';
import type {
    AuthenticationResponseJSON,
    RegistrationResponseJSON,
} from '@simplewebauthn/server';
import type { Logger } from '@authup/server-kit';
import type { UserAuthenticatorWebauthnParameters } from './types.ts';

export type WebauthnContext = {
    rpId: string,
    rpName: string,
    origin: string,
};

export type WebauthnCredentialRef = {
    id: string,
    transports?: string[],
};

// The SimpleWebAuthn option objects are serialized verbatim to the browser
// (navigator.credentials.*). They cross the wire as an opaque JSON blob, so the
// public DTO deliberately keeps them as `Record<string, unknown>` rather than
// leaking @simplewebauthn/server types into the shared HTTP contract — hence the
// single boundary conversion below.
// what the server got wrong, not the response: a bad origin or rp id of the
// configuration, a runtime without the algorithm
function isWebauthnServerFault(input: unknown): boolean {
    return input instanceof SimpleWebAuthnError &&
        (input.code === 'BAD_ARGUMENT' || input.code === 'RUNTIME_NO_PQC_SUPPORT');
}

function asOpaqueOptions(options: object): Record<string, unknown> {
    return options as unknown as Record<string, unknown>;
}

export async function buildWebauthnRegistrationOptions(
    ctx: WebauthnContext,
    user: { id: string, name: string },
    existing: WebauthnCredentialRef[],
): Promise<{ options: Record<string, unknown>, challenge: string }> {
    const options = await generateRegistrationOptions({
        rpName: ctx.rpName,
        rpID: ctx.rpId,
        userID: new TextEncoder().encode(user.id),
        userName: user.name,
        attestationType: 'none',
        excludeCredentials: existing.map((credential) => ({
            id: credential.id,
            transports: credential.transports,
        })),
        authenticatorSelection: {
            residentKey: 'discouraged',
            userVerification: 'preferred',
        },
    });

    return {
        options: asOpaqueOptions(options),
        challenge: options.challenge,
    };
}

export async function verifyWebauthnRegistration(
    ctx: WebauthnContext,
    response: RegistrationResponseJSON,
    challenge: string,
    logger?: Logger,
): Promise<UserAuthenticatorWebauthnParameters | null> {
    let verification : Awaited<ReturnType<typeof verifyRegistrationResponse>>;

    try {
        verification = await verifyRegistrationResponse({
            response,
            expectedChallenge: challenge,
            expectedOrigin: ctx.origin,
            expectedRPID: ctx.rpId,
            requireUserVerification: false,
        });
    } catch (e) {
        if (isWebauthnServerFault(e)) {
            throw e;
        }

        // the code only: the library's messages quote the response and the
        // expected challenge, which must not reach the log
        logger?.warn(`A webauthn registration response was refused (${e instanceof SimpleWebAuthnError ? e.code : 'unclassified'}).`);

        return null;
    }

    if (!verification.verified || !verification.registrationInfo) {
        return null;
    }

    const { credential } = verification.registrationInfo;

    return {
        rp_id: ctx.rpId,
        credential_id: credential.id,
        public_key: isoBase64URL.fromBuffer(credential.publicKey),
        counter: credential.counter,
        transports: credential.transports,
    };
}

export async function buildWebauthnAuthenticationOptions(
    ctx: WebauthnContext,
    credentials: WebauthnCredentialRef[],
): Promise<{ options: Record<string, unknown>, challenge: string }> {
    const options = await generateAuthenticationOptions({
        rpID: ctx.rpId,
        userVerification: 'preferred',
        allowCredentials: credentials.map((credential) => ({
            id: credential.id,
            transports: credential.transports,
        })),
    });

    return {
        options: asOpaqueOptions(options),
        challenge: options.challenge,
    };
}

export async function verifyWebauthnAuthentication(
    ctx: WebauthnContext,
    response: AuthenticationResponseJSON,
    challenge: string,
    credential: UserAuthenticatorWebauthnParameters,
): Promise<{ verified: boolean, newCounter: number }> {
    const verification = await verifyAuthenticationResponse({
        response,
        expectedChallenge: challenge,
        expectedOrigin: ctx.origin,
        expectedRPID: ctx.rpId,
        requireUserVerification: false,
        credential: {
            id: credential.credential_id,
            publicKey: isoBase64URL.toBuffer(credential.public_key),
            counter: credential.counter,
            transports: credential.transports,
        },
    });

    return {
        verified: verification.verified,
        newCounter: verification.authenticationInfo?.newCounter ?? credential.counter,
    };
}
