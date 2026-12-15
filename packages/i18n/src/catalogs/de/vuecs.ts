/*
 * Copyright (c) 2024-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { TranslatorTranslationVuecsKey } from '../../constants.ts';
import type { NamespaceTranslations } from '../../types.ts';

export const TranslatorTranslationVuecsGerman : NamespaceTranslations<`${TranslatorTranslationVuecsKey}`> = {
    [TranslatorTranslationVuecsKey.NO_MORE]: 'Keine weiteren {{name}} verfügbar',
    [TranslatorTranslationVuecsKey.NO_RESULTS_TITLE]: 'Keine Ergebnisse',
    [TranslatorTranslationVuecsKey.NO_RESULTS_DESCRIPTION]: 'Suche oder Filter anpassen.',
    [TranslatorTranslationVuecsKey.DATE_RANGE_FROM]: 'Von',
    [TranslatorTranslationVuecsKey.DATE_RANGE_TO]: 'Bis',
    [TranslatorTranslationVuecsKey.DATE_RANGE_PRESETS]: 'Zeitraum',
    [TranslatorTranslationVuecsKey.DATE_RANGE_LAST_7_DAYS]: 'Letzte 7 Tage',
    [TranslatorTranslationVuecsKey.DATE_RANGE_THIS_MONTH]: 'Dieser Monat',
    [TranslatorTranslationVuecsKey.DATE_RANGE_THIS_YEAR]: 'Dieses Jahr',
    [TranslatorTranslationVuecsKey.PAGINATION_FIRST]: 'Erste Seite',
    [TranslatorTranslationVuecsKey.PAGINATION_PREVIOUS]: 'Vorherige Seite',
    [TranslatorTranslationVuecsKey.PAGINATION_NEXT]: 'Nächste Seite',
    [TranslatorTranslationVuecsKey.PAGINATION_LAST]: 'Letzte Seite',
    [TranslatorTranslationVuecsKey.PAGINATION_PAGE]: 'Seite {{page}}',
    [TranslatorTranslationVuecsKey.PAGINATION_LABEL]: 'Seitennavigation',
    [TranslatorTranslationVuecsKey.TOAST_LABEL]: 'Benachrichtigung',
    [TranslatorTranslationVuecsKey.TOAST_VIEWPORT_LABEL]: 'Benachrichtigungen ({{hotkey}})',
    [TranslatorTranslationVuecsKey.TABLE_SORT_LABEL]: 'Sortiert nach',
    [TranslatorTranslationVuecsKey.TABLE_SORT_EMPTY]: 'Nicht sortiert',
    [TranslatorTranslationVuecsKey.TABLE_SORT_ADD]: 'Spalte hinzufügen',
    [TranslatorTranslationVuecsKey.TABLE_SORT_CLEAR]: 'Sortierung aufheben',
    [TranslatorTranslationVuecsKey.TABLE_SORT_REMOVE]: 'Aus der Sortierung entfernen',
    [TranslatorTranslationVuecsKey.TABLE_SORT_TOGGLE_ASC]: 'Absteigend sortieren',
    [TranslatorTranslationVuecsKey.TABLE_SORT_TOGGLE_DESC]: 'Aufsteigend sortieren',
    [TranslatorTranslationVuecsKey.TABLE_SORT_TOOLBAR]: 'Aktive Sortierspalten',
};
