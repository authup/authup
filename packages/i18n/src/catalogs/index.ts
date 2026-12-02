/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EventName, PermissionName, ScopeName } from '@authup/core-kit';
import type { ErrorCode } from '@authup/errors';
import {
    type NamespaceChild,
    defineCatalog,
    defineLocale,
    defineNamespace,
    defineTranslations,
} from 'ilingo';
import type {
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
    TranslatorTranslationClientKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationMailKey,
    TranslatorTranslationVuecsKey,
} from '../constants.ts';
import {
    TranslatorTranslationNamespace,
} from '../constants.ts';
import type { NamespaceTranslations, SystemPolicyNameValue, ValidationIssueCodeValue } from '../types.ts';
import {
    TranslatorTranslationActionEnglish,
    TranslatorTranslationAppEnglish,
    TranslatorTranslationClientEnglish,
    TranslatorTranslationCommonEnglish,
    TranslatorTranslationEntityEnglish,
    TranslatorTranslationErrorEnglish,
    TranslatorTranslationEventEnglish,
    TranslatorTranslationFieldEnglish,
    TranslatorTranslationMailEnglish,
    TranslatorTranslationPermissionEnglish,
    TranslatorTranslationPolicyEnglish,
    TranslatorTranslationScopeEnglish,
    TranslatorTranslationValidationEnglish,
    TranslatorTranslationVuecsEnglish,
} from './en/index.ts';
import {
    TranslatorTranslationActionGerman,
    TranslatorTranslationAppGerman,
    TranslatorTranslationClientGerman,
    TranslatorTranslationCommonGerman,
    TranslatorTranslationEntityGerman,
    TranslatorTranslationErrorGerman,
    TranslatorTranslationEventGerman,
    TranslatorTranslationFieldGerman,
    TranslatorTranslationMailGerman,
    TranslatorTranslationPermissionGerman,
    TranslatorTranslationPolicyGerman,
    TranslatorTranslationScopeGerman,
    TranslatorTranslationValidationGerman,
    TranslatorTranslationVuecsGerman,
} from './de/index.ts';
import {
    TranslatorTranslationActionFrench,
    TranslatorTranslationAppFrench,
    TranslatorTranslationClientFrench,
    TranslatorTranslationCommonFrench,
    TranslatorTranslationEntityFrench,
    TranslatorTranslationErrorFrench,
    TranslatorTranslationEventFrench,
    TranslatorTranslationFieldFrench,
    TranslatorTranslationMailFrench,
    TranslatorTranslationPermissionFrench,
    TranslatorTranslationPolicyFrench,
    TranslatorTranslationScopeFrench,
    TranslatorTranslationValidationFrench,
    TranslatorTranslationVuecsFrench,
} from './fr/index.ts';
import {
    TranslatorTranslationActionSpanish,
    TranslatorTranslationAppSpanish,
    TranslatorTranslationClientSpanish,
    TranslatorTranslationCommonSpanish,
    TranslatorTranslationEntitySpanish,
    TranslatorTranslationErrorSpanish,
    TranslatorTranslationEventSpanish,
    TranslatorTranslationFieldSpanish,
    TranslatorTranslationMailSpanish,
    TranslatorTranslationPermissionSpanish,
    TranslatorTranslationPolicySpanish,
    TranslatorTranslationScopeSpanish,
    TranslatorTranslationValidationSpanish,
    TranslatorTranslationVuecsSpanish,
} from './es/index.ts';

export * from './en/index.ts';
export * from './de/index.ts';
export * from './fr/index.ts';
export * from './es/index.ts';

/**
 * The complete set of namespaces a single authored locale must provide.
 * Every field is required and typed to its key union, so adding a locale
 * (or a namespace) without authoring all of them is a compile error.
 * This is the compile-time complement to the runtime locale-parity test.
 */
type LocaleNamespaces = {
    entity: NamespaceTranslations<`${TranslatorTranslationEntityKey}`>,
    field: NamespaceTranslations<`${TranslatorTranslationFieldKey}`>,
    action: NamespaceTranslations<`${TranslatorTranslationActionKey}`>,
    common: NamespaceTranslations<`${TranslatorTranslationCommonKey}`>,
    client: NamespaceTranslations<`${TranslatorTranslationClientKey}`>,
    app: NamespaceTranslations<`${TranslatorTranslationAppKey}`>,
    vuecs: NamespaceTranslations<`${TranslatorTranslationVuecsKey}`>,
    error: NamespaceTranslations<`${ErrorCode}`>,
    mail: NamespaceTranslations<`${TranslatorTranslationMailKey}`>,
    permission: NamespaceTranslations<`${PermissionName}`>,
    policy: NamespaceTranslations<SystemPolicyNameValue>,
    scope: NamespaceTranslations<`${ScopeName}`>,
    event: NamespaceTranslations<`${EventName}`>,
    validation: NamespaceTranslations<ValidationIssueCodeValue>,
};

/**
 * Assemble one locale into the ilingo descriptor tree. Centralising the
 * namespace wiring here means the namespace → translations mapping lives
 * in exactly one place; per-locale call sites only supply the data.
 */
