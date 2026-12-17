/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ValidatorGroup } from '@authup/kit';
import { describe, expect, it } from 'vitest';
import {
    CLIENT_CERTIFICATE_IDENTITY_VALUE_MAX_LENGTH,
    ClientCertificateIdentityType,
    ClientCertificateIdentityValidator,
} from '../../../src/index.ts';

const CLIENT_ID = '6f4b5e0a-7f7b-4d43-9b0e-0a2f7a7a0001';
const TRUST_ANCHOR_ID = '6f4b5e0a-7f7b-4d43-9b0e-0a2f7a7a0002';

describe('ClientCertificateIdentityValidator', () => {
    const validator = new ClientCertificateIdentityValidator();

    const create = (data: Record<string, unknown>) => validator.run(data, { group: ValidatorGroup.CREATE });

    function buildInput(data: Record<string, unknown> = {}): Record<string, unknown> {
        return {
            clientId: CLIENT_ID,
            trustAnchorId: TRUST_ANCHOR_ID,
            type: 'subject',
            value: 'CN=etl',
            ...data,
        };
    }

    it.each(Object.values(ClientCertificateIdentityType))('should accept the type %s and hand the value on as written', async (type) => {
        const input = buildInput({ type, value: ' CN=etl\u00a0' });

        await expect(create(input)).resolves.toEqual(input);
    });

    it('should accept a certificate instead of a value', async () => {
        const certificate = `-----BEGIN CERTIFICATE-----\n${'A'.repeat(64)}\n-----END CERTIFICATE-----`;
        const output = await create({
            clientId: CLIENT_ID,
            trustAnchorId: TRUST_ANCHOR_ID,
            type: 'dns',
            certificate,
        });

        expect(output.certificate).toEqual(certificate);
    });

    it.each(['clientId', 'trustAnchorId', 'type'])('should require %s on create', async (key) => {
        const input = buildInput();

        delete input[key];

        await expect(create(input)).rejects.toThrow();
    });

    it.each([
        ['an unknown type', { type: 'email' }],
        ['an empty value', { value: '' }],
        ['a value of whitespace', { value: ' \u00a0' }],
        ['a value that is too long', { value: 'a'.repeat(CLIENT_CERTIFICATE_IDENTITY_VALUE_MAX_LENGTH + 1) }],
        ['a certificate that is too short', { certificate: 'a'.repeat(63) }],
        ['a certificate that is too long', { certificate: 'a'.repeat(65537) }],
    ])('should refuse %s', async (_label, data) => {
        await expect(create(buildInput(data))).rejects.toThrow();
    });

    it('should drop a realm of the body', async () => {
        const output = await create(buildInput({ realmId: CLIENT_ID }));

        expect(output).not.toHaveProperty('realmId');
    });

    it('should require the type and the value on provisioning', async () => {
        const input = { type: ClientCertificateIdentityType.DNS, value: 'etl.example.com' };

        await expect(validator.run({ type: input.type }, { group: ValidatorGroup.PROVISIONING })).rejects.toThrow();
        await expect(validator.run({ value: input.value }, { group: ValidatorGroup.PROVISIONING })).rejects.toThrow();
        await expect(validator.run(input, { group: ValidatorGroup.PROVISIONING })).resolves.toEqual(input);
    });

    it('should offer nothing to update', async () => {
        await expect(validator.run(buildInput(), { group: ValidatorGroup.UPDATE })).resolves.toEqual({});
    });
});
