/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EntityType } from '@authup/core-kit';
import type { Path } from '@authup/core-kit';
import {
    TranslatorTranslationCommonKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
    TranslatorTranslationVuecsKey,
} from '@authup/i18n';
import { contains, or } from '@rapiq/core';
import { VCBadge } from '@vuecs/elements';
import type { SlotsType } from 'vue';
import { defineComponent, h } from 'vue';
import { useTranslation } from '@authup/client-web-kit';
import type { EntityCollectionVSlots } from '../../utility/index.ts';
import {
    defineEntityCollectionManager,
    defineEntityCollectionVEmitOptions,
    defineEntityCollectionVProps,
} from '../../utility/index.ts';

export const APaths = defineComponent({
    props: defineEntityCollectionVProps<Path>(),
    emits: defineEntityCollectionVEmitOptions<Path>(),
    slots: Object as SlotsType<EntityCollectionVSlots<Path>>,
    setup(props, ctx) {
        const { render } = defineEntityCollectionManager({
            type: `${EntityType.PATH}`,
            props,
            setup: ctx,
            // The path schema deliberately allows no filter on `name`: the
            // segment leads no index, and rapiq answers an unknown filter
            // key with `keyNotAllowed` (400) rather than pruning it, so the
            // default `name` search would fail every request. A folder is
            // identified by its full derived path anyway, which is what a
            // reader types.
            queryFilters: (value: string) => or(
                contains('path', value),
                contains('displayName', value),
            ),
        });

        const translationName = useTranslation({
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.PATH,
            count: 2,
        });

        const translation = useTranslation({
            namespace: TranslatorTranslationNamespace.VUECS,
            key: TranslatorTranslationVuecsKey.NO_MORE,
            data: { name: translationName },
        });

        const translationGlobal = useTranslation({
            namespace: TranslatorTranslationNamespace.COMMON,
            key: TranslatorTranslationCommonKey.GLOBAL,
        });

        // One path may exist globally and in a realm, so a row shows the full
        // path and marks a global folder.
        const renderItem = (item: Path) => h('span', [
            item.path,
            item.realmId === null ?
                h(VCBadge, {
                    class: 'ms-2',
                    color: 'neutral',
                    variant: 'soft',
                }, { default: () => translationGlobal.value }) :
                null,
            item.displayName ?
                h('small', { class: 'block text-fg-muted' }, item.displayName) :
                null,
        ]);

        return () => render({
            item: { content: renderItem },
            noMore: { content: translation.value },
        });
    },
});

export default APaths;
