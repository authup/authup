/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import vuecs from '@vuecs/core';
import installForms from '@vuecs/forms';
import installIcon from '@vuecs/icon';
import installNavigation from '@vuecs/navigation';
import installOverlays from '@vuecs/overlays';
import installTable from '@vuecs/table';
import installTree from '@vuecs/tree';
import type { App } from 'vue';

/** The vuecs plugins the readme asks a host to install, and no others. */
export function installVuecsPlugins(app: App) {
    app.use(vuecs, {});
    app.use(installForms);
    app.use(installOverlays);
    app.use(installTable);
    app.use(installIcon);
    app.use(installNavigation);
    app.use(installTree);
}
