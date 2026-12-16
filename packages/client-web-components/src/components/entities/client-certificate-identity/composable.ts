/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { useTranslations } from '@authup/client-web-kit';
import { ClientCertificateIdentityType } from '@authup/core-kit';
import { TranslatorTranslationClientKey, TranslatorTranslationNamespace } from '@authup/i18n';
import type { ComputedRef } from 'vue';
import { computed } from 'vue';

export function useClientCertificateIdentityTypeLabels(): ComputedRef<Record<`${ClientCertificateIdentityType}`, string>> {
    const translations = useTranslations([
        {
            namespace: TranslatorTranslationNamespace.CLIENT,
            key: TranslatorTranslationClientKey.CERTIFICATE_IDENTITY_TYPE_SUBJECT,
        },
        {
            namespace: TranslatorTranslationNamespace.CLIENT,
            key: TranslatorTranslationClientKey.CERTIFICATE_IDENTITY_TYPE_DNS,
        },
        {
            namespace: TranslatorTranslationNamespace.CLIENT,
            key: TranslatorTranslationClientKey.CERTIFICATE_IDENTITY_TYPE_URI,
        },
    ]);

    return computed(() => ({
        [ClientCertificateIdentityType.SUBJECT]: translations.certificateIdentityTypeSubject,
        [ClientCertificateIdentityType.DNS]: translations.certificateIdentityTypeDns,
        [ClientCertificateIdentityType.URI]: translations.certificateIdentityTypeUri,
    }));
}
