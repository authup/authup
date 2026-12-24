/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Answers, Target } from './types.ts';

/**
 * The emitted files that always hold a password. The compose file, `nginx.conf` and `package.json` carry none: every
 * secret rides an `.env`, or `values.yaml` for helm. `authup.yml` depends on the answers, see `resolveSecretFiles`.
 */
export const SECRET_FILES = new Set(['.env', 'authup.env', 'values.yaml']);

function hasURLCredentials(input: string): boolean {
    try {
        const url = new URL(input);

        return url.username !== '' || url.password !== '';
    } catch {
        return true;
    }
}

/**
 * The files `src/index.ts` writes owner-only for these answers: `SECRET_FILES`, plus the bare-metal `authup.yml` when
 * the redis url in it names a user or a password. `test/unit/secret-files.spec.ts` holds the renderers to this set, so
 * a new secret-bearing file cannot slip past it.
 */
export function resolveSecretFiles(answers: Answers): Set<string> {
    const files = new Set(SECRET_FILES);

    if (answers.target === 'bare-metal' && answers.redis && hasURLCredentials(answers.redis.url)) {
        files.add('authup.yml');
    }

    return files;
}

export const TARGETS: readonly Target[] = ['docker', 'compose', 'helm', 'bare-metal'] as const;
