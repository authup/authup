/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    and,
    contains,
    defineQuery,
    inArray,
    or,
} from '@rapiq/core';
import { describe, expect, it } from 'vitest';
import { IDENTITY_PROVIDER_PROPERTY_NAMES_ALL } from '@authup/core-kit';
import { POLICY_OPTION_NAMES } from '../../../../src/core/entities/policy/constants.ts';
import { queryCodec, schemas } from '../../../../src/core/query/module.ts';
import { decodeQuery } from '../../../../src/core/query/index.ts';

// Schemas reached only through a relation of another schema: no sort, no own collection.
const INCLUDE_ONLY = new Set(['eventReference']);

// Text settings of an attribute table without a value index: anchored by another key, see the spec below.
const UNINDEXED = new Set([
    ...IDENTITY_PROVIDER_PROPERTY_NAMES_ALL.map((name) => `identityProvider.${name}`),
    ...POLICY_OPTION_NAMES.map((name) => `policy.${name}`),
]);

/**
 * The invariant the index declarations rest on: every allowed filter key
 * and every allowed sort key must LEAD a declared index.
 *
 * Anchor mode requires one conjunct per AND group to lead an index, and a
 * sort key list must equal a leftmost prefix of one index — so a key that
 * leads nothing is a hard 400 the moment a client filters or sorts by it
 * alone (no schema declares a filters default, so the drop path escalates
 * to a throw). An OR search is stricter still: EVERY branch must anchor,
 * which is what makes a compound `or(contains(name), contains(displayName))`
 * viable only when both columns lead an index.
 */
