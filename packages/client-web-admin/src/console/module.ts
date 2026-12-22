/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    COLOR_MODE_COOKIE,
    COLOR_MODE_UNSET,
    LOCALE_COOKIE,
    LOCALE_UNSET,
    createCookieRef,
    injectStore,
    install,
    runInAppScope,
    useTranslation,
} from '@authup/client-web-kit';
import {
    buildAssignmentDefaults,
    buildFilterDefaults,
    buildVuecsInstallOptions,
    provideEntityCollectionViewStore,
} from '@authup/client-web-components';
import {
    DEFAULT_LOCALE,
    LOCALE_CODES,
    TranslatorTranslationCommonKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { createPinia } from 'pinia';
import { createApp } from 'vue';

import { de } from 'date-fns/locale/de';
import { es } from 'date-fns/locale/es';
import { fr } from 'date-fns/locale/fr';

import vuecs from '@vuecs/core';
import { createRouteFilterStore } from '@vuecs/filters/router';
import { installLocale } from '@vuecs/locale';
import { syncLocale } from '@ilingo/vuecs';
import installButton from '@vuecs/button';
import installCountdown from '@vuecs/countdown';
import installElements from '@vuecs/elements';
import installForms from '@vuecs/forms';
import installIcon from '@vuecs/icon';
import installList from '@vuecs/list';
import installNavigation from '@vuecs/navigation';
import installOverlays from '@vuecs/overlays';
import installPagination from '@vuecs/pagination';
import installTable from '@vuecs/table';
import installTimeago from '@vuecs/timeago';
import installTree from '@vuecs/tree';

import { defineAdmin } from '../admin/module.ts';
import { adminSections } from '../sections/constants.ts';
import VApp from './App.vue';
import { installChunkLoadRecovery } from './chunk-recovery.ts';
import { resolveAdminConsoleConfig } from './config.ts';
import { provideAdminConsoleBrand, provideAdminConsoleConfig } from './di.ts';
import { createRoutingGuard } from './guard.ts';
import { buildAdminConsoleRoutes, createAdminConsoleRouter } from './router.ts';
import type { AdminConsole, AdminConsoleOptions } from './types.ts';

/**
 * Boots a console: the app with every plugin its pages need, the router over
 * the shell and the sections, and the guard. The install order is load-bearing.
 */
export function createConsole(options: AdminConsoleOptions) : AdminConsole {
    // the values a serving service injects win over the panel's own
    const config = resolveAdminConsoleConfig({ ...options.config, ...window.__AUTHUP__ });

    const admin = defineAdmin({ sections: options.sections ?? adminSections });

    const app = createApp(VApp);
    const pinia = createPinia();

    app.use(pinia);

    const router = createAdminConsoleRouter(config.basePath, buildAdminConsoleRoutes(admin, options.routes));

    app.use(router);

    // Every entity view keeps its filters, sort and folder in the route query, so
    // a filtered list survives a reload and can be shared as a link. The store
    // drops a write while a navigation to another page is pending, so a search
    // debounce firing after a click never cancels that navigation.
    provideEntityCollectionViewStore(createRouteFilterStore(router), app);

    provideAdminConsoleConfig(config, app);
    provideAdminConsoleBrand(options.brand ?? {}, app);
    app.use(admin);

    // Locale persistence via @vuecs/locale: the `vc-locale` cookie (shared with
    // the auth pages and the account console on the IdP origin) backs the
    // locale source.
    const localeSource = createCookieRef(LOCALE_COOKIE, undefined, LOCALE_UNSET);
    const localeHandles = installLocale(app, {
        source: localeSource,
        supported: LOCALE_CODES,
        fallback: DEFAULT_LOCALE,
    });

    // The same ref every `createColorMode()` in the layouts gets (one per cookie
    // name and document), so the account value seeded below reaches the toggle
    // and a toggle reaches the account.
    const colorModeSource = createCookieRef(COLOR_MODE_COOKIE, undefined, COLOR_MODE_UNSET);

    // Install the kit FIRST so `installTranslator()` provides the ilingo locale
    // before `buildVuecsInstallOptions()` (below) reads it via `useTranslation`.
    install(app, {
        baseURL: config.apiUrl,
        pinia,
        cookieSession: config.cookieSession,
        translatorLocale: localeHandles.resolved.value,
        // Scope the session cookies to the sub-path authup is served under
        // (shared with the hosted auth pages and the account console: one
        // session per deployment). See resolveCookiePath
        // in the kit (@authup/client-web-kit, core/console).
        cookiePath: config.cookiePath,
        preferences: {
            locale: localeSource,
            colorMode: colorModeSource,
        },
    });

    // One-way: ilingo (authup catalogs) follows vuecs's resolved locale.
    syncLocale(app);

    // After install(): the store factory the guard resolves is provided there.
    router.beforeEach(createRoutingGuard({
        store: injectStore(pinia, app),
        config,
    }));

    // `buildVuecsInstallOptions()` calls `useTranslation`, which needs the app's
    // injection context and an effect scope the app stops on unmount.
    const vuecsOptions = runInAppScope(app, () => buildVuecsInstallOptions({ themes: options.themes }));

    app.use(vuecs, {
        ...vuecsOptions,
        defaults: {
            ...vuecsOptions.defaults,
            ...runInAppScope(app, () => buildFilterDefaults()),
            ...runInAppScope(app, () => buildAssignmentDefaults()),
            // The breadcrumb `<nav>` landmark's accessible name. `@vuecs/navigation`
            // pins it to the English literal "Breadcrumb" and no page passes
            // `:label`, so without this a screen reader announces it in English
            // on every localized page.
            breadcrumb: {
                label: runInAppScope(app, () => useTranslation({
                    namespace: TranslatorTranslationNamespace.COMMON,
                    key: TranslatorTranslationCommonKey.BREADCRUMB,
                })),
            },
        },
    });

    // Install vuecs BEFORE the per-package plugins so the theme manager carries
    // authup's themes before they run.
    app.use(installButton);
    app.use(installElements);
    app.use(installForms);
    app.use(installList);
    // Provides the app-level ToastManager + AlertDialogManager that
    // `useToast()` / `useAlertDialog()` inject.
    app.use(installOverlays);
    app.use(installPagination);
    app.use(installTable);
    app.use(installIcon);
    // Registry-only install (@vuecs/navigation 4.x): each `<VCNavItems>` owns
    // its items via `:data`.
    app.use(installNavigation);
    // `VCTree` is generic, so it cannot be registered in an Options-API
    // `components: {}` block (the `VCTable` rule): the folder pane resolves it
    // globally from here.
    app.use(installTree);
    app.use(installCountdown);
    // Every authored UI locale (en is the built-in default): relative times
    // follow the language switcher like the rest of the copy.
    app.use(installTimeago, {
        locales: {
            de,
            es,
            fr,
        },
    });

    const clearChunkLoadRecovery = installChunkLoadRecovery(router);

    return {
        app,
        router,
        admin,
        async mount(target) {
            try {
                await router.isReady();
            } catch (error) {
                // The initial navigation rejected (most likely the very chunk error
                // installChunkLoadRecovery answers, on a stale tab). Surface it rather
                // than leaving a blank page.
                // eslint-disable-next-line no-console
                console.error(error);
                app.mount(target);

                return;
            }

            app.mount(target);
            clearChunkLoadRecovery();
        },
    };
}
