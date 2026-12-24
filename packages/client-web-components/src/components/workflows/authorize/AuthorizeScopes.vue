<!--
  - Copyright (c) 2025.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import type { Client, Scope } from '@authup/core-kit';
import { deserializeOAuth2Scope } from '@authup/specs';
import type { PropType } from 'vue';
import { computed, defineComponent, ref } from 'vue';
import { ITranslateT } from '@ilingo/vue';
import { VCIcon } from '@vuecs/icon';
import { injectHTTPClient } from '@authup/client-web-kit';
import AuthorizeScope from './AuthorizeScope.vue';

export default defineComponent({
    components: {
        AuthorizeScope,
        ITranslateT,
        VCIcon,
    },
    props: {
        client: {
            type: Object as PropType<Client>,
            required: true,
        },
        scopesAvailable: { type: Array as PropType<Scope[]> },
        scopesRequested: { type: [String, Array] as PropType<string[] | string> },
    },
    setup(props) {
        const httpClient = injectHTTPClient();

        const scopesRequestedNormalized = computed<string[]>(() => {
            if (!props.scopesRequested) {
                return [];
            }

            return Array.isArray(props.scopesRequested) ?
                props.scopesRequested :
                deserializeOAuth2Scope(props.scopesRequested);
        });

        const scopesAvailableNormalized = ref<Scope[]>([]);

        const resolveScopesAvailable = async () => {
            if (props.scopesAvailable) {
                scopesAvailableNormalized.value = props.scopesAvailable;

                return;
            }

            if (!props.client.id) {
                return;
            }

            const { data: clientScopes } = await httpClient.clientScope.getMany({
                filters: { clientId: props.client.id },
                relations: ['scope'],
            });

            scopesAvailableNormalized.value = clientScopes.map((clientScope) => clientScope.scope);
        };

        Promise.resolve()
            .then(() => resolveScopesAvailable());

        // A granted scope without a row (one the client is not bound to and
        // no built-in row names) is still part of what the user approves.
        const scopesUnresolved = computed<string[]>(() => {
            const known = new Set(scopesAvailableNormalized.value.map((scope) => scope.name));

            return Array.from(new Set(scopesRequestedNormalized.value))
                .filter((name) => name.length > 0 && !known.has(name));
        });

        return {
            scopesRequestedNormalized,
            scopesAvailableNormalized,
            scopesUnresolved,
        };
    },
});
</script>
<template>
    <div v-if="scopesAvailableNormalized.length > 0 || scopesUnresolved.length > 0">
        <div>
            <ITranslateT path="authupClient.scopeGrantIntro">
                <template #client>
                    <strong>{{ client.name }}</strong>
                </template>
            </ITranslateT>
        </div>
        <div class="flex-col">
            <template
                v-for="item in scopesAvailableNormalized"
                :key="item.id"
            >
                <AuthorizeScope
                    :entity="item"
                    class="flex flex-row gap-1"
                    :requested="scopesRequestedNormalized"
                />
            </template>
            <template
                v-for="name in scopesUnresolved"
                :key="name"
            >
                <div class="flex flex-row gap-1">
                    <div class="text-center">
                        <VCIcon
                            name="fa6-solid:check"
                            class="text-success-600"
                        />
                    </div>
                    <div>
                        <strong>{{ name }}</strong>
                    </div>
                </div>
            </template>
        </div>
    </div>
</template>
