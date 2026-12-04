/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */
import {
    describe,
    expect,
    expectTypeOf,
    it,
} from 'vitest';
import { z } from 'zod';
import type { PropertyGroup, PropertyValues, RealmSettings } from '../../../src/index.ts';
import {
    REALM_PROPERTIES,
    RealmValidator,
    defineGroup,
    defineProperties,
    getPropertyNames,
    readPropertyGroup,
    writePropertyGroup,
} from '../../../src/index.ts';

const registry = defineProperties({
    enabled: { schema: z.boolean().nullable(), fallback: 'narrow' },
    smtp: defineGroup({
        host: { schema: z.string() },
        port: { schema: z.number().int() },
    }),
});

describe('src/domains/property', () => {
    it('should flatten a group to group + capitalized member', () => {
        expect(getPropertyNames(registry)).toEqual(['enabled', 'smtpHost', 'smtpPort']);
    });

    it('should read and write a group without its prefix', () => {
        const entity = {
            enabled: true,
            smtpHost: 'mail.example.org',
            smtpPort: 587,
        };

        expect(readPropertyGroup(entity, registry, 'smtp')).toEqual({ host: 'mail.example.org', port: 587 });
        expect(writePropertyGroup(registry, 'smtp', { port: 465, unknown: 1 })).toEqual({ smtpPort: 465 });
        expect(readPropertyGroup(entity, registry, 'enabled')).toEqual({});
    });

    it('should derive the wire and the group types', () => {
        expectTypeOf<PropertyValues<typeof registry>>().toEqualTypeOf<{
            enabled?: boolean | null,
        } & {
            smtpHost?: string,
            smtpPort?: number,
        }>();
        expectTypeOf<PropertyGroup<typeof registry, 'smtp'>>().toEqualTypeOf<{
            host?: string,
            port?: number,
        }>();
    });

    it('should spell the realm settings exactly as the registry declares them', () => {
        expectTypeOf<RealmSettings>().toEqualTypeOf<PropertyValues<typeof REALM_PROPERTIES>>();
    });

    it('should validate the realm settings, null included', async () => {
        expect(getPropertyNames(REALM_PROPERTIES)).toEqual([
            'registrationEnabled',
            'passwordRecoveryEnabled',
            'emailVerificationEnabled',
        ]);

        const validator = new RealmValidator();
        const output = await validator.run({ registrationEnabled: false, emailVerificationEnabled: null }, { group: 'update' });

        expect(output).toEqual({ registrationEnabled: false, emailVerificationEnabled: null });

        const invalid : Record<string, unknown> = { passwordRecoveryEnabled: 'yes' };

        await expect(validator.run(invalid, { group: 'update' })).rejects.toThrow();
    });
});
