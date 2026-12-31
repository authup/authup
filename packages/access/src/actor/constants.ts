/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * The identity type of an API token an app stores itself (`@authup/api-token`).
 * Neither `user` nor `client`, so an identity policy naming those never passes
 * for a token.
 */
export const API_TOKEN_IDENTITY_TYPE = 'apiToken';
