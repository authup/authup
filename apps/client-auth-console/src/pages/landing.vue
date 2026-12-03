<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { ALanding } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import type { LandingPayload } from '../contract.ts';
import { injectPayload } from '../di.ts';

export default defineComponent({
    components: { ALanding },
    setup() {
        const payload = injectPayload<LandingPayload>();

        return { status: payload.data };
    },
});
</script>
<template>
    <ALanding :status="status" />
</template>
