/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { useTranslation } from '@authup/client-web-kit';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import type {} from '@vuecs/assignments';
import type { ComponentDefaults } from '@vuecs/core';

/**
 * Translator-wired copy for the `@vuecs/assignments` components, spread into
 * the `defaults` of `app.use(vuecs, ...)`. The assign dialog reads its labels
 * from these defaults only. It calls translating composables, so it runs
 * inside the app's scope (`runInAppScope`).
 */
export function buildAssignmentDefaults() : Pick<ComponentDefaults, 'assignments' | 'assignDialog'> {
    const action = (key: TranslatorTranslationActionKey) => useTranslation({
        namespace: TranslatorTranslationNamespace.ACTION,
        key,
    });

    const name = useTranslation({
        namespace: TranslatorTranslationNamespace.FIELD,
        key: TranslatorTranslationFieldKey.NAME,
    });
    const assign = action(TranslatorTranslationActionKey.ASSIGN);
    const noResults = useTranslation({
        namespace: TranslatorTranslationNamespace.COMMON,
        key: TranslatorTranslationCommonKey.NO_RESULTS,
    });

    return {
        assignments: {
            rowLabel: name,
            assignLabel: assign,
            unassignLabel: action(TranslatorTranslationActionKey.REMOVE),
            emptyTitle: noResults,
        },
        assignDialog: {
            title: assign,
            candidateLabel: name,
            submitLabel: assign,
            closeLabel: action(TranslatorTranslationActionKey.CLOSE),
            emptyTitle: noResults,
        },
    };
}
