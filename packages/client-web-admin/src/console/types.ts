/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Theme } from '@vuecs/core';
import type { App, Component } from 'vue';
import type { RouteRecordRaw, Router } from 'vue-router';
import type { IAdmin } from '../admin/types.ts';
import type { AdminSection } from '../sections/types.ts';

export type AdminConsoleConfigInput = {
    /**
     * Public URL of the authup server (server-core). Optional: when absent,
     * it is derived from the page's own location by stripping the base path,
     * correct whenever the app is served by server-core itself or proxied
     * under the same prefix.
     */
    apiUrl?: string,

    /**
     * Where the account console is served, e.g.
     * `https://example.com/console/account`. Optional: absent (a standalone
     * host, or a dist served by an older server) it is derived from the API
     * URL under the default segment.
     */
    accountConsoleUrl?: string,

    /**
     * Path the app is served under (the vue-router history base).
     * default: /console/admin
     */
    basePath?: string,

    /**
     * The OAuth2 client the console authenticates against: the per-realm
     * built-in `admin-console` client. A fork registering its own
     * client injects its name here. In cookie mode the server picks the
     * client itself (`GET /console/admin/login`), so this only drives the
     * standalone, JS-token path.
     */
    clientId?: string,

    /**
     * The server asserting that it implements cookie mode: NOT an operator
     * choice, and not sufficient on its own. Whether the credential can be
     * PRESENTED is a client-side question (is the API this document's own
     * origin?) and is derived by the kit's `resolveConsoleRuntimeConfig`; whether the server implements
     * `/console/admin/login|callback` and `/sessions/@me` at all is a server-side
     * question a console dist newer than its server cannot answer. The
     * serving side sets this, so a server that serves the bundle vouches for
     * the routes.
     */
    cookieSession?: boolean,

    /**
     * Feature switches injected by the serving side. A standalone host omits
     * them (the surface is enabled by virtue of being deployed).
     */
    features?: {
        adminConsole?: boolean,
    },
};

export type AdminConsoleBrand = {
    /** Shown next to the logo and in the footer, `Authup` by default. */
    name?: string,
    /** Rendered with a `width` and a `height` prop, in the header and on the login page. */
    logo?: Component,
};

export type AdminConsoleOptions = {
    /** The vuecs themes, a later one winning over an earlier one. */
    themes: Theme[],
    /** The mounted sections, Authup's own by default. */
    sections?: readonly AdminSection[],
    /** Own pages. They win over the console's own route of the same path, e.g. `/` over its dashboard. */
    routes?: RouteRecordRaw[],
    /** Runtime config of a console no service injects one into. An injected value wins. */
    config?: AdminConsoleConfigInput,
    brand?: AdminConsoleBrand,
};

export type AdminConsole = {
    app: App,
    router: Router,
    admin: IAdmin,
    /** Mounts once the first page is resolved. */
    mount(target: string | Element): Promise<void>,
};
