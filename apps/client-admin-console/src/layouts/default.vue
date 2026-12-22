<!--
  Copyright (c) 2021-2026.
  Author Peter Placzek (tada5hi)
  For the full copyright and license information,
  view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { VCAlertDialogProvider, VCToastProvider } from '@vuecs/overlays';
import { defineComponent, ref } from 'vue';
import PageHeader from '../components/header.vue';
import PageNavigationDrawer from '../components/navigation-drawer.vue';
import PageSidebar from '../components/sidebar.vue';
import PageFooter from '../components/footer.vue';

export default defineComponent({
    components: {
        PageHeader,
        PageNavigationDrawer,
        PageSidebar,
        PageFooter,
        VCAlertDialogProvider,
        VCToastProvider,
    },
    setup() {
        const navigationOpen = ref(false);

        return { navigationOpen };
    },
});
</script>

<template>
    <!--
        VCToastProvider wraps the whole layout so descendants (toaster
        in the footer, any future <VCToast> usage in pages or kit
        components) share the Reka ToastProviderContext. Mounting it
        at the layout root rather than inside the footer means
        alternate layouts (or pages mounted without a footer) don't
        silently break the toast viewport — the provider scope is
        layout-wide, not footer-local.
    -->
    <VCToastProvider>
        <div id="app">
            <PageHeader
                :navigation-open="navigationOpen"
                @open-navigation="navigationOpen = true"
            />
            <!--
                Small screens navigate through this drawer (the header's
                trigger opens it); from 768px the sidebar is in flow.
            -->
            <PageNavigationDrawer v-model:open="navigationOpen" />
            <div class="page-wrapper">
                <PageSidebar />
                <div class="page-content">
                    <!--
                        Keyed by the params: vue-router reuses a component
                        when only its params change, and the record pages
                        load their entity once in setup(), so /roles/<a>
                        to /roles/<b> would keep <a> (and save or delete
                        it). A query-only change (filters, pagination)
                        keeps the instance.
                    -->
                    <RouterView v-slot="{ Component, route }">
                        <component
                            :is="Component"
                            :key="JSON.stringify(route.params)"
                        />
                    </RouterView>
                </div>
            </div>
            <PageFooter />
        </div>

        <!--
            Single host for the imperative useAlertDialog() confirmation API
            (e.g. <AEntityDelete>'s delete prompt). The AlertDialogManager is
            provided app-wide by `app.use(installOverlays)` in src/main.ts,
            so one provider under the authenticated shell drains
            confirmations from every page. Placed beside the toaster, not
            context-scoped like <VCToastProvider>.
        -->
        <VCAlertDialogProvider />
    </VCToastProvider>
</template>
