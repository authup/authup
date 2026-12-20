/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * How long (seconds) a redeemed code is remembered: twice the lifetime of a
 * code. Past it the code is merely unknown, which is refused as well.
 */
export const OAUTH2_AUTHORIZATION_CODE_REDEMPTION_MAX_AGE = 600;
