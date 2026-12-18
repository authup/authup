<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import {
    injectHTTPClient,
    injectStore,
    useTranslations,
} from '@authup/client-web-kit';
import { useTranslate } from '@ilingo/vue';
import { AUserForm } from '@authup/client-web-components';
import type { Path, User } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { storeToRefs } from 'pinia';
import { defineComponent, onMounted, ref } from 'vue';
import PageError from '../components/PageError.vue';
import { useAccountToasts, usePageError } from './utils.ts';

export default defineComponent({
    components: { AUserForm, PageError },
    setup() {
        const store = injectStore();
        const httpClient = injectHTTPClient();
        const { realmId } = storeToRefs(store);

        // The store carries only the identity the token asserts (id, name,
        // display name, email), so the page loads the record whose every
        // column this form writes. `email` is `select: false` and must be
        // requested: without it the form would render an empty email box and
        // submit a null over the user's address.
        const entity = ref<User | null>(null);

        // Kept apart from the record: the form's update response carries no
        // relation, so reading it off `entity` would drop the line on save.
        const path = ref<Path | null>(null);

        const toasts = useAccountToasts();
        const pageError = usePageError();
        const translate = useTranslate();

        const translations = useTranslations([
            // the page's tab label, like every account page; "General" is
            // the title of the form's first section
            {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.ACCOUNT,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.PATH,
            },
        ]);

        const handleUpdated = async (updated: User) => {
            entity.value = updated;
            store.setUser(updated, { saved: true });

            toasts.success(await translate({
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.ACCOUNT_UPDATED,
            }));
        };

        const handleFailed = (e: Error) => toasts.error(e);

        // The load is the page's only content, so a failure renders the
        // error state rather than a toast over an empty surface.
        const load = async () => {
            try {
                const { data } = await httpClient.user.getOne('@me', {
                    fields: ['+email'],
                    relations: ['path'],
                });

                entity.value = data;
                path.value = data.path ?? null;
                pageError.reset();
            } catch (e) {
                await pageError.capture(e);
            }
        };

        onMounted(load);

        return {
            entity,
            path,
            realmId,
            translations,
            error: pageError.error,
            load,
            handleUpdated,
            handleFailed,
        };
    },
});
</script>
<template>
    <div>
        <h2 class="text-lg font-semibold mb-2">
            {{ translations.account }}
        </h2>
        <PageError
            v-if="error"
            @retry="load"
        />
        <template v-else-if="entity">
            <p
                v-if="path"
                class="text-sm text-fg-muted mb-2"
            >
                {{ translations.path }}: {{ path.path }}
            </p>
            <AUserForm
                :can-manage="false"
                :realm-id="realmId"
                :entity="entity"
                @updated="handleUpdated"
                @failed="handleFailed"
            />
        </template>
    </div>
</template>
