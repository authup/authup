/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { provideIlingo } from '@ilingo/vue';
import {
    Ilingo,
    MemoryStore,
    defineCatalog,
    defineLocale,
    defineNamespace,
    defineTranslations,
} from 'ilingo';
import { describe, expect, it } from 'vitest';
import type { Ref } from 'vue';
import { defineComponent, h } from 'vue';
import { injectTranslatorLocale, useTranslator } from '../../../../src/index.ts';
import { mountKitComponent } from '../../../utils/index.ts';

type Captured = {
    translate?: ReturnType<typeof useTranslator>,
    locale?: Ref<string>,
};

function mountTranslator() : Required<Captured> {
    const captured : Captured = {};

    const child = defineComponent({
        setup() {
            captured.translate = useTranslator();
            captured.locale = injectTranslatorLocale();

            return () => h('div');
        },
    });

    mountKitComponent(defineComponent({
        setup() {
            provideIlingo(new Ilingo({
                store: new MemoryStore({
                    data: defineCatalog([
                        defineLocale('en', [
                            defineNamespace('test', [defineTranslations({ greeting: 'Hello', empty: '' })]),
                        ]),
                        defineLocale('de', [
                            defineNamespace('test', [defineTranslations({ greeting: 'Hallo' })]),
                        ]),
                    ]),
                }),
            }));

            return () => h(child);
        },
    }));

    return captured as Required<Captured>;
}

describe('useTranslator', () => {
    it('resolves a translation in the active locale', async () => {
        const { translate } = mountTranslator();

        await expect(translate({ namespace: 'test', key: 'greeting' })).resolves.toEqual('Hello');
    });

    it('reads the active locale on every call', async () => {
        const { translate, locale } = mountTranslator();

        locale.value = 'de';

        await expect(translate({ namespace: 'test', key: 'greeting' })).resolves.toEqual('Hallo');
    });

    it('honors a locale given in the context', async () => {
        const { translate } = mountTranslator();

        await expect(translate({
            namespace: 'test',
            key: 'greeting',
            locale: 'de',
        })).resolves.toEqual('Hallo');
    });

    it('answers <namespace>.<key> for a missing or empty translation', async () => {
        const { translate } = mountTranslator();

        await expect(translate({ namespace: 'test', key: 'missing' })).resolves.toEqual('test.missing');
        await expect(translate({ namespace: 'test', key: 'empty' })).resolves.toEqual('test.empty');
    });
});
