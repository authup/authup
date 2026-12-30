/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityTypeMap } from '@authup/core-kit';
import type { TranslatorTranslationEntityKey } from '@authup/i18n';
import { TranslatorTranslationNamespace, TranslatorTranslationVuecsKey } from '@authup/i18n';
import { useTranslation } from '@authup/client-web-kit';
import type { SlotsType } from 'vue';
import { defineComponent } from 'vue';
import { defineEntityCollectionManager } from './module.ts';
import type { EntityCollectionVSlots } from './types.ts';
import { defineEntityCollectionVEmitOptions, defineEntityCollectionVProps } from './utils/index.ts';

/**
 * The list component of an entity, for a list that needs nothing beyond the
 * manager. The type is also the translation key of the entity's name.
 */
export function defineEntityCollectionComponent<TYPE extends keyof EntityTypeMap & `${TranslatorTranslationEntityKey}`>(type: TYPE) {
    return defineComponent({
        props: defineEntityCollectionVProps<EntityTypeMap[TYPE]>(),
        emits: defineEntityCollectionVEmitOptions<EntityTypeMap[TYPE]>(),
        slots: Object as SlotsType<EntityCollectionVSlots<EntityTypeMap[TYPE]>>,
        setup(props, ctx) {
            const { render } = defineEntityCollectionManager({
                type,
                props,
                setup: ctx,
            });

            const translationName = useTranslation({
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: type,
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
}
