<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { TranslatorTranslationClientKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { VCIcon } from '@vuecs/icon';
import { computed, defineComponent } from 'vue';
import { useTranslation } from '@authup/client-web-kit';

export default defineComponent({
    components: { VCIcon },
    props: {
        // Empty when the identity could not be resolved to a user (e.g. a
        // non-user session) — the account row is then hidden, leaving only
        // the account-switch escape hatch.
        identityName: {
            type: String,
            default: '',
        },
    },
    emits: ['continue', 'switch'],
    setup(props, { emit }) {
        const title = useTranslation({
            namespace: TranslatorTranslationNamespace.CLIENT,
            key: TranslatorTranslationClientKey.SELECT_ACCOUNT_TITLE,
        });

        const continueLabel = useTranslation({
            namespace: TranslatorTranslationNamespace.CLIENT,
            key: TranslatorTranslationClientKey.CONTINUE_AS,
            data: { name: computed(() => props.identityName) },
        });

        const signedInLabel = useTranslation({
            namespace: TranslatorTranslationNamespace.CLIENT,
            key: TranslatorTranslationClientKey.SIGNED_IN,
        });

        const switchLabel = useTranslation({
            namespace: TranslatorTranslationNamespace.CLIENT,
            key: TranslatorTranslationClientKey.USE_ANOTHER_ACCOUNT,
        });

        const initial = computed(() => props.identityName.charAt(0).toUpperCase());

        return {
            title,
            continueLabel,
            signedInLabel,
            switchLabel,
            initial,
            continueAccount: () => emit('continue'),
            switchAccount: () => emit('switch'),
        };
    },
});
</script>
<template>
    <div class="flex flex-col gap-2">
        <div class="text-center">
            <h1 class="font-bold">
                {{ title }}
            </h1>
        </div>

        <div class="flex flex-col gap-2 mt-2">
            <button
                v-if="identityName"
                type="button"
                :class="[
                    'flex w-full cursor-pointer items-center gap-3 rounded-lg border border-border p-3 text-left',
                    'transition-colors hover:bg-bg-muted',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600',
                ]"
                :aria-label="continueLabel"
                @click.prevent="continueAccount"
            >
                <span
                    class="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-600/10 font-semibold text-primary-600"
                    aria-hidden="true"
                >
                    {{ initial }}
                </span>
                <span class="flex min-w-0 grow flex-col">
                    <span class="truncate font-semibold">{{ identityName }}</span>
                    <span class="text-sm text-fg-muted">{{ signedInLabel }}</span>
                </span>
                <VCIcon
                    name="fa6-solid:chevron-right"
                    class="shrink-0 text-fg-muted"
                />
            </button>
            <button
                type="button"
                :class="[
                    'flex w-full cursor-pointer items-center gap-3 rounded-lg border border-border p-3 text-left',
                    'transition-colors hover:bg-bg-muted',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600',
                ]"
                @click.prevent="switchAccount"
            >
                <span
                    class="flex size-9 shrink-0 items-center justify-center rounded-full bg-bg-muted text-fg-muted"
                    aria-hidden="true"
                >
                    <VCIcon name="fa6-solid:plus" />
                </span>
                <span class="grow font-semibold">{{ switchLabel }}</span>
            </button>
        </div>
    </div>
</template>
