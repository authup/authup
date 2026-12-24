<script lang="ts">
import { useTranslation } from '@authup/client-web-kit';
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { VCButton } from '@vuecs/button';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import { defineComponent } from 'vue';

/**
 * The details link of a row or card. A disabled one carries no target
 * (#3071): an `<a>` has no native disabled state.
 */
export default defineComponent({
    components: { VCButton, VCIcon },
    props: {
        to: {
            type: String,
            required: true,
        },
        disabled: {
            type: Boolean,
            default: false,
        },
    },
    setup() {
        const label = useTranslation({
            namespace: TranslatorTranslationNamespace.APP,
            key: TranslatorTranslationAppKey.DETAILS,
        });

        return { label, VCLink };
    },
});
</script>
<template>
    <VCButton
        :as="VCLink"
        :to="disabled ? undefined : to"
        :aria-label="label"
        :title="label"
        size="sm"
        color="primary"
        variant="outline"
        :disabled="disabled"
    >
        <template #leading>
            <VCIcon name="fa6-solid:bars" />
        </template>
    </VCButton>
</template>
