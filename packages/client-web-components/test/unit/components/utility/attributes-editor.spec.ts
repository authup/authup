/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AttributeValue } from 'repoly';
import { ATTRIBUTE_CUSTOM_KEYS_MAX_DEFAULT, ATTRIBUTE_VALUE_LENGTH_MAX } from 'repoly';
import { flushPromises } from '@vue/test-utils';
import { VCFormSelect } from '@vuecs/forms';
import {
    afterEach,
    describe,
    expect,
    it,
} from 'vitest';
import { AAttributesEditor } from '../../../../src/components/utility/index.ts';
import type { AttributesEditorChange } from '../../../../src/components/utility/index.ts';
import { mountKitComponent } from '../../../utils/index.ts';

const mounted : { unmount: () => void }[] = [];

afterEach(() => {
    while (mounted.length > 0) {
        mounted.pop()?.unmount();
    }
});

async function mountEditor(value?: Record<string, AttributeValue>) {
    const { wrapper } = mountKitComponent(AAttributesEditor, { value });

    mounted.push(wrapper);

    await flushPromises();

    const lastChange = () : AttributesEditorChange | undefined => {
        const events = wrapper.emitted('change') as AttributesEditorChange[][] | undefined;

        return events ? events[events.length - 1]?.[0] : undefined;
    };

    const row = (index: number) => wrapper.findAll('[data-attribute-row]')[index]!;

    const add = async () => {
        await wrapper.find('[data-attribute-add]').trigger('click');
    };

    const setKey = async (index: number, input: string) => {
        await row(index).find('[data-attribute-key]').setValue(input);
    };

    const setText = async (index: number, input: string) => {
        const element = row(index).find('[data-attribute-value]');
        const field = element.element.tagName === 'TEXTAREA' || element.element.tagName === 'INPUT' ?
            element :
            element.find('input, textarea');

        await field.setValue(input);
    };

    const setType = async (index: number, type: string) => {
        const select = wrapper.findAllComponents(VCFormSelect)[index]!;

        await select.vm.$emit('update:modelValue', type);
    };

    const issues = () => wrapper.findAll('[data-attribute-issue]').map((element) => element.text());

    return {
        wrapper,
        lastChange,
        row,
        add,
        setKey,
        setText,
        setType,
        issues,
    };
}

describe('AAttributesEditor', () => {
    it('should list the stored attributes by their type', async () => {
        const { wrapper } = await mountEditor({
            team: 'blue',
            level: 3,
            admin: true,
            tags: { a: 1 },
        });

        expect(wrapper.findAll('[data-attribute-row]')).toHaveLength(4);
        expect(wrapper.findAllComponents(VCFormSelect).map((select) => select.props('modelValue')))
            .toEqual(['string', 'number', 'boolean', 'true', 'json']);
    });

    it('should emit a new number attribute with its typed value', async () => {
        const editor = await mountEditor({});

        await editor.add();
        await editor.setKey(0, 'k');
        await editor.setType(0, 'number');
        await editor.setText(0, '5');
        await flushPromises();

        expect(editor.lastChange()).toEqual({ patch: { k: 5 }, valid: true });
    });

    it('should emit null for a removed stored key and omit an unchanged one', async () => {
        const editor = await mountEditor({ k: 'v', other: 'x' });

        await editor.row(0).find('[data-attribute-remove]').trigger('click');
        await flushPromises();

        expect(editor.lastChange()).toEqual({ patch: { k: null }, valid: true });
    });

    it('should emit a changed stored value', async () => {
        const editor = await mountEditor({ k: 'v' });

        await editor.setText(0, 'w');
        await flushPromises();

        expect(editor.lastChange()).toEqual({ patch: { k: 'w' }, valid: true });
    });

    it('should refuse an invalid key', async () => {
        const editor = await mountEditor({});

        await editor.add();
        await editor.setKey(0, 'a b');
        await editor.setText(0, 'v');
        await flushPromises();

        expect(editor.lastChange()?.valid).toBe(false);
        expect(editor.issues()).toHaveLength(1);
        expect(editor.issues()[0]).toContain('letters');
    });

    it('should refuse a key used twice', async () => {
        const editor = await mountEditor({ k: 'v' });

        await editor.add();
        await editor.setKey(1, 'k');
        await editor.setText(1, 'w');
        await flushPromises();

        expect(editor.lastChange()?.valid).toBe(false);
        expect(editor.issues()).toHaveLength(2);
    });

    it('should show a JSON parse error', async () => {
        const editor = await mountEditor({});

        await editor.add();
        await editor.setKey(0, 'k');
        await editor.setType(0, 'json');
        await editor.setText(0, '{"a":');
        await flushPromises();

        expect(editor.lastChange()?.valid).toBe(false);
        expect(editor.issues()).toEqual(['Enter valid JSON.']);

        await editor.setText(0, '{"a":1}');
        await flushPromises();

        expect(editor.lastChange()).toEqual({ patch: { k: { a: 1 } }, valid: true });
    });

    it.each(['1e400', '{"a":[1e400]}'])('should refuse JSON holding a number out of range (%s)', async (text) => {
        const editor = await mountEditor({});

        await editor.add();
        await editor.setKey(0, 'k');
        await editor.setType(0, 'json');
        await editor.setText(0, text);
        await flushPromises();

        expect(editor.lastChange()?.valid).toBe(false);
        expect(editor.issues()).toEqual(['Enter valid JSON.']);
    });

    it('should refuse a value whose stored text is too long', async () => {
        const editor = await mountEditor({});

        await editor.add();
        await editor.setKey(0, 'k');
        await editor.setText(0, 'x'.repeat(ATTRIBUTE_VALUE_LENGTH_MAX + 1));
        await flushPromises();

        expect(editor.lastChange()?.valid).toBe(false);
        expect(editor.issues()).toEqual([`At most ${ATTRIBUTE_VALUE_LENGTH_MAX} characters.`]);
    });

    it('should not add a key past the limit', async () => {
        const stored : Record<string, AttributeValue> = {};

        for (let i = 0; i < ATTRIBUTE_CUSTOM_KEYS_MAX_DEFAULT; i++) {
            stored[`k${i}`] = i;
        }

        const editor = await mountEditor(stored);

        expect(editor.wrapper.find('[data-attribute-add]').attributes('disabled')).toBeDefined();

        await editor.add();

        expect(editor.wrapper.findAll('[data-attribute-row]')).toHaveLength(ATTRIBUTE_CUSTOM_KEYS_MAX_DEFAULT);
    });

    it('should ignore a row that is still blank', async () => {
        const editor = await mountEditor({ k: 'v' });

        await editor.add();
        await editor.setText(0, 'w');
        await flushPromises();

        expect(editor.lastChange()).toEqual({ patch: { k: 'w' }, valid: true });
        expect(editor.issues()).toEqual([]);
    });
});
