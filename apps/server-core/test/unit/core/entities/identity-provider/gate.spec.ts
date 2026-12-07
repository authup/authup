/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IFilter } from '@rapiq/core';
import { Filter, eq } from '@rapiq/core';
import { createAllowAllActor } from '@authup/server-test-kit';
import { describe, expect, it } from 'vitest';
import { buildConfigReadGates, createConfigFiltersGate } from '../../../../../src/core/entities/identity-provider/gate.ts';

function conditionalActor() {
    const actor = createAllowAllActor();

    actor.permissionEvaluator.setCompileResult({ verdict: 'conditional', condition: eq('realmId', 'realm') });

    return actor;
}

describe('core/entities/identity-provider/gate', () => {
    const gate = createConfigFiltersGate();

    it('should AND the reach into a root setting filter', async () => {
        const input : IFilter = new Filter('eq', 'clientId', 'foo');

        const output = await gate(input, { actor: conditionalActor() });

        expect(output).not.toBe(input);
        expect(JSON.stringify(output)).toContain('realm');
    });

    it('should refuse a setting filter below a relation under a conditional reach', async () => {
        await expect(gate(new Filter('eq', 'provider.clientId', 'foo'), { actor: conditionalActor() }))
            .rejects.toBeDefined();
    });

    it('should refuse a secret below a relation and gate it at the root', async () => {
        const gates = buildConfigReadGates();
        const actor = createAllowAllActor();

        actor.permissionEvaluator.setCompileResult({ verdict: 'allow' });

        expect(await gates.clientSecret(actor, { parameter: 'fields', path: 'provider' })).toBe(false);
        expect(await gates.clientSecret(actor, { parameter: 'fields', path: '' })).toBe(true);
        expect(await gates.tokenUrl(actor, { parameter: 'fields', path: 'provider' })).toBe(true);
    });
});
