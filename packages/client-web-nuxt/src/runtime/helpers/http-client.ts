/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { HTTP_CLIENT_TIMEOUT_DEFAULT } from '@authup/client-web-kit';
import type { HTTPClientInput } from '@authup/client-web-kit';
import { API_URL_DEFAULT, Client, createRebasedTransport } from '@authup/core-http-kit';
import type { RuntimeConfig } from 'nuxt/schema';
import { getPathValue } from 'pathtrace';

export type HTTPClientOptions = {
    baseURL: string,
    httpClient?: HTTPClientInput
};

function readPublicApiURL(runtimeConfig: RuntimeConfig) : string {
    const options = runtimeConfig.public.authup;

    let url: string | undefined;

    if (options.apiURL) {
        url = options.apiURL;
    }

    if (options.apiURLRuntimeKey) {
        const pathValue = getPathValue(runtimeConfig.public, options.apiURLRuntimeKey);

        if (typeof pathValue === 'string') {
            url = pathValue;
        }
    }

    return url || API_URL_DEFAULT;
}

function readServerApiURL(runtimeConfig: RuntimeConfig) : string | undefined {
    const options = runtimeConfig.public.authup;

    let url: string | undefined;

    if (options.apiURLRuntimeKey) {
        const pathValue = getPathValue(runtimeConfig, options.apiURLRuntimeKey);

        if (typeof pathValue === 'string') {
            url = pathValue;
        }
    }

    const serverApiURL = runtimeConfig.authup?.serverApiURL;

    if (serverApiURL) {
        url = serverApiURL;
    }

    return url;
}

/**
 * The kit's base url is the PUBLIC api url on both sides, because everything
 * derived from it is user-facing: the identity provider buttons, the absolute
 * OAuth2 endpoints and hapic's error messages. A server render only DIALS
 * the server url, through a rebased transport, so a rendered href never
 * names an address the browser cannot reach (hydration does not correct
 * attributes). A function, so the kit gets a new client per consumer; the
 * kit leaves the timeout of such a client alone, so it is set here.
 */
export function buildHTTPClientOptions(
    runtimeConfig: RuntimeConfig,
    isServer: boolean,
) : HTTPClientOptions {
    const baseURL = readPublicApiURL(runtimeConfig);

    if (!isServer) {
        return { baseURL };
    }

    const serverURL = readServerApiURL(runtimeConfig);

    if (!serverURL || serverURL === baseURL) {
        return { baseURL };
    }

    const transport = createRebasedTransport(baseURL, serverURL);

    return {
        baseURL,
        httpClient: () => new Client({
            baseURL,
            transport,
            timeout: runtimeConfig.public.authup.timeout ?? HTTP_CLIENT_TIMEOUT_DEFAULT,
        }),
    };
}
