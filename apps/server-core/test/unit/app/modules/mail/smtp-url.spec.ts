/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { createSMTPClient } from '../../../../../src/app/modules/mail/adapter/smtp/module.ts';

// Runs against nodemailer itself: how it merges the url with the options is
// what decides whether a relay is verified.
function readTLSOptions(connectionString: string) {
    const { options } = createSMTPClient({ connectionString }).transporter as unknown as {
        options: { tls?: Record<string, unknown> }
    };

    return options.tls;
}

describe('smtp connection string', () => {
    it('should verify the server certificate by default', () => {
        expect(readTLSOptions('smtp://relay.example.com:587')).toMatchObject({ rejectUnauthorized: true });
        expect(readTLSOptions('smtp://relay.example.com:587?tls.servername=mail.example.com'))
            .toMatchObject({ rejectUnauthorized: true, servername: 'mail.example.com' });
    });

    it('should skip the verification when the url says so', () => {
        expect(readTLSOptions('smtp://relay.example.com:587?tls.rejectUnauthorized=false'))
            .toMatchObject({ rejectUnauthorized: false });
    });
});
