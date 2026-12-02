<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { useTranslator } from '@authup/client-web-kit';
import { ASessionsView } from '@authup/client-web-components';
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import type { PropType } from 'vue';
import { defineComponent } from 'vue';
import { useToast } from '../../../composables/toast.ts';

/** The package's sessions view, confirming a "log out everywhere" with a toast. */
export default defineComponent({
    components: { ASessionsView },
    props: {
        entity: {
            type: Object as PropType<{ id: string }>,
            required: true,
        },
        filterKey: {
            type: String as PropType<'userId' | 'clientId'>,
            default: 'userId',
        },
    },
    setup() {
        const toast = useToast();
        const translate = useTranslator();

        const handleRevoked = async (count: number) => {
            toast.show({
                variant: 'success',
                body: await translate({
                    namespace: TranslatorTranslationNamespace.APP,
                    key: TranslatorTranslationAppKey.SESSION_REVOKE_ALL_SUCCESS,
                    data: { amount: count },
                }),
            });
        };

        return { handleRevoked };
    },
});
</script>
<template>
    <ASessionsView
        :entity="entity"
        :filter-key="filterKey"
        @revoked="handleRevoked"
    />
</template>
