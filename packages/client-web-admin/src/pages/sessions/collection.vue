<script lang="ts">
import { EntityType } from '@authup/core-kit';
import { TranslatorTranslationAppKey } from '@authup/i18n';
import { defineComponent } from 'vue';
import { AdminSectionName } from '../../sections/name.ts';
import CollectionShell from '../CollectionShell.vue';

export default defineComponent({
    components: { CollectionShell },
    setup() {
        return {
            section: AdminSectionName.SESSIONS,
            type: EntityType.SESSION,
            description: TranslatorTranslationAppKey.SESSION_DESCRIPTION,
        };
    },
});
</script>
<template>
    <CollectionShell
        :section="section"
        :type="type"
        :description="description"
    />
</template>
