/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ConfigError } from 'confinity';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { SCHEMA, readConfigRawFromEnv, safeReadConfigRawFromEnv } from '../../src/index.ts';
import type { AuthupConfig } from '../../src/index.ts';

const KEYS = [
    'USER_ADMIN_PASSWORD',
    'USER_ADMIN_PASSWORD_FILE',
    'CLIENT_SYSTEM_SECRET',
    'CLIENT_SYSTEM_SECRET_FILE',
    'SECRETS_ENCRYPTION_KEY',
    'SECRETS_ENCRYPTION_KEY_FILE',
    'REDIS',
    'REDIS_FILE',
    'SMTP',
    'SMTP_FILE',
    'PORT',
    'MFA_FRESHNESS_MAX_AGE',
];

describe('readConfigRawFromEnv', () => {
    let directory : string;

    const writeSecret = (name: string, content: string) : string => {
        const filePath = path.join(directory, name);

        fs.writeFileSync(filePath, content);

        return filePath;
    };

    beforeEach(() => {
        directory = fs.mkdtempSync(path.join(os.tmpdir(), 'authup-config-env-'));
    });

    afterEach(() => {
        for (const key of KEYS) {
            delete process.env[key];
        }

        fs.rmSync(directory, { recursive: true, force: true });
    });

    it('should read a secret from the file its _FILE variable names', () => {
        process.env.USER_ADMIN_PASSWORD_FILE = writeSecret('admin', 'from-a-file\n');
        process.env.CLIENT_SYSTEM_SECRET_FILE = writeSecret('system', 'system-secret');
        process.env.SECRETS_ENCRYPTION_KEY_FILE = writeSecret('key', 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=\n');

        const { core } = readConfigRawFromEnv<AuthupConfig>(SCHEMA);

        expect(core?.userAdminPassword).toEqual('from-a-file');
        expect(core?.clientSystemSecret).toEqual('system-secret');
        expect(core?.secretsEncryptionKey).toEqual('MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=');
    });

    it('should read a connection url from a file', () => {
        process.env.REDIS_FILE = writeSecret('redis', 'redis://:secret@redis:6379\n');
        process.env.SMTP_FILE = writeSecret('smtp', 'smtp://user:secret@mail:587\n');

        const config = readConfigRawFromEnv<AuthupConfig>(SCHEMA);

        expect(config.redis).toEqual('redis://:secret@redis:6379');
        expect(config.smtp).toEqual('smtp://user:secret@mail:587');
    });

    it('should refuse a variable set next to its _FILE variable', () => {
        process.env.USER_ADMIN_PASSWORD = 'direct';
        process.env.USER_ADMIN_PASSWORD_FILE = writeSecret('admin', 'from-a-file');

        const { issues } = safeReadConfigRawFromEnv<AuthupConfig>(SCHEMA);

        expect(issues).toHaveLength(1);
        expect(issues[0].path).toEqual('core.userAdminPassword');
        expect(issues[0].message).toContain('USER_ADMIN_PASSWORD_FILE');
    });

    it('should refuse a _FILE variable naming a file that does not exist', () => {
        process.env.CLIENT_SYSTEM_SECRET_FILE = path.join(directory, 'missing');

        const { issues } = safeReadConfigRawFromEnv<AuthupConfig>(SCHEMA);

        expect(issues).toHaveLength(1);
        expect(issues[0].path).toEqual('core.clientSystemSecret');
    });

    it('should refuse a blank admin password and a blank system client secret', () => {
        process.env.USER_ADMIN_PASSWORD = '';
        process.env.CLIENT_SYSTEM_SECRET = ' '.repeat(3);

        const { issues } = safeReadConfigRawFromEnv<AuthupConfig>(SCHEMA);

        expect(issues.map((issue) => issue.env).sort()).toEqual(['CLIENT_SYSTEM_SECRET', 'USER_ADMIN_PASSWORD']);
        expect(issues[0].message).toContain('blank');
    });

    it.each([
        'SECRETS_ENCRYPTION_KEY',
        'SECRETS_ENCRYPTION_KEY_FILE',
        'USER_ADMIN_PASSWORD_FILE',
        'CLIENT_SYSTEM_SECRET_FILE',
    ])('should refuse a blank %s', (name) => {
        process.env[name] = '';

        const { issues } = safeReadConfigRawFromEnv<AuthupConfig>(SCHEMA);

        expect(issues).toHaveLength(1);
        expect(issues[0].message).toContain(name);
    });

    it('should leave an absent secret to the defaults', () => {
        delete process.env.SECRETS_ENCRYPTION_KEY;

        const { data, issues } = safeReadConfigRawFromEnv<AuthupConfig>(SCHEMA);

        expect(issues).toEqual([]);
        expect(data.core?.userAdminPassword).toBeUndefined();
        expect(data.core?.clientSystemSecret).toBeUndefined();
        expect(data.core?.secretsEncryptionKey).toBeUndefined();
    });

    it('should report every variable that cannot be read in one error, without its value', () => {
        process.env.PORT = 'not-a-port';
        process.env.MFA_FRESHNESS_MAX_AGE = '1h-not-a-number';
        process.env.USER_ADMIN_PASSWORD = '';

        let error : unknown;

        try {
            readConfigRawFromEnv<AuthupConfig>(SCHEMA);
        } catch (e) {
            error = e;
        }

        expect(error).toBeInstanceOf(ConfigError);

        const { issues, message } = error as ConfigError;

        expect(issues.map((issue) => issue.env).sort())
            .toEqual(['MFA_FRESHNESS_MAX_AGE', 'PORT', 'USER_ADMIN_PASSWORD']);
        expect(message).not.toContain('not-a-port');
        expect(message).not.toContain('1h-not-a-number');
    });
});
