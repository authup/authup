/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isValidupError } from 'validup';
import type { ValidupError } from 'validup';

type IssueLeaf = {
    code: string,
    path: PropertyKey[],
    data?: Record<string, unknown>,
};

function flatten(issues: ValidupError['issues']): IssueLeaf[] {
    const output: IssueLeaf[] = [];

    for (const issue of issues) {
        if (issue.type === 'group') {
            output.push(...flatten(issue.issues));
        } else {
            output.push({
                code: issue.code,
                path: issue.path,
                ...(issue.data ? { data: issue.data } : {}),
            });
        }
    }

    return output;
}

/**
 * The leaf issues a rejected validator run raised.
 */
export async function readIssues(run: Promise<unknown>): Promise<IssueLeaf[]> {
    const error = await run.then(
        () => undefined,
        (e: unknown) => e,
    );

    if (!isValidupError(error)) {
        throw new Error('The validator run did not reject with a ValidupError.');
    }

    return flatten(error.issues);
}
