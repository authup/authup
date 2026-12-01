/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { useTranslations } from '@authup/client-web-kit';
import { TranslatorTranslationNamespace, TranslatorTranslationVuecsKey } from '@authup/i18n';
import type { FilterState } from '@vuecs/filters';
import type { DateRangePreset, DateRangeValue } from '@vuecs/forms';
import { createDateRangePresets } from '@vuecs/forms';
import type { ComputedRef, WritableComputedRef } from 'vue';
import { computed } from 'vue';

export type DateRangeFilter = {
    range: WritableComputedRef<DateRangeValue>,
    presets: ComputedRef<DateRangePreset[]>,
    labels: {
        from: string,
        to: string,
        presets: string
    },
};

/** A `from` / `to` pair of filter keys as a `VCFormDateRange` model. */
export function useDateRangeFilter(filter: FilterState<'from' | 'to'>) : DateRangeFilter {
    const translations = useTranslations([
        { namespace: TranslatorTranslationNamespace.VUECS, key: TranslatorTranslationVuecsKey.DATE_RANGE_FROM },
        { namespace: TranslatorTranslationNamespace.VUECS, key: TranslatorTranslationVuecsKey.DATE_RANGE_TO },
        { namespace: TranslatorTranslationNamespace.VUECS, key: TranslatorTranslationVuecsKey.DATE_RANGE_PRESETS },
        { namespace: TranslatorTranslationNamespace.VUECS, key: TranslatorTranslationVuecsKey.DATE_RANGE_LAST_7_DAYS },
        { namespace: TranslatorTranslationNamespace.VUECS, key: TranslatorTranslationVuecsKey.DATE_RANGE_THIS_MONTH },
        { namespace: TranslatorTranslationNamespace.VUECS, key: TranslatorTranslationVuecsKey.DATE_RANGE_THIS_YEAR },
    ]);

    return {
        range: computed<DateRangeValue>({
            get: () => ({
                from: filter.values.value.from || undefined,
                to: filter.values.value.to || undefined,
            }),
            set: (value) => filter.set({ from: value.from ?? '', to: value.to ?? '' }),
        }),
        presets: computed(() => createDateRangePresets({
            last7Days: translations.dateRangeLast7Days,
            thisMonth: translations.dateRangeThisMonth,
            thisYear: translations.dateRangeThisYear,
        })),
        labels: {
            get from() {
                return translations.dateRangeFrom;
            },
            get to() {
                return translations.dateRangeTo;
            },
            get presets() {
                return translations.dateRangePresets;
            },
        },
    };
}
