<script lang="ts">
import type { Session } from '@authup/core-kit';
import { SessionAuthMethod } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { useTranslations } from '@authup/client-web-kit';
import { AFormSection } from '@authup/client-web-components';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import RecordSummaries from '../../../components/record/RecordSummaries.vue';
import { useRecordLink } from '../../../composables/record-link.ts';
import { describeUserAgent } from '../../../composables/user-agent.ts';
import { LayoutSection } from '../../../config/layout/index.ts';

// A section.s facts: label over value, columns lined up across sections.
const FACTS_CLASS = [
    'a-form-section-full grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-x-6 gap-y-3 text-sm',
    '[&_dt]:text-xs [&_dt]:text-fg-muted [&_dd]:m-0 [&_dd]:[overflow-wrap:anywhere]',
];

/** A session's Overview: its tokens and activity at a glance, then who, how and how long. */
export default defineComponent({
    components: { AFormSection, RecordSummaries },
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

        const recordLink = useRecordLink([LayoutSection.USERS, LayoutSection.CLIENTS]);

        // A client session's subject is the client itself; a user's links
        // to the user, and the application it started for is its own row.
        // A record the viewer may not open is named, not linked.
        const subject = computed(() => {
            const { entity } = props;

            if (entity.subKind === 'client') {
                return { name: entity.client?.name ?? entity.sub, to: recordLink(LayoutSection.CLIENTS, entity.sub) };
            }

            return { name: entity.user?.name ?? entity.sub, to: recordLink(LayoutSection.USERS, entity.userId) };
        });

        const application = computed(() => (props.entity.subKind !== 'client' && props.entity.clientId ?
            { name: props.entity.client?.name ?? props.entity.clientId, to: recordLink(LayoutSection.CLIENTS, props.entity.clientId) } :
            undefined));

        return {
            application,
            authMethod,
            device: computed(() => describeUserAgent(props.entity.userAgent)),
            factsClass: FACTS_CLASS,
            section: LayoutSection.SESSIONS,
            subject,
            translations,
        };
    },
});
</script>
<template>
    <div class="flex flex-col gap-6">
        <RecordSummaries
            :section="section"
            :entity-id="entity.id"
        />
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
                            <RouterLink
                                v-if="subject.to"
                                :to="subject.to"
                            >
                                {{ subject.name }}
                            </RouterLink>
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
                            <RouterLink
                                v-if="application.to"
                                :to="application.to"
                            >
                                {{ application.name }}
                            </RouterLink>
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
    </div>
</template>
