<script lang="ts">
import { EntityType, PermissionName } from '@authup/core-kit';
import { TranslatorTranslationAppKey } from '@authup/i18n';
import { defineComponent } from 'vue';
import { AdminSectionName } from '../../sections/name.ts';
import CollectionShell from '../CollectionShell.vue';

export default defineComponent({
    components: { CollectionShell },
    setup() {
        return {
            section: AdminSectionName.IDENTITY_PROVIDERS,
            type: EntityType.IDENTITY_PROVIDER,
            description: TranslatorTranslationAppKey.IDENTITY_PROVIDER_DESCRIPTION,
            createPermission: PermissionName.IDENTITY_PROVIDER_CREATE,
        };
    },
});
</script>
<template>
    <CollectionShell
        :section="section"
        :type="type"
        :description="description"
        :create-permission="createPermission"
    />
</template>
