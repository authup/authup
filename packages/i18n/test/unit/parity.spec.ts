/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { SystemPolicyName } from '@authup/access';
import {
    ClientIssueCode,
    EventName,
    IdentityProviderIssueCode,
    PermissionName,
    PolicyIssueCode,
    ScopeName,
} from '@authup/core-kit';
import { ErrorCode } from '@authup/errors';
import type { Translations } from 'ilingo';
import { describe, expect, it } from 'vitest';
import {
    CATALOGS,
    DEFAULT_LOCALE,
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
    TranslatorTranslationClientKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationMailKey,
    TranslatorTranslationNamespace,
    TranslatorTranslationVuecsKey,
} from '../../src/index.ts';

/**
 * Canonical key set per namespace — the single source of truth every
 * authored locale must match exactly (no missing keys, no extras).
 */
const EXPECTED_KEYS: Record<`${TranslatorTranslationNamespace}`, string[]> = {
    [TranslatorTranslationNamespace.ENTITY]: Object.values(TranslatorTranslationEntityKey),
    [TranslatorTranslationNamespace.FIELD]: Object.values(TranslatorTranslationFieldKey),
    [TranslatorTranslationNamespace.ACTION]: Object.values(TranslatorTranslationActionKey),
    [TranslatorTranslationNamespace.COMMON]: Object.values(TranslatorTranslationCommonKey),
    [TranslatorTranslationNamespace.CLIENT]: Object.values(TranslatorTranslationClientKey),
    [TranslatorTranslationNamespace.APP]: Object.values(TranslatorTranslationAppKey),
    [TranslatorTranslationNamespace.VUECS]: Object.values(TranslatorTranslationVuecsKey),
    [TranslatorTranslationNamespace.ERROR]: Object.values(ErrorCode),
    [TranslatorTranslationNamespace.MAIL]: Object.values(TranslatorTranslationMailKey),
    // The identifier enums are the key set, so a member added there fails
    // this suite until every locale carries its display name.
    [TranslatorTranslationNamespace.PERMISSION]: Object.values(PermissionName),
    [TranslatorTranslationNamespace.POLICY]: Object.values(SystemPolicyName),
    [TranslatorTranslationNamespace.SCOPE]: Object.values(ScopeName),
    [TranslatorTranslationNamespace.EVENT]: Object.values(EventName),
    [TranslatorTranslationNamespace.VALIDUP]: [
        ...Object.values(ClientIssueCode),
        ...Object.values(IdentityProviderIssueCode),
        ...Object.values(PolicyIssueCode),
    ],
};

/**
 * Reduce the shipped `CatalogNode` back to a `locale → namespace →
 * translations` lookup so the test asserts against the actual assembled
 * artifact (catching namespace mis-wiring), not the raw source records.
 * Mirrors the flat shape authup authors today (one translations group
 * per namespace, no sub-namespaces).
 */
function toRegistry(): Record<string, Record<string, Translations>> {
    const registry: Record<string, Record<string, Translations>> = {};

    for (const locale of CATALOGS.data) {
        const namespaces: Record<string, Translations> = {};

        for (const child of locale.data) {
            if (child.type !== 'namespace') {
                continue;
            }

            const data: Translations = {};

            for (const grandChild of child.data) {
                if (grandChild.type === 'translations') {
                    Object.assign(data, grandChild.data);
                }
            }

            namespaces[child.name] = data;
        }

        registry[locale.name] = namespaces;
    }

    return registry;
}

const registry = toRegistry();
const authoredLocales = Object.keys(registry);

describe('locale parity', () => {
    it('authors at least the default locale', () => {
        expect(authoredLocales).toContain('en');
    });

    it('authors the configured DEFAULT_LOCALE', () => {
        expect(authoredLocales).toContain(DEFAULT_LOCALE);
    });

    it('authors the de locale as documented', () => {
        expect(authoredLocales).toContain('de');
    });

    it('authors the fr locale as documented', () => {
        expect(authoredLocales).toContain('fr');
    });

    it('authors the es locale as documented', () => {
        expect(authoredLocales).toContain('es');
    });

    for (const locale of authoredLocales) {
        describe(`locale "${locale}"`, () => {
            for (const namespace of Object.values(TranslatorTranslationNamespace)) {
                const expectedKeys = EXPECTED_KEYS[namespace].slice().sort();
                const translations = registry[locale][namespace] ?? {};
                const actualKeys = Object.keys(translations).sort();

                it(`namespace "${namespace}" has exactly the expected keys`, () => {
                    expect(actualKeys).toEqual(expectedKeys);
                });

                it(`namespace "${namespace}" has non-empty values`, () => {
                    for (const key of expectedKeys) {
                        const value = translations[key];

                        // A value is either a plain string or an ilingo plural
                        // node (`{ type: 'plural', data: { one, other, ... } }`).
                        // Assert non-emptiness without assuming it is a string.
                        if (typeof value === 'string') {
                            expect(value.trim().length).toBeGreaterThan(0);
                        } else {
                            expect(value).toBeTypeOf('object');
                            expect(value).not.toBeNull();

                            const node = value as { type?: string, data?: Record<string, unknown> };

                            expect(node.type).toBe('plural');

                            const buckets = Object.values(node.data ?? {});

                            expect(buckets.length).toBeGreaterThan(0);

                            for (const bucket of buckets) {
                                expect(typeof bucket).toBe('string');
                                expect((bucket as string).trim().length).toBeGreaterThan(0);
                            }
                        }
                    }
                });
            }
        });
    }
});
