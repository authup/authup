/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createAdminConsole } from '@authup/client-web-admin';
import clientWebComponentsTheme from '@authup/client-web-components-theme';
import clientWebTheme from '@authup/client-web-theme';

import './tailwind.css';

// Registers the build-time icon subset (see `NuxtIconBundle` in
// ../vite.config.ts) on `@iconify/vue`, which is what `<VCIcon>` reads.
import 'virtual:nuxt-icon-bundle/register';

const adminConsole = await createAdminConsole({
    // Kit theme first, app theme overrides win on conflicts.
    themes: [clientWebComponentsTheme(), clientWebTheme()],
    config: { apiUrl: import.meta.env.VITE_API_URL },
});

await adminConsole.mount('#root');
