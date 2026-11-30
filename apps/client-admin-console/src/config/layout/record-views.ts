/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { EntityType, PermissionName } from '@authup/core-kit';
import { LayoutSection } from './sections.ts';
import {
    buildActivitySummary,
    buildJunctionSummary,
    summarizeUserAuthenticators,
    summarizeUserIdentityProviderAccounts,
    summarizeUserSessions,
} from './summaries.ts';
import type { RecordView } from './types.ts';

/**
 * The views each section's record page holds, grouped by tab. The first
 * visible view of a tab is the one `?view=` falls back to.
 */
export const RecordViewSections: Partial<Record<LayoutSection, RecordView[]>> = {
    [LayoutSection.USERS]: [
        {
            key: 'roles',
            tab: 'access',
            label: {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.ROLE,
                count: 2,
            },
            component: () => import('../../components/record/AssignedView.vue').then((m) => m.default),
            permissions: [PermissionName.USER_ROLE_READ],
            props: { junction: EntityType.USER_ROLE },
            summary: buildJunctionSummary(EntityType.USER_ROLE),
        },
        {
            key: 'permissions',
            tab: 'access',
            label: {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.PERMISSION,
                count: 2,
            },
            component: () => import('../../components/record/AssignedView.vue').then((m) => m.default),
            permissions: [PermissionName.USER_PERMISSION_READ],
            props: { junction: EntityType.USER_PERMISSION },
            summary: buildJunctionSummary(EntityType.USER_PERMISSION),
        },
        {
            key: 'sessions',
            tab: 'security',
            label: {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.SESSION,
                count: 2,
            },
            permissions: [PermissionName.SESSION_READ],
            component: () => import('../../pages/users/[id]/sessions.vue').then((m) => m.default),
            summary: summarizeUserSessions,
        },
        {
            key: 'authenticators',
            tab: 'security',
            label: {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.AUTHENTICATOR,
            },
            permissions: [PermissionName.USER_AUTHENTICATOR_READ],
            component: () => import('../../pages/users/[id]/authenticators.vue').then((m) => m.default),
            summary: summarizeUserAuthenticators,
        },
        {
            key: 'identity-provider-accounts',
            tab: 'security',
            label: {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.IDENTITY_PROVIDER_ACCOUNT,
                count: 2,
            },
            permissions: [PermissionName.IDENTITY_PROVIDER_ACCOUNT_READ],
            component: () => import('../../pages/users/[id]/identity-provider-accounts.vue').then((m) => m.default),
            summary: summarizeUserIdentityProviderAccounts,
        },
        {
            key: 'changes',
            tab: 'activity',
            label: {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.ACTIVITY_CHANGES_USER,
            },
            permissions: [PermissionName.EVENT_READ],
            component: () => import('../../components/record/ActivityView.vue').then((m) => m.default),
            props: { entityType: EntityType.USER, direction: 'changes' },
            summaryLabel: {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.ACTIVITY_RECENT,
            },
            summary: buildActivitySummary(EntityType.USER),
        },
        {
            key: 'actions',
            tab: 'activity',
            label: {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.ACTIVITY_ACTIONS_USER,
            },
            permissions: [PermissionName.EVENT_READ],
            component: () => import('../../components/record/ActivityView.vue').then((m) => m.default),
            props: { entityType: EntityType.USER, direction: 'actions' },
        },
    ],
};
