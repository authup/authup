/*
 * Copyright (c) 2024-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { TranslatorTranslationVuecsKey } from '../../constants.ts';
import type { NamespaceTranslations } from '../../types.ts';

export const TranslatorTranslationVuecsFrench : NamespaceTranslations<`${TranslatorTranslationVuecsKey}`> = {
    [TranslatorTranslationVuecsKey.NO_MORE]: 'Plus aucun {{name}} disponible',
    [TranslatorTranslationVuecsKey.NO_RESULTS_TITLE]: 'Aucun résultat',
    [TranslatorTranslationVuecsKey.NO_RESULTS_DESCRIPTION]: 'Essayez de modifier la recherche ou les filtres.',
    [TranslatorTranslationVuecsKey.DATE_RANGE_FROM]: 'Du',
    [TranslatorTranslationVuecsKey.DATE_RANGE_TO]: 'Au',
    [TranslatorTranslationVuecsKey.DATE_RANGE_PRESETS]: 'Période',
    [TranslatorTranslationVuecsKey.DATE_RANGE_LAST_7_DAYS]: '7 derniers jours',
    [TranslatorTranslationVuecsKey.DATE_RANGE_THIS_MONTH]: 'Ce mois-ci',
    [TranslatorTranslationVuecsKey.DATE_RANGE_THIS_YEAR]: 'Cette année',
    [TranslatorTranslationVuecsKey.PAGINATION_FIRST]: 'Première page',
    [TranslatorTranslationVuecsKey.PAGINATION_PREVIOUS]: 'Page précédente',
    [TranslatorTranslationVuecsKey.PAGINATION_NEXT]: 'Page suivante',
    [TranslatorTranslationVuecsKey.PAGINATION_LAST]: 'Dernière page',
    [TranslatorTranslationVuecsKey.PAGINATION_PAGE]: 'Page {{page}}',
    [TranslatorTranslationVuecsKey.PAGINATION_LABEL]: 'Pagination',
    [TranslatorTranslationVuecsKey.TOAST_LABEL]: 'Notification',
    [TranslatorTranslationVuecsKey.TOAST_VIEWPORT_LABEL]: 'Notifications ({{hotkey}})',
    [TranslatorTranslationVuecsKey.TABLE_SORT_LABEL]: 'Trié par',
    [TranslatorTranslationVuecsKey.TABLE_SORT_EMPTY]: 'Non trié',
    [TranslatorTranslationVuecsKey.TABLE_SORT_ADD]: 'Ajouter une colonne',
    [TranslatorTranslationVuecsKey.TABLE_SORT_CLEAR]: 'Effacer le tri',
    [TranslatorTranslationVuecsKey.TABLE_SORT_REMOVE]: 'Retirer du tri',
    [TranslatorTranslationVuecsKey.TABLE_SORT_TOGGLE_ASC]: 'Trier par ordre décroissant',
    [TranslatorTranslationVuecsKey.TABLE_SORT_TOGGLE_DESC]: 'Trier par ordre croissant',
    [TranslatorTranslationVuecsKey.TABLE_SORT_TOOLBAR]: 'Colonnes de tri actives',
};