describe('core/query (indexed invariant)', () => {
    it('should have schemas to check', () => {
        expect(schemas.length).toBeGreaterThan(0);
    });

    it('should let every allowed filter key anchor an index', () => {
        const offenders : string[] = [];

        for (const schema of schemas) {
            const description = schema.describe();
            const leading = new Set((description.indexes || []).map((index: string[]) => index[0]));

            for (const key of description.filters?.allowed || []) {
                // refType alone is refused through the relation: see the spec below
                if (key === 'refType' && INCLUDE_ONLY.has(description.name as string)) {
                    continue;
                }

                if (!leading.has(key) && !UNINDEXED.has(`${description.name}.${key}`)) {
                    offenders.push(`${description.name}.${key}`);
                }
            }
        }

        expect(offenders).toEqual([]);
    });

    it('should decode an identity provider setting with an anchor and refuse it alone', async () => {
        await expect(decodeQuery({ filter: { protocol: 'oauth2', clientId: 'foo' } }, { schema: 'identityProvider' })).resolves.toBeDefined();
        await expect(decodeQuery({ filter: { clientId: 'foo' } }, { schema: 'identityProvider' })).rejects.toBeDefined();
    });

    it('should decode a policy option with an anchor and refuse it alone', async () => {
        await expect(decodeQuery({ filter: { type: 'composite', decisionStrategy: 'unanimous' } }, { schema: 'policy' })).resolves.toBeDefined();
        await expect(decodeQuery({ filter: { decisionStrategy: 'unanimous' } }, { schema: 'policy' })).rejects.toBeDefined();
    });

    /**
     * Guards both checks against passing vacuously. Each reads an
     * allow-list off the schema DESCRIPTION and iterates it, so a
     * renamed description key yields `undefined`, the loop never runs
     * and the invariant reports green while checking nothing — which is
     * exactly what the `sort` to `sorts` rename in rapiq 2.1.0 (#906)
     * did. The description is upstream's shape, so pin that it still
     * carries the block each check depends on, PER SCHEMA: asserting it
     * over the flattened set would let the other schemas keep the count
     * positive while one schema's block went missing and was silently
     * skipped by the loops' `|| []`.
     *
     * The block is asserted rather than a non-empty `allowed`, because
     * `describe()` reports a block for an undeclared parameter too. What
     * makes an undeclared sort allow-list unacceptable is a different
     * property, pinned separately below: rapiq falls back to a syntactic
     * name check without one, so an arbitrary key survives decode and
     * reaches `ORDER BY` (#3441).
     */
    it.each(['filters', 'sorts'] as const)('should describe %s for every schema', (parameter) => {
        const missing = schemas
            .map((schema) => schema.describe())
            .filter((description) => typeof description[parameter] === 'undefined')
            .map((description) => description.name);

        expect(missing).toEqual([]);
    });

    it('should have allow-listed keys to check at all', () => {
        const keys = schemas.flatMap((schema) => {
            const description = schema.describe();

            return [
                ...description.filters?.allowed || [],
                ...description.sorts?.allowed || [],
            ];
        });

        expect(keys.length).toBeGreaterThan(0);
    });

    it('should let every allowed sort key lead an index', () => {
        const offenders : string[] = [];

        for (const schema of schemas) {
            const description = schema.describe();
            const leading = new Set((description.indexes || []).map((index: string[]) => index[0]));

            for (const key of description.sorts?.allowed || []) {
                if (!leading.has(key)) {
                    offenders.push(`${description.name}.${key}`);
                }
            }
        }

        expect(offenders).toEqual([]);
    });

    /**
     * A schema with no `sorts` allow-list falls back to rapiq's syntactic
     * name check, so an arbitrary root key survives decode and is handed
     * to the adapter as an `ORDER BY` on a column that does not exist —
     * the driver rejects it and `sanitizeError` maps that to a 500, where
     * every declaring sibling fails soft and returns unsorted rows
     * (#3441, `clientScope` was the sole outlier).
     *
     * Asserted per schema rather than per endpoint: a per-endpoint case
     * would leave the next schema that forgets the block unguarded.
     */
    it('should decode refId alone on an event reference, with or without refType, and refuse refType alone', async () => {
        const id = '01a22cf1-34c1-7969-9457-32a19fe0cc41';

        await expect(decodeQuery({ filter: { 'references.refId': id } }, { schema: 'event' })).resolves.toBeDefined();
        await expect(decodeQuery({ filter: { 'references.refType': 'user', 'references.refId': id } }, { schema: 'event' })).resolves.toBeDefined();
        await expect(decodeQuery({ filter: { 'references.refType': 'user' } }, { schema: 'event' })).rejects.toBeDefined();
    });

    it('should not decode a sort on an include-only relation', async () => {
        for (const sort of ['references.refType', 'references.refId']) {
            for (const extra of [{}, { include: 'references' }]) {
                const parsed = await decodeQuery({ sort, ...extra }, { schema: 'event' }).catch(() => null);

                expect(JSON.stringify(parsed?.sorts ?? null)).not.toContain('references');
            }
        }
    });

    it.each(schemas
        .filter((schema) => !INCLUDE_ONLY.has(schema.describe().name as string))
        .map((schema) => [schema.describe().name as string, schema] as const))(
        'should strip an unknown sort key for %s',
        async (_name, schema) => {
            const description = schema.describe();
            const allowed = description.sorts?.allowed || [];

            // The positive control. The assertion below only proves an
            // ABSENCE, so it passes vacuously the moment sort keys stop
            // being decoded at all — the very failure the guard above
            // exists for, one wire-key rename away (`sort` was renamed to
            // `sorts` in rapiq 2.1.0). Decoding a key the schema allows
            // proves the pipeline under test is live for THIS schema.
            const [permitted] = allowed;

            expect(permitted, 'schema declares no sort key to control against').toBeDefined();

            const control = await decodeQuery({ sort: permitted }, { schema });

            expect(JSON.stringify(control.sorts ?? null)).toContain(permitted);

            const parsed = await decodeQuery({ sort: 'totallyBogusColumn' }, { schema });

            expect(JSON.stringify(parsed.sorts ?? null)).not.toContain('totallyBogusColumn');
        },
    );

    /**
     * The console's list search, end to end through the real encoder: the
     * kit's `queryFilters` hook searches name and display name at once,
     * and the header realm switcher injects its scope alongside.
     *
     * Both shapes are pinned because they fail differently:
     *
     * - `AND(realmScope, or(...))` anchors on `realmId`, so the OR rides
     *   along as residual filtering and survives even a branch that leads
     *   no index;
     * - the bare OR carries no such anchor, so EVERY branch must lead one
     *   and a single missing index rejects the whole search with a 400.
     *
     * A missing allow-list entry (`keyNotAllowed`) fails both.
     */
    describe('console list search', () => {
        const REALM_ID = '11111111-1111-1111-1111-111111111111';

        const searchable = schemas
            .map((schema) => ({ schema, description: schema.describe() }))
            .filter(({ description }) => (description.filters?.allowed || []).includes('name'));

        it('should cover the searchable schemas', () => {
            expect(searchable.length).toBeGreaterThan(0);
        });

        it.each(searchable.map(({ schema, description }) => [description.name as string, schema] as const))(
            'should decode both search shapes for %s',
            async (_name, schema) => {
                const description = schema.describe();
                const allowed = description.filters?.allowed || [];

                const search = allowed.includes('displayName') ?
                    or(contains('name', 'foo'), contains('displayName', 'foo')) :
                    contains('name', 'foo');

                const shapes = [search];

                if (allowed.includes('realmId')) {
                    // header realm switcher: active realm + global rows
                    shapes.push(and(inArray('realmId', [REALM_ID, null] as any), search));
                }

                for (const filters of shapes) {
                    const encoded = queryCodec.encode(defineQuery({ filters } as any));

                    expect(encoded).toBeTruthy();

                    // throws (keyNotAllowed / keyCombinationNotIndexed) on regression

                    const parsed = await decodeQuery(encoded as string, { schema });

                    expect(JSON.stringify(parsed.filters)).toContain('foo');
                }
            },
        );
    });
});
