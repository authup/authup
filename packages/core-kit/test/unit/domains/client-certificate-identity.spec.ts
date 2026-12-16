/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ValidatorGroup } from '@authup/kit';
import { describe, expect, it } from 'vitest';
import { CLIENT_CERTIFICATE_SUBJECT_MAX_LENGTH, ClientCertificateIdentityValidator } from '../../../src/index.ts';

const CLIENT_ID = '6f4b5e0a-7f7b-4d43-9b0e-0a2f7a7a0001';
const TRUST_ANCHOR_ID = '6f4b5e0a-7f7b-4d43-9b0e-0a2f7a7a0002';

describe('ClientCertificateIdentityValidator', () => {
    const validator = new ClientCertificateIdentityValidator();

    const create = (data: Record<string, unknown>) => validator.run(data, { group: ValidatorGroup.CREATE });

    it('should accept a subject and hand it on as written', async () => {
        const output = await create({
            clientId: CLIENT_ID,
            trustAnchorId: TRUST_ANCHOR_ID,
            subject: ' CN=etl\u00a0',
        });

        expect(output).toEqual({
            clientId: CLIENT_ID,
            trustAnchorId: TRUST_ANCHOR_ID,
            subject: ' CN=etl\u00a0',
        });
    });

    it('should accept a certificate instead of a subject', async () => {
        const certificate = `-----BEGIN CERTIFICATE-----\n${'A'.repeat(64)}\n-----END CERTIFICATE-----`;
        const output = await create({
            clientId: CLIENT_ID,
            trustAnchorId: TRUST_ANCHOR_ID,
            certificate,
        });

        expect(output.certificate).toEqual(certificate);
    });

    it.each(['clientId', 'trustAnchorId'])('should require %s on create', async (key) => {
        const input: Record<string, unknown> = {
            clientId: CLIENT_ID,
            trustAnchorId: TRUST_ANCHOR_ID,
            subject: 'CN=etl',
        };

        delete input[key];

        await expect(create(input)).rejects.toThrow();
    });

    it.each([
        ['an empty subject', { subject: '' }],
        ['a subject of whitespace', { subject: ' \u00a0' }],
        ['a subject that is too long', { subject: 'a'.repeat(CLIENT_CERTIFICATE_SUBJECT_MAX_LENGTH + 1) }],
        ['a certificate that is too short', { certificate: 'a'.repeat(63) }],
        ['a certificate that is too long', { certificate: 'a'.repeat(65537) }],
    ])('should refuse %s', async (_label, data) => {
        await expect(create({
            clientId: CLIENT_ID,
            trustAnchorId: TRUST_ANCHOR_ID,
            ...data,
        })).rejects.toThrow();
    });

    it('should drop a realm of the body', async () => {
        const output = await create({
            clientId: CLIENT_ID,
            trustAnchorId: TRUST_ANCHOR_ID,
            subject: 'CN=etl',
            realmId: CLIENT_ID,
        });

        expect(output).not.toHaveProperty('realmId');
    });

    it('should require the subject on provisioning', async () => {
        await expect(validator.run({}, { group: ValidatorGroup.PROVISIONING })).rejects.toThrow();
        await expect(validator.run({ subject: 'CN=etl' }, { group: ValidatorGroup.PROVISIONING }))
            .resolves.toEqual({ subject: 'CN=etl' });
    });

    it('should offer nothing to update', async () => {
        const output = await validator.run({
            clientId: CLIENT_ID,
            trustAnchorId: TRUST_ANCHOR_ID,
            subject: 'CN=etl',
        }, { group: ValidatorGroup.UPDATE });

        expect(output).toEqual({});
    });
});
