/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { extractErrorContext } from '@authup/client-web-kit';
import { flattenIssueItems } from '@ebec/core';
import type { Composable } from '@validup/vue';
import { watch } from 'vue';
import type { ServerIssuesTarget } from './types.ts';

/**
 * Show the validation issues of a refused request on the fields they name.
 * Returns the handler to call with the caught error. Call it in `setup()`.
 *
 * An issue counts towards `$invalid`, which disables the submit button. So an
 * issue no target has a field for is left to the caller's error message, and
 * any edit drops the issues: the refused value may be another field's.
 *
 * @param target the form's composable, or a getter for those of its sub forms
 */
export function useServerIssues(target: ServerIssuesTarget) : (error: unknown) => void {
    const resolve = () : Composable<any>[] => (typeof target === 'function' ? target() : [target])
        .filter((composable) => !!composable);

    const clear = () => {
        for (const composable of resolve()) {
            composable.setExternalIssues([]);
        }
    };

    watch(
        () => resolve().map((composable) => Object.keys(composable.fields)
            .map((key) => composable.fields.at(key).$model.value)),
        clear,
        { deep: true, flush: 'sync' },
    );

    return (error) => {
        const issues = flattenIssueItems(extractErrorContext(error).issues ?? [])
            // the server stamps its optional mounts, and an optional issue
            // stays hidden on a field the user did not edit
            .map((issue) => ({ ...issue, meta: { ...issue.meta, optional: false } }));

        for (const composable of resolve()) {
            composable.setExternalIssues(issues.filter(
                ({ path }) => path.length > 0 && String(path[0]) in composable.fields,
            ));
        }
    };
}
