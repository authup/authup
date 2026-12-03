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
    DHidden,
    DReturns,
} from '@routup/decorators';
import { read } from 'locter';
import path from 'node:path';
import type { IAppEvent } from 'routup';
import { getRequestAcceptableContentType } from 'routup';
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

    @DGet('/.well-known/authup-configuration', [])
    @DReturns<StatusResponse>(200)
    async configuration(): Promise<StatusResponse> {
        return this.build();
    }

    /**
     * The JSON answer of the API root is kept for released clients only and
     * is therefore undocumented: the status document lives at
     * `/.well-known/authup-configuration`.
     */
    @DGet('/', [])
    // Upstream: routup/plugins#899 (DHidden() is typed as no decorator)
    // @ts-expect-error TS1329
    @DHidden()
    async status(@DContext() event: IAppEvent): Promise<StatusResponse | Response> {
        event.response.headers.append('vary', 'Accept');

        // A browser asking for a page is sent to the auth console's landing
        // page, which renders from the status document. The page is chosen
        // only when `text/html` is preferred, so a wildcard, a missing header
        // and an API client's mixed header keep the JSON.

        const type = getRequestAcceptableContentType(event, ['application/json', 'text/html']);

        if (type === 'text/html') {
            return redirectToAuthConsole(event, this.options.consoles.auth, '/');
        }

        return this.build();
    }

    protected async build(): Promise<StatusResponse> {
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
