<script lang="ts">
import { useTranslations } from '@authup/client-web-kit';
import { APathTree } from '../entities/path/index.ts';
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { VCAlert } from '@vuecs/elements';
import { VCFilterField } from '@vuecs/filters';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import type { PathScope } from '../../composables/path-scope/index.ts';

/** The folder tree of an entity collection view's filter panel. */
export default defineComponent({
    components: {
        APathTree,
        VCAlert,
        VCFilterField,
    },
    props: {
        scope: {
            type: Object as PropType<PathScope>,
            required: true,
        },
    },
    setup(props) {
        const value = computed<string | null>({
            get: () => props.scope.path.value,
            set: (next) => props.scope.select(next),
        });

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PATH_SCOPE },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PATH_SCOPE_ALL },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PATH_SCOPE_INCOMPLETE },
        ]);

        return {
            incomplete: props.scope.optionsTruncated,
            paths: props.scope.options,
            translations,
            value,
        };
    },
});
</script>
<template>
    <VCFilterField :label="translations.pathScope">
        <APathTree
            v-model="value"
            :paths="paths"
            :all-label="translations.pathScopeAll"
        />
        <VCAlert
            v-if="incomplete"
            color="warning"
            variant="soft"
        >
            {{ translations.pathScopeIncomplete }}
        </VCAlert>
    </VCFilterField>
</template>
