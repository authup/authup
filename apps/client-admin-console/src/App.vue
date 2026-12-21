<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -
  - Released together with the other @authup packages, at one version.
  -->
<script lang="ts">
import { createColorMode } from '@authup/client-web-kit';
import { AAuthApp, AAuthShell, AWorkflowDisabledNotice } from '@authup/client-web-components';
import { VCIcon } from '@vuecs/icon';
import { computed, defineComponent } from 'vue';
import { useRoute } from 'vue-router';
import { provideRecordLinks } from './composables/record-link.ts';
import { injectAdminConsoleConfig } from './di.ts';
import AuthLayout from './layouts/auth.vue';
import DefaultLayout from './layouts/default.vue';

export default defineComponent({
    components: {
        AAuthApp,
        AAuthShell,
        AWorkflowDisabledNotice,
        AuthLayout,
        DefaultLayout,
        VCIcon,
    },
    setup() {
        const config = injectAdminConsoleConfig();
        const route = useRoute();
        const { isDark } = createColorMode();

        // the record views of the components package link to the record pages
        provideRecordLinks();

        // The auth entry pages (login, callback, logout) render without the
        // app chrome; everything else gets header, sidebar and footer.
        const layout = computed(() => (route.meta.layout === 'auth' ? 'AuthLayout' : 'DefaultLayout'));

        return {
            enabled: config.enabled,
            isDark,
            layout,
        };
    },
});
</script>
<template>
    <!--
        <Suspense> because the detail pages fetch their record in an
        `async setup()`, the shape they had under Nuxt (which wraps every
        page in one). The nested <RouterView>s inside the layouts suspend
        this same boundary.

        ADMIN_CONSOLE_ENABLED=false: the serving side injects the flag and
        the shell renders the disabled notice instead of the app (no 404, a
        bookmark still lands somewhere readable).
    -->
    <Suspense v-if="enabled">
        <component :is="layout" />
        <template #fallback>
            <div class="flex items-center justify-center min-h-screen">
                <VCIcon
                    name="fa6-solid:spinner"
                    class="animate-spin text-2xl"
                />
            </div>
        </template>
    </Suspense>
    <AAuthApp
        v-else
        v-model:dark="isDark"
    >
        <AAuthShell>
            <AWorkflowDisabledNotice />
        </AAuthShell>
    </AAuthApp>
</template>
