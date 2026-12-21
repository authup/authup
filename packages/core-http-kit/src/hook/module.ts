/*
 * Copyright (c) 2023-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isObject } from '@authup/kit';
import {
    getOAuth2TokenGrantExpiresIn,
    isJWKErrorCode,
    isJWTErrorCode,
    isOAuth2TokenErrorCode,
} from '@authup/specs';
import type { OAuth2TokenGrantResponse } from '@authup/specs';
import { EventEmitter } from '@posva/event-emitter';
import type { AuthorizationHeader, HeaderContainer, IClient as IBaseClient } from 'hapic';
import {
    HeaderName,
    HookName,
    getHeader,
    isClientError,
    setHeader,
    stringifyAuthorizationHeader,
    unsetHeader,
} from 'hapic';
import { isClientErrorDueOutage } from '../client/helper.ts';
import { getClientErrorCode, getClientOAuth2ErrorCode } from '../helpers/index.ts';
import type { TokenCreator } from '../token-creator/index.ts';
import { ClientAuthenticationHookEventName } from './constants.ts';
import type { ClientAuthenticationHookEvents, ClientAuthenticationHookOptions } from './types.ts';
import { getClientRequestRetryState, isSafeRequestMethod } from './utils.ts';

const HOOK_SYMBOL = Symbol.for('ClientResponseHook');

// A request sent before a refresh carries the header before last at most;
// the rest is slack for refreshes that overlap.
const APPLIED_HEADERS_MAX = 5;

export class ClientAuthenticationHook extends EventEmitter<{
    [K in keyof ClientAuthenticationHookEvents as `${K}`]: ClientAuthenticationHookEvents[K]
}> {
    protected isActive : boolean;

    protected authorizationHeader : AuthorizationHeader | undefined;

    /**
     * The header values this hook applied, newest last. A refused request
     * carrying any other Authorization value brought its own.
     */
    protected appliedHeaders : string[];

    protected clients : IBaseClient[];

    protected creator: TokenCreator;

    protected options : ClientAuthenticationHookOptions;

    protected timer : ReturnType<typeof setTimeout> | undefined;

    protected refreshPromise?: Promise<OAuth2TokenGrantResponse>;

    // ------------------------------------------------

    constructor(options: ClientAuthenticationHookOptions) {
        super();

        this.isActive = true;
        this.authorizationHeader = undefined;
        this.appliedHeaders = [];

        this.clients = [];

        options.timer ??= true;
        options.retry ??= true;
        this.options = options;

        this.creator = options.tokenCreator;
    }

    // ------------------------------------------------

    enable() {
        this.isActive = true;
    }

    disable() {
        this.isActive = false;
    }

    // ------------------------------------------------

    setAuthorizationHeader(value: AuthorizationHeader) {
        this.authorizationHeader = value;
        this.rememberAppliedHeader(stringifyAuthorizationHeader(value));

        for (let i = 0; i < this.clients.length; i++) {
            this.clients[i]!.setAuthorizationHeader(value);
        }

        this.emit(ClientAuthenticationHookEventName.HEADER_SET);
    }

    unsetAuthorizationHeader() {
        this.authorizationHeader = undefined;
        // The session those headers belonged to is over: a request still
        // carrying one is not replayed under the next session.
        this.appliedHeaders = [];

        for (let i = 0; i < this.clients.length; i++) {
            this.clients[i]!.unsetAuthorizationHeader();
        }

        this.emit(ClientAuthenticationHookEventName.HEADER_UNSET);
    }

    // ------------------------------------------------

    protected rememberAppliedHeader(value: string) {
        const index = this.appliedHeaders.indexOf(value);

        if (index !== -1) {
            this.appliedHeaders.splice(index, 1);
        }

        this.appliedHeaders.push(value);

        if (this.appliedHeaders.length > APPLIED_HEADERS_MAX) {
            this.appliedHeaders.shift();
        }
    }

    /**
     * Whether the request carried an Authorization header this hook did
     * not apply, e.g. one passed for a single call.
     */
    protected hasOwnAuthorization(headers?: HeaderContainer) : boolean {
        if (!headers) {
            return false;
        }

        const value = getHeader(headers, HeaderName.AUTHORIZATION);

        return !!value && !this.appliedHeaders.includes(value);
    }

    // ------------------------------------------------

    isAttached(client: IBaseClient) {
        return HOOK_SYMBOL in client;
    }

    attach(client: IBaseClient) {
        if (this.authorizationHeader) {
            client.setAuthorizationHeader(this.authorizationHeader);
        } else {
            client.unsetAuthorizationHeader();
        }

        const index = this.clients.indexOf(client);

        if (index === -1) {
            this.clients.push(client);
        }

        if (!this.isAttached(client)) {
            Object.assign(client, {
                [HOOK_SYMBOL]: client.on(
                    HookName.RESPONSE_ERROR,
                    (err) => {
                        if (!this.isActive || !this.options.retry) {
                            return Promise.reject(err);
                        }

                        const { request } = err;

                        const currentState = getClientRequestRetryState(request);

                        if (currentState.retryCount > 0) {
                            return Promise.reject(err);
                        }

                        // A token endpoint refusing a grant: refreshing would wait on
                        // the refresh this request may itself belong to.
                        if (isOAuth2TokenErrorCode(getClientOAuth2ErrorCode(err))) {
                            return Promise.reject(err);
                        }

                        // Refreshing the session cannot help a request that
                        // did not ride on it.
                        if (this.hasOwnAuthorization(request.headers)) {
                            return Promise.reject(err);
                        }

                        currentState.retryCount += 1;

                        const code = getClientErrorCode(err);

                        if (isJWKErrorCode(code)) {
                            this.unsetAuthorizationHeader();

                            if (request.headers) {
                                unsetHeader(
                                    request.headers,
                                    HeaderName.AUTHORIZATION,
                                );
                            }

                            return Promise.reject(err);
                        }

                        const replay = this.options.retry !== 'safe' ||
                            isSafeRequestMethod(request.method);

                        const refresh = () => this.refresh()
                            .then((response) => {
                                if (!replay) {
                                    throw err;
                                }

                                if (request.headers) {
                                    setHeader(
                                        request.headers,
                                        HeaderName.AUTHORIZATION,
                                        stringifyAuthorizationHeader({
                                            type: 'Bearer',
                                            token: response.access_token,
                                        }),
                                    );
                                }

                                return client.request(request);
                            })
                            .catch((e) => {
                                if (request.headers) {
                                    unsetHeader(
                                        request.headers,
                                        HeaderName.AUTHORIZATION,
                                    );
                                }

                                return Promise.reject(e);
                            });

                        if (isJWTErrorCode(code)) {
                            return refresh();
                        }

                        if (isObject(err.response)) {
                            if (err.response.status === 401) {
                                return refresh();
                            }

                            if (
                                err.response.status === 403 &&
                                request.headers &&
                                !getHeader(request.headers, HeaderName.AUTHORIZATION)
                            ) {
                                return refresh();
                            }
                        }

                        return Promise.reject(err);
                    },
                ),
            });
        }
    }

    detach(client: IBaseClient) {
        client.unsetAuthorizationHeader();

        const index = this.clients.indexOf(client);

        if (index !== -1) {
            this.clients.splice(index, 1);
        }

        if (!this.isAttached(client)) {
            return;
        }

        client.off(HookName.RESPONSE_ERROR, client[HOOK_SYMBOL] as number);

        delete client[HOOK_SYMBOL];
    }

    // ------------------------------------------------

    setTimer(
        expiresIn: number,
    ) {
        if (!this.options.timer) {
            return;
        }

        this.clearTimer();

        const refreshInMs = (expiresIn - 60) * 1000;

        if (refreshInMs > 0) {
            this.timer = setTimeout(
                async () => this.refresh(),
                refreshInMs,
            );
        }
    }

    clearTimer() {
        if (this.timer) {
            clearTimeout(this.timer);
        }
    }

    // ------------------------------------------------

    /**
     * Refresh token
     *
     * @throws ClientError
     */
    async refresh() : Promise<OAuth2TokenGrantResponse> {
        if (this.refreshPromise) {
            return this.refreshPromise;
        }

        this.refreshPromise = this.creator();

        return this.refreshPromise
            .then((response) => {
                // An unknown expiry arms no timer: the 401 renewal path
                // refreshes once the token is refused.
                const expiresIn = getOAuth2TokenGrantExpiresIn(response);

                if (typeof expiresIn === 'number') {
                    this.setTimer(expiresIn);
                } else {
                    this.clearTimer();
                }

                this.refreshPromise = undefined;

                // apply the response BEFORE emitting: a subscriber that
                // decides the refresh is stale (e.g. the kit's drop guard)
                // must be able to override the header/timer without being
                // clobbered by a post-emit apply.
                this.setAuthorizationHeader({
                    type: 'Bearer',
                    token: response.access_token,
                });

                this.emit(ClientAuthenticationHookEventName.REFRESH_FINISHED, response);

                return response;
            })
            .catch((e) => {
                if (isClientError(e)) {
                    this.emit(ClientAuthenticationHookEventName.REFRESH_FAILED, e);
                } else {
                    this.emit(ClientAuthenticationHookEventName.REFRESH_FAILED, null);
                }

                this.refreshPromise = undefined;

                // An outage says nothing about the session: the header
                // stays, and the next refused request refreshes again.
                if (!isClientErrorDueOutage(e)) {
                    this.unsetAuthorizationHeader();
                }

                return Promise.reject(e);
            });
    }
}
