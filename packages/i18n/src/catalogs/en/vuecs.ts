/*
 * Copyright (c) 2024-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { TranslatorTranslationVuecsKey } from '../../constants.ts';
import type { NamespaceTranslations } from '../../types.ts';

export const TranslatorTranslationVuecsEnglish : NamespaceTranslations<`${TranslatorTranslationVuecsKey}`> = {
    [TranslatorTranslationVuecsKey.NO_MORE]: 'No more {{name}} available',
    [TranslatorTranslationVuecsKey.NO_RESULTS_TITLE]: 'No results',
    [TranslatorTranslationVuecsKey.NO_RESULTS_DESCRIPTION]: 'Try adjusting your search or filters.',
    [TranslatorTranslationVuecsKey.DATE_RANGE_FROM]: 'From',
    [TranslatorTranslationVuecsKey.DATE_RANGE_TO]: 'To',
    [TranslatorTranslationVuecsKey.DATE_RANGE_PRESETS]: 'Date range',
    [TranslatorTranslationVuecsKey.DATE_RANGE_LAST_7_DAYS]: 'Last 7 days',
    [TranslatorTranslationVuecsKey.DATE_RANGE_THIS_MONTH]: 'This month',
    [TranslatorTranslationVuecsKey.DATE_RANGE_THIS_YEAR]: 'This year',
    [TranslatorTranslationVuecsKey.PAGINATION_FIRST]: 'First page',
    [TranslatorTranslationVuecsKey.PAGINATION_PREVIOUS]: 'Previous page',
    [TranslatorTranslationVuecsKey.PAGINATION_NEXT]: 'Next page',
    [TranslatorTranslationVuecsKey.PAGINATION_LAST]: 'Last page',
    [TranslatorTranslationVuecsKey.PAGINATION_PAGE]: 'Page {{page}}',
    [TranslatorTranslationVuecsKey.PAGINATION_LABEL]: 'Pagination',
    [TranslatorTranslationVuecsKey.TOAST_LABEL]: 'Notification',
    [TranslatorTranslationVuecsKey.TOAST_VIEWPORT_LABEL]: 'Notifications ({{hotkey}})',
    [TranslatorTranslationVuecsKey.TABLE_SORT_LABEL]: 'Sorted by',
    [TranslatorTranslationVuecsKey.TABLE_SORT_EMPTY]: 'Not sorted',
    [TranslatorTranslationVuecsKey.TABLE_SORT_ADD]: 'Add column',
    [TranslatorTranslationVuecsKey.TABLE_SORT_CLEAR]: 'Clear sort',
    [TranslatorTranslationVuecsKey.TABLE_SORT_REMOVE]: 'Remove from sort',
    [TranslatorTranslationVuecsKey.TABLE_SORT_TOGGLE_ASC]: 'Sort descending',
    [TranslatorTranslationVuecsKey.TABLE_SORT_TOGGLE_DESC]: 'Sort ascending',
    [TranslatorTranslationVuecsKey.TABLE_SORT_TOOLBAR]: 'Active sort columns',
};
