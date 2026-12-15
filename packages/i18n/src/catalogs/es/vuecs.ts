/*
 * Copyright (c) 2024-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { TranslatorTranslationVuecsKey } from '../../constants.ts';
import type { NamespaceTranslations } from '../../types.ts';

export const TranslatorTranslationVuecsSpanish : NamespaceTranslations<`${TranslatorTranslationVuecsKey}`> = {
    [TranslatorTranslationVuecsKey.NO_MORE]: 'No hay más {{name}} disponibles',
    [TranslatorTranslationVuecsKey.NO_RESULTS_TITLE]: 'Sin resultados',
    [TranslatorTranslationVuecsKey.NO_RESULTS_DESCRIPTION]: 'Prueba a ajustar la búsqueda o los filtros.',
    [TranslatorTranslationVuecsKey.DATE_RANGE_FROM]: 'Desde',
    [TranslatorTranslationVuecsKey.DATE_RANGE_TO]: 'Hasta',
    [TranslatorTranslationVuecsKey.DATE_RANGE_PRESETS]: 'Periodo',
    [TranslatorTranslationVuecsKey.DATE_RANGE_LAST_7_DAYS]: 'Últimos 7 días',
    [TranslatorTranslationVuecsKey.DATE_RANGE_THIS_MONTH]: 'Este mes',
    [TranslatorTranslationVuecsKey.DATE_RANGE_THIS_YEAR]: 'Este año',
    [TranslatorTranslationVuecsKey.PAGINATION_FIRST]: 'Primera página',
    [TranslatorTranslationVuecsKey.PAGINATION_PREVIOUS]: 'Página anterior',
    [TranslatorTranslationVuecsKey.PAGINATION_NEXT]: 'Página siguiente',
    [TranslatorTranslationVuecsKey.PAGINATION_LAST]: 'Última página',
    [TranslatorTranslationVuecsKey.PAGINATION_PAGE]: 'Página {{page}}',
    [TranslatorTranslationVuecsKey.PAGINATION_LABEL]: 'Paginación',
    [TranslatorTranslationVuecsKey.TOAST_LABEL]: 'Notificación',
    [TranslatorTranslationVuecsKey.TOAST_VIEWPORT_LABEL]: 'Notificaciones ({{hotkey}})',
    [TranslatorTranslationVuecsKey.TABLE_SORT_LABEL]: 'Ordenado por',
    [TranslatorTranslationVuecsKey.TABLE_SORT_EMPTY]: 'Sin ordenar',
    [TranslatorTranslationVuecsKey.TABLE_SORT_ADD]: 'Añadir columna',
    [TranslatorTranslationVuecsKey.TABLE_SORT_CLEAR]: 'Quitar el orden',
    [TranslatorTranslationVuecsKey.TABLE_SORT_REMOVE]: 'Quitar del orden',
    [TranslatorTranslationVuecsKey.TABLE_SORT_TOGGLE_ASC]: 'Ordenar de forma descendente',
    [TranslatorTranslationVuecsKey.TABLE_SORT_TOGGLE_DESC]: 'Ordenar de forma ascendente',
    [TranslatorTranslationVuecsKey.TABLE_SORT_TOOLBAR]: 'Columnas de orden activas',
};
