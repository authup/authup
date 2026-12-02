<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import type { Session } from '@authup/core-kit';
import { EntityType, SessionAuthMethod } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { useTranslations } from '@authup/client-web-kit';
import { VCDescriptionList } from '@vuecs/elements';
import type { DescriptionListItem } from '@vuecs/elements';
import { VCFormSection } from '@vuecs/forms';
import { VCLink } from '@vuecs/link';
import { VCTimeago } from '@vuecs/timeago';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { injectRecordLinkResolver } from '../../../composables/record-link/index.ts';
import { describeUserAgent } from '../../../core/user-agent.ts';

/** A session's facts: who it belongs to, how it signed in and how long it lasts. */
export default defineComponent({
    components: {
        VCDescriptionList,
        VCFormSection,
        VCLink,
        VCTimeago,
    },
    props: {
        entity: {
            type: Object as PropType<Session>,
            required: true,
        },
    },
    setup(props) {
        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.SUBJECT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.KIND },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.AUTH_METHOD },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.MFA_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.IP_ADDRESS },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.REFRESHED_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.SEEN_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.EXPIRES_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.ID },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.APPLICATION },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_SECTION_SUBJECT_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_SECTION_SIGN_IN },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_SECTION_SIGN_IN_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_SECTION_LIFETIME },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_SECTION_LIFETIME_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_DEVICE },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_AUTH_METHOD_PASSWORD },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_AUTH_METHOD_LDAP },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_AUTH_METHOD_EXTERNAL },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_AUTH_METHOD_CLIENT },
        ]);

        const authMethod = computed(() => {
            switch (props.entity.authMethod) {
                case SessionAuthMethod.PASSWORD: return translations.sessionAuthMethodPassword;
                case SessionAuthMethod.LDAP: return translations.sessionAuthMethodLdap;
                case SessionAuthMethod.EXTERNAL: return translations.sessionAuthMethodExternal;
                case SessionAuthMethod.CLIENT: return translations.sessionAuthMethodClient;
                default: return props.entity.authMethod;
            }
        });

        const recordLink = injectRecordLinkResolver();

        // A client session's subject is the client itself; a user's links
        // to the user, and the application it started for is its own row.
        // A record the viewer may not open is named, not linked.
        const subject = computed(() => {
            const { entity } = props;

            if (entity.subKind === 'client') {
                return { name: entity.client?.name ?? entity.sub, to: recordLink(EntityType.CLIENT, entity.sub) };
            }

            return { name: entity.user?.name ?? entity.sub, to: recordLink(EntityType.USER, entity.userId) };
        });

        const application = computed(() => (props.entity.subKind !== 'client' && props.entity.clientId ?
            { name: props.entity.client?.name ?? props.entity.clientId, to: recordLink(EntityType.CLIENT, props.entity.clientId) } :
            undefined));

        // One list per section; the value slots render links, times and the device.
        const subjectItems = computed<DescriptionListItem[]>(() => [
            { key: 'subject', label: translations.subject },
            {
                key: 'kind',
                label: translations.kind,
                value: props.entity.subKind,
            },
            {
                key: 'application',
                label: translations.application,
                hidden: !application.value,
            },
        ]);

        const signInItems = computed<DescriptionListItem[]>(() => [
            {
                key: 'authMethod',
                label: translations.authMethod,
                value: authMethod.value,
            },
            {
                key: 'mfaAt',
                label: translations.mfaAt,
                value: props.entity.mfaAt,
            },
            {
                key: 'ipAddress',
                label: translations.ipAddress,
                value: props.entity.ipAddress,
            },
            { key: 'device', label: translations.sessionDevice },
        ]);

        const lifetimeItems = computed<DescriptionListItem[]>(() => [
            {
                key: 'createdAt',
                label: translations.createdAt,
                value: props.entity.createdAt,
            },
            {
                key: 'refreshedAt',
                label: translations.refreshedAt,
                value: props.entity.refreshedAt,
            },
            {
                key: 'seenAt',
                label: translations.seenAt,
                value: props.entity.seenAt,
            },
            {
                key: 'expiresAt',
                label: translations.expiresAt,
                value: props.entity.expiresAt,
            },
            {
                key: 'id',
                label: translations.id,
                value: props.entity.id,
            },
        ]);

        return {
            application,
            device: computed(() => describeUserAgent(props.entity.userAgent)),
            lifetimeItems,
            signInItems,
            subject,
            subjectItems,
            translations,
        };
    },
});
</script>
<template>
    <div>
        <VCFormSection
            title-tag="h2"
            :title="translations.subject"
            :description="translations.sessionSectionSubjectHint"
        >
            <VCDescriptionList
                class="vc-form-section-full"
                :items="subjectItems"
                data-session-subject
            >
                <template #value-subject>
                    <VCLink
                        v-if="subject.to"
                        :to="subject.to"
                    >
                        {{ subject.name }}
                    </VCLink>
                    <span v-else>{{ subject.name }}</span>
                </template>
                <template #value-application>
                    <template v-if="application">
                        <VCLink
                            v-if="application.to"
                            :to="application.to"
                        >
                            {{ application.name }}
                        </VCLink>
                        <span v-else>{{ application.name }}</span>
                    </template>
                </template>
            </VCDescriptionList>
        </VCFormSection>
        <VCFormSection
            title-tag="h2"
            :title="translations.sessionSectionSignIn"
            :description="translations.sessionSectionSignInHint"
        >
            <VCDescriptionList
                class="vc-form-section-full"
                :items="signInItems"
                data-session-sign-in
            >
                <template #value-mfaAt="{ value }">
                    <VCTimeago
                        v-if="value"
                        :datetime="value"
                    />
                </template>
                <template #value-ipAddress="{ value }">
                    <span
                        v-if="value"
                        class="font-mono"
                    >{{ value }}</span>
                </template>
                <template #value-device>
                    <span
                        :title="entity.userAgent"
                        data-session-device
                    >{{ device ?? entity.userAgent }}</span>
                </template>
            </VCDescriptionList>
        </VCFormSection>
        <VCFormSection
            title-tag="h2"
            :title="translations.sessionSectionLifetime"
            :description="translations.sessionSectionLifetimeHint"
        >
            <VCDescriptionList
                class="vc-form-section-full"
                :items="lifetimeItems"
            >
                <template
                    v-for="key in ['createdAt', 'refreshedAt', 'seenAt', 'expiresAt']"
                    :key="key"
                    #[`value-${key}`]="{ value }"
                >
                    <VCTimeago
                        v-if="value"
                        :datetime="value"
                    />
                </template>
                <template #value-id="{ value }">
                    <span class="font-mono">{{ value }}</span>
                </template>
            </VCDescriptionList>
        </VCFormSection>
    </div>
</template>
