/*
 * Copyright (c) 2022-2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    Component,
    PropType,
    VNodeArrayChildren,
} from 'vue';
import {
    computed,
    defineComponent,
    getCurrentInstance,
    h,
    mergeProps,
    ref,
    resolveDynamicComponent,
} from 'vue';
import type { ButtonSize } from '@vuecs/button';
import { VCButton } from '@vuecs/button';
import { VCIcon } from '@vuecs/icon';
import { useAlertDialog } from '@vuecs/overlays';
import type { EntityType, EntityTypeMap } from '@authup/core-kit';
import { pickEntityAPI } from '@authup/core-http-kit';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { injectHTTPClient, useTranslation, wrapFnWithBusyState } from '@authup/client-web-kit';
import { DEFAULT_BUTTON_SIZE } from '../../../core/index.ts';

enum ElementType {
    BUTTON = 'button',
    LINK = 'link',
    DROP_DOWN_ITEM = 'dropDownItem',
}

const AEntityDelete = defineComponent({
    props: {
        elementIcon: {
            type: String,
            default: 'fa6-solid:trash',
        },
        withText: {
            type: Boolean,
            default: true,
        },
        elementType: {
            type: String as PropType<'button' | 'link' | 'dropDownItem'>,
            default: 'button',
        },

        entityId: {
            type: String,
            required: true,
        },
        entityType: {
            type: String as PropType<`${EntityType}`>,
            required: true,
        },

        disabled: {
            type: Boolean,
            default: false,
        },

        // Gate the (irreversible) delete behind a confirmation dialog
        // rendered by the app-level <VCAlertDialogProvider> via
        // useAlertDialog(). On by default — opt out with :with-prompt="false".
        withPrompt: {
            type: Boolean,
            default: true,
        },

        // Overrides of the wording, for a caller whose delete is not "delete
        // this entity" (an assignment row). `actionLabel` names the action
        // on the button, its accessible name and the dialog's confirm button.
        actionLabel: {
            type: String,
            default: undefined,
        },
        promptTitle: {
            type: String,
            default: undefined,
        },
        promptDescription: {
            type: String,
            default: undefined,
        },

        hint: {
            type: String,
            default: undefined,
        },
        size: {
            type: String as PropType<ButtonSize>,
            default: DEFAULT_BUTTON_SIZE,
        },
    },
    emits: ['deleted', 'failed'],
    setup(props, ctx) {
        const apiClient = injectHTTPClient();
        const instance = getCurrentInstance();
        const busy = ref(false);

        // Vue drops an emit once the component has unmounted, and a page
        // change, a filter or a presentation switch can unmount it while the
        // request runs: then the listeners bound when it started are called.
        const settle = (
            listener: unknown,
            event: 'deleted' | 'failed',
            payload: unknown,
        ) => {
            if (!instance?.isUnmounted) {
                ctx.emit(event, payload);

                return;
            }

            for (const fn of [listener].flat()) {
                if (typeof fn === 'function') {
                    fn(payload);
                }
            }
        };

        const submit = wrapFnWithBusyState(busy, async () => {
            const domainAPI = pickEntityAPI(
                apiClient,
                props.entityType as keyof EntityTypeMap,
            );

            if (!domainAPI?.delete) {
                return;
            }

            const listeners = instance?.vnode.props ?? {};
            const { entityId } = props;

            try {
                const response = await domainAPI.delete(entityId);

                settle(listeners.onDeleted, 'deleted', { ...response.data, id: entityId });
            } catch (e) {
                settle(listeners.onFailed, 'failed', e);
            }
        });

        const deleteLabel = useTranslation({
            namespace: TranslatorTranslationNamespace.ACTION,
            key: TranslatorTranslationActionKey.DELETE,
        });
        const translation = computed(() => props.actionLabel ?? deleteLabel.value);

        // Imperative confirmation dialog, resolved ONLY when prompting is
        // enabled — so `<AEntityDelete :with-prompt="false">` never injects the
        // AlertDialogManager and therefore doesn't require `app.use(installOverlays)`
        // in consumers/tests that skip @vuecs/overlays. `useAlertDialog()` only
        // calls inject() (no lifecycle hooks), so this one-time conditional
        // resolution in setup is safe. When enabled it injects the app-level
        // manager (host: <VCAlertDialogProvider> in the admin console default
        // layout) and resolves true (Delete) / false (Abort / Escape); on the
        // server it resolves false without enqueuing, but onClick is client-only.
        const confirmDialog = props.withPrompt ? useAlertDialog() : undefined;

        // Singular, localized entity noun (`count: 1`) interpolated into the
        // confirmation title as an article-free, infinitive phrase (e.g.
        // "Benutzer wirklich löschen?") — interpolating a gendered article
        // around it ("diese(s) {{entity}}") is grammatically wrong in DE/FR/ES
        // since the article must agree with each noun's gender/case. The nine
        // index pages that mount <AEntityDelete> all pass a primary entity type
        // present in the ENTITY namespace; a non-primary type falls back to the
        // raw key.
        const entityLabel = useTranslation({
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: props.entityType,
            count: 1,
        });
        const abortLabel = useTranslation({
            namespace: TranslatorTranslationNamespace.ACTION,
            key: TranslatorTranslationActionKey.ABORT,
        });
        const promptTitle = useTranslation({
            namespace: TranslatorTranslationNamespace.APP,
            key: TranslatorTranslationAppKey.DELETE_CONFIRM_TITLE,
            data: { entity: entityLabel },
        });
        const promptDescription = useTranslation({
            namespace: TranslatorTranslationNamespace.APP,
            key: TranslatorTranslationAppKey.DELETE_CONFIRM_DESCRIPTION,
        });

        const onClick = async ($event: any) => {
            $event.preventDefault();

            // The anchor / dropdown-item render path has no native disabled
            // semantics, so the click has to be dropped here.
            if (busy.value || props.disabled) {
                return undefined;
            }

            if (confirmDialog && props.withPrompt) {
                const confirmed = await confirmDialog({
                    title: props.promptTitle ?? promptTitle.value,
                    description: props.promptDescription ?? promptDescription.value,
                    confirmLabel: translation.value,
                    cancelLabel: abortLabel.value,
                    tone: 'error',
                });

                if (!confirmed) {
                    return undefined;
                }
            }

            return submit();
        };

        const render = () => {
            const isDisabled = busy.value || props.disabled;

            // Default button form: a danger-outline <VCButton>. The delete
            // action is inherently destructive, so the styling is baked in
            // rather than passed per call site (was `btn btn-xs btn-outline-danger`).
            if (props.elementType === ElementType.BUTTON) {
                return h(
                    VCButton,
                    {
                        size: props.size,
                        color: 'error',
                        variant: 'outline',
                        label: props.withText ? translation.value : undefined,
                        // Icon-only form has no visible text, so surface the
                        // localized action as the accessible name (+ tooltip).
                        'aria-label': props.withText ? undefined : translation.value,
                        title: props.withText ? undefined : translation.value,
                        disabled: isDisabled,
                        onClick,
                    },
                    props.elementIcon ?
                        { leading: () => h(VCIcon, { name: props.elementIcon }) } :
                        undefined,
                );
            }

            let tag : Component | string = 'a';

            if (props.elementType === ElementType.DROP_DOWN_ITEM) {
                if (
                    instance &&
                    typeof instance.appContext.app.component('VCDropdownMenuItem') !== 'undefined'
                ) {
                    tag = resolveDynamicComponent('VCDropdownMenuItem') as Component;
                }
            }

            let icon : VNodeArrayChildren = [];

            if (props.elementIcon) {
                icon = [
                    h(resolveDynamicComponent('VCIcon') as Component, {
                        name: props.elementIcon,
                        class: props.withText ? 'pe-1' : undefined,
                    }),
                ];
            }

            let text : VNodeArrayChildren = [];

            if (props.withText) {
                text = [
                    translation.value,
                ];
            }

            return h(
                tag as string,
                mergeProps({
                    disabled: isDisabled,
                    'aria-label': props.withText ? undefined : translation.value,
                    title: props.withText ? undefined : translation.value,
                    onClick,
                }),
                [
                    icon,
                    text,
                ],
            );
        };

        return () => render();
    },
});

export { AEntityDelete };
