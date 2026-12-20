/*
 * Copyright (c) 2026.
 *  Author Peter Placzek (tada5hi)
 *  For the full copyright and license information,
 *  view the LICENSE file that was distributed with this source code.
 */

/**
 * Whether the input is a complete bcrypt hash: version, cost, and the 53
 * characters of salt and digest. A prefix alone is something a person can
 * choose as a password.
 *
 * @see https://stackoverflow.com/questions/5393803/can-someone-explain-how-bcrypt-verifies-a-hash
 * @param input
 */
export function isBCryptHash(input: string): boolean {
    return /^\$2[abxy]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(input);
}
