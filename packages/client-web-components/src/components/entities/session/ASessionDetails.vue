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
import { VCLink } from '@vuecs/link';
import { VCTimeago } from '@vuecs/timeago';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { injectRecordLinkResolver } from '../../../composables/record-link/index.ts';
import { describeUserAgent } from '../../../core/user-agent.ts';
import { AFormSection } from '../../utility/form-section/index.ts';

// A section's facts: label over value, columns lined up across sections.
// Upstream: tada5hi/vuecs#1826 (local class list until @vuecs/elements ships VCDescriptionList)
const FACTS_CLASS = [
    'a-form-section-full grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-x-6 gap-y-3 text-sm',
    '[&_dt]:text-xs [&_dt]:text-fg-muted [&_dd]:m-0 [&_dd]:[overflow-wrap:anywhere]',
];

/** A session's facts: who it belongs to, how it signed in and how long it lasts. */
export default defineComponent({
    components: {
        AFormSection,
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

        return {
            application,
            authMethod,
            device: computed(() => describeUserAgent(props.entity.userAgent)),
            factsClass: FACTS_CLASS,
            subject,
            translations,
        };
    },
});
</script>
<template>
    <div>
        <AFormSection
            :title="translations.subject"
            :description="translations.sessionSectionSubjectHint"
        >
            <dl
                :class="factsClass"
                data-session-subject
            >
                <div>
                    <dt>{{ translations.subject }}</dt>
                    <dd>
                        <VCLink
                            v-if="subject.to"
                            :to="subject.to"
                        >
                            {{ subject.name }}
                        </VCLink>
                        <span v-else>{{ subject.name }}</span>
                    </dd>
                </div>
                <div>
                    <dt>{{ translations.kind }}</dt>
                    <dd>{{ entity.subKind }}</dd>
                </div>
                <div v-if="application">
                    <dt>{{ translations.application }}</dt>
                    <dd>
                        <VCLink
                            v-if="application.to"
                            :to="application.to"
                        >
                            {{ application.name }}
                        </VCLink>
                        <span v-else>{{ application.name }}</span>
                    </dd>
                </div>
            </dl>
        </AFormSection>
        <AFormSection
            :title="translations.sessionSectionSignIn"
            :description="translations.sessionSectionSignInHint"
        >
            <dl
                :class="factsClass"
                data-session-sign-in
            >
                <div>
                    <dt>{{ translations.authMethod }}</dt>
                    <dd>{{ authMethod ?? '–' }}</dd>
                </div>
                <div>
                    <dt>{{ translations.mfaAt }}</dt>
                    <dd>
                        <VCTimeago
                            v-if="entity.mfaAt"
                            :datetime="entity.mfaAt"
                        />
                        <span v-else>&ndash;</span>
                    </dd>
                </div>
                <div>
                    <dt>{{ translations.ipAddress }}</dt>
                    <dd class="font-mono">
                        {{ entity.ipAddress }}
                    </dd>
                </div>
                <div>
                    <dt>{{ translations.sessionDevice }}</dt>
                    <dd
                        :title="entity.userAgent"
                        data-session-device
                    >
                        {{ device ?? entity.userAgent }}
                    </dd>
                </div>
            </dl>
        </AFormSection>
        <AFormSection
            :title="translations.sessionSectionLifetime"
            :description="translations.sessionSectionLifetimeHint"
        >
            <dl :class="factsClass">
                <div>
                    <dt>{{ translations.createdAt }}</dt>
                    <dd><VCTimeago :datetime="entity.createdAt" /></dd>
                </div>
                <div>
                    <dt>{{ translations.refreshedAt }}</dt>
                    <dd>
                        <VCTimeago
                            v-if="entity.refreshedAt"
                            :datetime="entity.refreshedAt"
                        />
                        <span v-else>&ndash;</span>
                    </dd>
                </div>
                <div>
                    <dt>{{ translations.seenAt }}</dt>
                    <dd>
                        <VCTimeago
                            v-if="entity.seenAt"
                            :datetime="entity.seenAt"
                        />
                        <span v-else>&ndash;</span>
                    </dd>
                </div>
                <div>
                    <dt>{{ translations.expiresAt }}</dt>
                    <dd><VCTimeago :datetime="entity.expiresAt" /></dd>
                </div>
                <div>
                    <dt>{{ translations.id }}</dt>
                    <dd class="font-mono">
                        {{ entity.id }}
                    </dd>
                </div>
            </dl>
        </AFormSection>
    </div>
</template>
