/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/** Without the members a caller left out or a storage answers as null. */
export function compact<T extends object>(input: T) : { [K in keyof T]: Exclude<T[K], null> } {
    return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== null && value !== undefined)) as any;
}
