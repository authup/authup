/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { useErrorTranslator } from '@authup/client-web-kit';
import { useAdminToast } from './toast.ts';

/**
 * Sibling of `useAdminToast()` for errors: returns `{ show }`, where
 * `show(error)` surfaces a caught error as a localized warning toast.
 * Centralizes the `toast.show({ variant: 'warning', body: e.message })`
 * block every entity page repeated, now routed through
 * `useErrorTranslator()` so the message follows the active locale.
 *
 * MUST be called synchronously during `setup()` (before any `await` in an
 * `async setup`): `useErrorTranslator()` resolves the ilingo instance via
 * `inject()`, which throws once the setup context is lost after an await.
 * `useAdminToast()` is captured here too so the returned `show` injects nothing.
 */
export function useAdminErrorToast() : { show(error: unknown): Promise<void> } {
    const translateError = useErrorTranslator();
    const toast = useAdminToast();

    return {
        show: async (error: unknown) => {
            toast.show({
                variant: 'warning',
                body: await translateError(error),
            });
        },
    };
}
