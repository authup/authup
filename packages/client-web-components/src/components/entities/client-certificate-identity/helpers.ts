/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * Drops the whitespace around a pasted text. An escaped space at the end of a
 * subject is part of its last value.
 */
export function trimCertificateIdentityText(input: string): string {
    const output = input.trim();
    const [backslashes = ''] = output.match(/\\*$/) ?? [];
    const isEscaped = backslashes.length % 2 === 1 &&
        input.trimStart().charAt(output.length) === ' ';

    return isEscaped ? `${output} ` : output;
}
