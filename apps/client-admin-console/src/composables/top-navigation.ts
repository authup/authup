/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { useTranslationsForNamespace } from '@authup/client-web-kit';
import { computed } from 'vue';
import { LayoutTopNavigation } from '../config/layout/index.ts';

/**
 * The top navigation the header renders on wide screens and the navigation
 * drawer on small ones: a single un-gated entry, passed as a static array
 * straight to `<VCNavItems :data>` (no permission filter, no resolver). The
 * label is re-derived from the catalog so it follows the active locale.
 *
 * Resolves through inject(), so call it synchronously during setup().
 */
export function useTopNavigationItems() {
    const translations = useTranslationsForNamespace(
        TranslatorTranslationNamespace.APP,
        [{ key: TranslatorTranslationAppKey.GENERAL }],
    );

    return computed(() => LayoutTopNavigation.map((item) => ({
        ...item,
        name: translations.general,
    })));
}
