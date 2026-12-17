/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EntityType } from '@authup/core-kit';
import type { ClientCertificateIdentity } from '@authup/core-kit';
import { TranslatorTranslationEntityKey, TranslatorTranslationNamespace, TranslatorTranslationVuecsKey } from '@authup/i18n';
import type { SlotsType } from 'vue';
import { defineComponent } from 'vue';
import { useTranslation } from '@authup/client-web-kit';
import type { EntityCollectionVSlots } from '../../utility/index.ts';
import {
    defineEntityCollectionManager,
    defineEntityCollectionVEmitOptions,
    defineEntityCollectionVProps,
} from '../../utility/index.ts';

export const AClientCertificateIdentities = defineComponent({
    props: {
        ...defineEntityCollectionVProps<ClientCertificateIdentity>(),
        clientId: {
            type: String,
            default: undefined,
        },
    },
    emits: defineEntityCollectionVEmitOptions<ClientCertificateIdentity>(),
    slots: Object as SlotsType<EntityCollectionVSlots<ClientCertificateIdentity>>,
    setup(props, ctx) {
        const { render } = defineEntityCollectionManager({
            type: `${EntityType.CLIENT_CERTIFICATE_IDENTITY}`,
            props,
            setup: ctx,
            // The channel carries the identities of every client.
            socket: {
                processEvent(event) {
                    return !props.clientId || event.data.clientId === props.clientId;
                },
            },
        });

        const translationName = useTranslation({
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.CLIENT_CERTIFICATE_IDENTITY,
            count: 2,
        });

        const translation = useTranslation({
            namespace: TranslatorTranslationNamespace.VUECS,
            key: TranslatorTranslationVuecsKey.NO_MORE,
            data: { name: translationName },
        });

        return () => render({ noMore: { content: translation.value } });
    },
});

export default AClientCertificateIdentities;
