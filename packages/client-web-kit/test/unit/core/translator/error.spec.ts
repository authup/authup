/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ClientValidator, IdentityProviderLDAPAttributesValidator } from '@authup/core-kit';
import { ErrorCode } from '@authup/errors';
import { ValidatorGroup } from '@authup/kit';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { useErrorTranslator } from '../../../../src/index.ts';
import { mountKitComponent } from '../../../utils/index.ts';

function mountTranslator(error: unknown, locale?: string) {
    const component = defineComponent({
        setup() {
            const translate = useErrorTranslator();
            const text = ref('');

            translate(error).then((value) => {
                text.value = value;
            });

            return () => h('p', text.value);
        },
    });

    return mountKitComponent(component, undefined, {}, { translatorLocale: locale });
}

describe('useErrorTranslator', () => {
    it('should show the server message of a generic bad request', async () => {
        const { wrapper } = mountTranslator({
            code: ErrorCode.BAD_REQUEST,
            message: 'The certificate chain could not be parsed.',
        });

        await flushPromises();

        expect(wrapper.text()).toEqual('The certificate chain could not be parsed.');
    });

    it('should translate a specific code over the server message', async () => {
        const { wrapper } = mountTranslator({
            code: ErrorCode.ENTITY_CONFLICT,
            message: 'raw conflict message',
        });

        await flushPromises();

        expect(wrapper.text()).not.toEqual('raw conflict message');
        expect(wrapper.text().length).toBeGreaterThan(0);
    });

    it('should fall back to the translated generic text without a message', async () => {
        const { wrapper } = mountTranslator({ code: ErrorCode.BAD_REQUEST });

        await flushPromises();

        expect(wrapper.text()).toEqual('The request could not be processed.');
    });

    it('should not show the transport message of a bad request without a body message', async () => {
        const { wrapper } = mountTranslator({
            message: 'Request failed with status code 400',
            response: { status: 400, data: { code: ErrorCode.BAD_REQUEST } },
        });

        await flushPromises();

        expect(wrapper.text()).toEqual('The request could not be processed.');
    });

    it('should translate a domain validation code in the active locale', async () => {
        const error = await new ClientValidator()
            .run({ backchannelLogoutUri: 'https://user:secret@app.example.com/logout' }, { group: ValidatorGroup.UPDATE })
            .catch((e: unknown) => e);

        const { wrapper } = mountTranslator(error, 'de');

        await flushPromises();

        expect(wrapper.text()).toEqual('Die URL darf keinen Benutzernamen und kein Passwort enthalten');
    });

    it('should interpolate the data of a parameterized domain validation code', async () => {
        const input : Record<string, unknown> = { protocol: 'oauth2' };
        const error = await new IdentityProviderLDAPAttributesValidator({ pathsToInclude: ['protocol'] })
            .run(input)
            .catch((e: unknown) => e);

        const { wrapper } = mountTranslator(error);

        await flushPromises();

        expect(wrapper.text()).toEqual('The protocol must be ldap');
    });
});
