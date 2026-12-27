<script lang="ts">
import { injectHTTPClient, useTranslation } from '@authup/client-web-kit';
import { EntityType } from '@authup/core-kit';
import { TranslatorTranslationCommonKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { VCBadge } from '@vuecs/elements';
import { defineComponent } from 'vue';
import { buildRecordHeading } from '../../composables/index.ts';
import { AdminSectionName } from '../../sections/name.ts';
import RecordShell from '../RecordShell.vue';
import type { ShellRecordHeadingFn, ShellRecordLoadFn } from '../types.ts';

export default defineComponent({
    components: { RecordShell, VCBadge },
    setup() {
        const httpClient = injectHTTPClient();

        const load : ShellRecordLoadFn = (id) => httpClient
            .path
            .getOne(id)
            .then((response) => response.data);

        // The heading leads with the segment name (or the display name), so
        // the full path is what the line under it should say. It only falls
        // back to the derived path where the folder carries no description
        // of its own.
        const heading : ShellRecordHeadingFn = (record) => buildRecordHeading({
            ...record,
            description: record.description || (typeof record.path === 'string' ? record.path : null),
        });

        return {
            section: AdminSectionName.PATHS,
            type: EntityType.PATH,
            globalLabel: useTranslation({
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.GLOBAL,
            }),
            heading,
            load,
        };
    },
});
</script>
<template>
    <RecordShell
        :section="section"
        :type="type"
        :load="load"
        :heading="heading"
        back
    >
        <template #title="{ entity }">
            <VCBadge
                v-if="entity.realmId === null"
                color="neutral"
                variant="soft"
                class="ms-2 align-middle"
            >
                {{ globalLabel }}
            </VCBadge>
        </template>
    </RecordShell>
</template>
