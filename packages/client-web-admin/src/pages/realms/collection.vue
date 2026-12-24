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
            section: AdminSectionName.REALMS,
            type: EntityType.REALM,
            description: TranslatorTranslationAppKey.REALM_DESCRIPTION,
            createPermission: PermissionName.REALM_CREATE,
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