function defineAuthupLocale(code: string, namespaces: LocaleNamespaces) {
    const children: NamespaceChild[] = [
        defineNamespace(TranslatorTranslationNamespace.ENTITY, [defineTranslations(namespaces.entity)]),
        defineNamespace(TranslatorTranslationNamespace.FIELD, [defineTranslations(namespaces.field)]),
        defineNamespace(TranslatorTranslationNamespace.ACTION, [defineTranslations(namespaces.action)]),
        defineNamespace(TranslatorTranslationNamespace.COMMON, [defineTranslations(namespaces.common)]),
        defineNamespace(TranslatorTranslationNamespace.CLIENT, [defineTranslations(namespaces.client)]),
        defineNamespace(TranslatorTranslationNamespace.APP, [defineTranslations(namespaces.app)]),
        defineNamespace(TranslatorTranslationNamespace.VUECS, [defineTranslations(namespaces.vuecs)]),
        defineNamespace(TranslatorTranslationNamespace.ERROR, [defineTranslations(namespaces.error)]),
        defineNamespace(TranslatorTranslationNamespace.MAIL, [defineTranslations(namespaces.mail)]),
        defineNamespace(TranslatorTranslationNamespace.PERMISSION, [defineTranslations(namespaces.permission)]),
        defineNamespace(TranslatorTranslationNamespace.POLICY, [defineTranslations(namespaces.policy)]),
        defineNamespace(TranslatorTranslationNamespace.SCOPE, [defineTranslations(namespaces.scope)]),
        defineNamespace(TranslatorTranslationNamespace.EVENT, [defineTranslations(namespaces.event)]),
        defineNamespace(TranslatorTranslationNamespace.VALIDUP, [defineTranslations(namespaces.validation)]),
    ];

    return defineLocale(code, children);
}

/**
 * Authored catalogs as an ilingo `CatalogNode`, the canonical ingestion
 * format consumed directly by `MemoryStore({ data })`. Built via ilingo's
 * own `define*` helpers so the descriptor shape (and namespace names) are
 * validated by ilingo's types rather than reconstructed by each consumer.
 *
 * All locales declared in `LOCALES` (`en`, `de`, `fr`, `es`) are authored
 * here. The locale-parity test walks this node tree to enforce that every
 * authored locale provides exactly the canonical key set per namespace.
 *
 * Eager today; a later phase converts the per-locale values to a
 * `LoaderStore` with dynamic `import()` loaders so non-default locales
 * code-split out of the default bundle.
 */
export const CATALOGS = defineCatalog([
    defineAuthupLocale('en', {
        entity: TranslatorTranslationEntityEnglish,
        field: TranslatorTranslationFieldEnglish,
        action: TranslatorTranslationActionEnglish,
        common: TranslatorTranslationCommonEnglish,
        client: TranslatorTranslationClientEnglish,
        app: TranslatorTranslationAppEnglish,
        vuecs: TranslatorTranslationVuecsEnglish,
        error: TranslatorTranslationErrorEnglish,
        mail: TranslatorTranslationMailEnglish,
        permission: TranslatorTranslationPermissionEnglish,
        policy: TranslatorTranslationPolicyEnglish,
        scope: TranslatorTranslationScopeEnglish,
        event: TranslatorTranslationEventEnglish,
        validation: TranslatorTranslationValidationEnglish,
    }),
    defineAuthupLocale('de', {
        entity: TranslatorTranslationEntityGerman,
        field: TranslatorTranslationFieldGerman,
        action: TranslatorTranslationActionGerman,
        common: TranslatorTranslationCommonGerman,
        client: TranslatorTranslationClientGerman,
        app: TranslatorTranslationAppGerman,
        vuecs: TranslatorTranslationVuecsGerman,
        error: TranslatorTranslationErrorGerman,
        mail: TranslatorTranslationMailGerman,
        permission: TranslatorTranslationPermissionGerman,
        policy: TranslatorTranslationPolicyGerman,
        scope: TranslatorTranslationScopeGerman,
        event: TranslatorTranslationEventGerman,
        validation: TranslatorTranslationValidationGerman,
    }),
    defineAuthupLocale('fr', {
        entity: TranslatorTranslationEntityFrench,
        field: TranslatorTranslationFieldFrench,
        action: TranslatorTranslationActionFrench,
        common: TranslatorTranslationCommonFrench,
        client: TranslatorTranslationClientFrench,
        app: TranslatorTranslationAppFrench,
        vuecs: TranslatorTranslationVuecsFrench,
        error: TranslatorTranslationErrorFrench,
        mail: TranslatorTranslationMailFrench,
        permission: TranslatorTranslationPermissionFrench,
        policy: TranslatorTranslationPolicyFrench,
        scope: TranslatorTranslationScopeFrench,
        event: TranslatorTranslationEventFrench,
        validation: TranslatorTranslationValidationFrench,
    }),
    defineAuthupLocale('es', {
        entity: TranslatorTranslationEntitySpanish,
        field: TranslatorTranslationFieldSpanish,
        action: TranslatorTranslationActionSpanish,
        common: TranslatorTranslationCommonSpanish,
        client: TranslatorTranslationClientSpanish,
        app: TranslatorTranslationAppSpanish,
        vuecs: TranslatorTranslationVuecsSpanish,
        error: TranslatorTranslationErrorSpanish,
        mail: TranslatorTranslationMailSpanish,
        permission: TranslatorTranslationPermissionSpanish,
        policy: TranslatorTranslationPolicySpanish,
        scope: TranslatorTranslationScopeSpanish,
        event: TranslatorTranslationEventSpanish,
        validation: TranslatorTranslationValidationSpanish,
    }),
]);
