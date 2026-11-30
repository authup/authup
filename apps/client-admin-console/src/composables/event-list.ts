/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Event as EventEntity } from '@authup/core-kit';
import { EntityType, EventName, EventRefType } from '@authup/core-kit';
import {
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
    TranslatorTranslationVuecsKey,
} from '@authup/i18n';
import { useEntityNameTranslator, useTranslations } from '@authup/client-web-kit';
import type { FilterQuery } from '@authup/client-web-admin-kit';
import { withSortableColumns } from '@authup/client-web-admin-kit';
import { createDateRangePresets } from '@vuecs/forms';
import type { DateRangeValue, FormOption } from '@vuecs/forms';
import type { TableColumn } from '@vuecs/table';
import { computed } from 'vue';

/** The event schema's sort allow-list, among the columns shown. */
export const EVENT_SORT_KEYS = ['createdAt'];

/** The table columns of an event list, and the label its rows are named by. */
export function useEventColumns() {
    const translateEntityName = useEntityNameTranslator();
    const eventLabel = (row: Pick<EventEntity, 'name'>) => translateEntityName(EntityType.EVENT, row as EventEntity);

    const translations = useTranslations([
        { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
        { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.REF },
        { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.ACTOR },
        { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.IP_ADDRESS },
        { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
    ]);

    const columns = computed<TableColumn<EventEntity>[]>(() => withSortableColumns([
        {
            key: 'name',
            label: translations.name,
            headerClass: 'text-left',
            cellClass: 'text-left',
        },
        {
            key: 'ref',
            label: translations.ref,
            headerClass: 'text-left',
            cellClass: 'text-left',
        },
        {
            key: 'actor',
            label: translations.actor,
            headerClass: 'text-left',
            cellClass: 'text-left',
        },
        {
            key: 'requestIpAddress',
            label: translations.ipAddress,
            headerClass: 'text-left',
            cellClass: 'text-left',
        },
        {
            key: 'createdAt',
            label: translations.createdAt,
            headerClass: 'text-center',
            cellClass: 'text-center',
        },
        {
            key: 'options',
            label: '',
            cellClass: 'text-center',
        },
    ], EVENT_SORT_KEYS));

    return { columns, eventLabel };
}

/** The rail fields every event list shares: created range, event name and resource type. */
export function useEventRail(filter: FilterQuery<'from' | 'to'>) {
    const { eventLabel } = useEventColumns();

    const translations = useTranslations([
        {
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.EVENT,
            count: 1,
        },
        {
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.CLIENT,
            count: 1,
        },
        {
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.USER,
            count: 1,
        },
        {
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.SESSION,
            count: 1,
        },
        {
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.IDENTITY_PROVIDER_ACCOUNT,
            count: 1,
        },
        { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.REF },
        { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
        { namespace: TranslatorTranslationNamespace.VUECS, key: TranslatorTranslationVuecsKey.DATE_RANGE_FROM },
        { namespace: TranslatorTranslationNamespace.VUECS, key: TranslatorTranslationVuecsKey.DATE_RANGE_TO },
        { namespace: TranslatorTranslationNamespace.VUECS, key: TranslatorTranslationVuecsKey.DATE_RANGE_PRESETS },
        { namespace: TranslatorTranslationNamespace.VUECS, key: TranslatorTranslationVuecsKey.DATE_RANGE_LAST_7_DAYS },
        { namespace: TranslatorTranslationNamespace.VUECS, key: TranslatorTranslationVuecsKey.DATE_RANGE_THIS_MONTH },
        { namespace: TranslatorTranslationNamespace.VUECS, key: TranslatorTranslationVuecsKey.DATE_RANGE_THIS_YEAR },
    ]);

    const dateRange = computed<DateRangeValue>({
        get: () => ({
            from: filter.values.value.from || undefined,
            to: filter.values.value.to || undefined,
        }),
        set: (value) => filter.set({ from: value.from ?? '', to: value.to ?? '' }),
    });

    const dateRangePresets = computed(() => createDateRangePresets({
        last7Days: translations.dateRangeLast7Days,
        thisMonth: translations.dateRangeThisMonth,
        thisYear: translations.dateRangeThisYear,
    }));

    const eventOptions = computed<FormOption[]>(() => Object.values(EventName)
        .map((value) => ({ value, label: eventLabel({ name: value }) }))
        .sort((a, b) => a.label.localeCompare(b.label)));

    const refOptions = computed<FormOption[]>(() => [
        { value: EventRefType.SESSION, label: translations.session },
        { value: EventRefType.USER, label: translations.user },
        { value: EventRefType.CLIENT, label: translations.client },
        { value: EventRefType.USER_AUTHENTICATOR, label: EventRefType.USER_AUTHENTICATOR },
        { value: EventRefType.IDENTITY_PROVIDER_ACCOUNT, label: translations.identityProviderAccount },
    ]);

    return {
        dateRange,
        dateRangePresets,
        eventOptions,
        refOptions,
        translations,
    };
}
