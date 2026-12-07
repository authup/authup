/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { RealmValidator } from '../../../src/index.ts';

describe('src/domains/realm', () => {
    it('should validate the realm settings, null included', async () => {
        const validator = new RealmValidator();
        const output = await validator.run({ registrationEnabled: false, emailVerificationEnabled: null }, { group: 'update' });

        expect(output).toEqual({ registrationEnabled: false, emailVerificationEnabled: null });

        const invalid : Record<string, unknown> = { passwordRecoveryEnabled: 'yes' };

        await expect(validator.run(invalid, { group: 'update' })).rejects.toThrow();
    });
});
