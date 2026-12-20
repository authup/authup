/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * The symbolic owner selector of the batch check that selects the owners of
 * every definition the caller holds a grant of, plus its own and `null`. Only
 * `realms` and `clients` accept it: `targetRealms` names resource realms, and
 * a grant says nothing about where a resource lives.
 */
export const AUTHORIZATION_CHECK_GRANTED = 'granted';
