/*
 * Copyright (c) 2022-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    StatusResponse,
    StatusResponseConsoles,
    StatusResponseEndpoints,
    StatusResponseFeatures,
} from '@authup/core-http-kit';
import {
    DContext,
    DController,
    DGet,
    DReturns,
    DStatus,
} from '@routup/decorators';
import { read } from 'locter';
import path from 'node:path';
import type { IAppEvent } from 'routup';
import { getRequestAcceptableContentType, sendRedirect } from 'routup';
import { PACKAGE_PATH } from '../../../../../path.ts';
import { redirectToAuthConsole } from '../auth-console.ts';

export type StatusControllerOptions = {
    publicUrl: string,
    features: StatusResponseFeatures,
    endpoints: StatusResponseEndpoints,
    consoles: StatusResponseConsoles,
};

export type StatusControllerContext = {
    options: StatusControllerOptions,
};

@DController('')
export class StatusController {
    protected options: StatusControllerOptions;

    // The version is constant for the process lifetime — read package.json
    // once and memoize instead of on every read.
    protected versionPromise: Promise<string> | undefined;

    constructor(ctx: StatusControllerContext) {
        this.options = ctx.options;
    }

    protected resolveVersion(): Promise<string> {
        if (!this.versionPromise) {
            this.versionPromise = read(path.join(PACKAGE_PATH, 'package.json'))
                .then((pkgJson: { version: string }) => pkgJson.version);
        }

        return this.versionPromise;
    }

    /**
     * The API root serves no document of its own: it points a browser at the
     * auth console's landing page and every other client at the status
     * document, which a client of an earlier release (reading the document
     * from `/`) reaches by following the redirect.
     */
    @DGet('/', [])
    @DStatus(302)
    @DReturns<void>(302, 'Redirects a browser to the landing page, any other client to /.well-known/authup-configuration.')
    async root(@DContext() event: IAppEvent): Promise<Response> {
        event.response.headers.append('vary', 'Accept');

        // The page is chosen only when `text/html` is preferred, so a
        // wildcard, a missing header and an API client's mixed header are
        // sent to the document.

        const type = getRequestAcceptableContentType(event, ['application/json', 'text/html']);

        if (type === 'text/html') {
            return redirectToAuthConsole(event, this.options.consoles.auth, '/');
        }

        return sendRedirect(event, this.options.endpoints.authupConfiguration);
    }

    @DGet('/.well-known/authup-configuration', [])
    @DReturns<StatusResponse>(200)
    async configuration(): Promise<StatusResponse> {
        return {
            version: await this.resolveVersion(),
            date: new Date().toISOString(),
            publicUrl: this.options.publicUrl,
            features: this.options.features,
            endpoints: this.options.endpoints,
            consoles: this.options.consoles,
        };
    }
}
