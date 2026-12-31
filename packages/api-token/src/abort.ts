/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/** The answer of `work`, or a rejection with the reason of the signal once that is aborted, however long `work` takes. */
export async function untilAborted<T>(work: () => Promise<T>, signal?: AbortSignal) : Promise<T> {
    signal?.throwIfAborted();

    const aborted = Promise.withResolvers<never>();
    const abort = () => aborted.reject(signal!.reason);

    signal?.addEventListener('abort', abort, { once: true });

    try {
        return await Promise.race([Promise.try(work), aborted.promise]);
    } finally {
        signal?.removeEventListener('abort', abort);
        // an answer that came with the abort is not one
        signal?.throwIfAborted();
    }
}
