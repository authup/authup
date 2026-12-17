/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * The part of a certificate an identity is compared with.
 */
export enum ClientCertificateIdentityType {
    /**
     * The whole subject.
     */
    SUBJECT = 'subject',

    /**
     * A host name of the subject alternative name.
     */
    DNS = 'dns',

    /**
     * A URI of the subject alternative name.
     */
    URI = 'uri',
}

export const CLIENT_CERTIFICATE_IDENTITY_VALUE_MAX_LENGTH = 480;
