/*
 * Copyright (c) 2022-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { TranslatorTranslationActionKey } from '../../constants.ts';
import type { NamespaceTranslations } from '../../types.ts';

export const TranslatorTranslationActionEnglish : NamespaceTranslations<`${TranslatorTranslationActionKey}`> = {
    [TranslatorTranslationActionKey.ADD]: 'Add',
    [TranslatorTranslationActionKey.CREATE]: 'Create',
    [TranslatorTranslationActionKey.DELETE]: 'Delete',
    [TranslatorTranslationActionKey.GENERATE]: 'Generate',
    [TranslatorTranslationActionKey.UPDATE]: 'Update',
    [TranslatorTranslationActionKey.AUTHORIZE]: 'Authorize',
    [TranslatorTranslationActionKey.ABORT]: 'Abort',
    [TranslatorTranslationActionKey.LOGIN]: 'Login',

    [TranslatorTranslationActionKey.REGISTER]: 'Register',
    [TranslatorTranslationActionKey.ACTIVATE]: 'Activate',
    [TranslatorTranslationActionKey.RESET]: 'Reset',
    [TranslatorTranslationActionKey.SEND]: 'Send',
    [TranslatorTranslationActionKey.BACK]: 'Back',
    [TranslatorTranslationActionKey.CLOSE]: 'Close',
    [TranslatorTranslationActionKey.LOOKUP]: 'Lookup',
    [TranslatorTranslationActionKey.SHOW]: 'Show',
    [TranslatorTranslationActionKey.HIDE]: 'Hide',
    [TranslatorTranslationActionKey.REMOVE]: 'Remove',
    [TranslatorTranslationActionKey.RETRY]: 'Retry',
    [TranslatorTranslationActionKey.COPY]: 'Copy',
    [TranslatorTranslationActionKey.COPIED]: 'Copied',
    [TranslatorTranslationActionKey.ASSIGN]: 'Assign',
    [TranslatorTranslationActionKey.VIEW_ALL]: 'View all',
};
