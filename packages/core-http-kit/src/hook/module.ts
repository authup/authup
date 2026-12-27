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
import type { AuthorizationHeader, IClient as IBaseClient, RequestOptions } from 'hapic';
import {
    HeaderName,
    HookName,
    getHeader,
    isClientError,
    setHeader,
    stringifyAuthorizationHeader,
    unsetHeader,
} from 'hapic';
import { isClientErrorEndingSession } from '../client/helper.ts';
import { getClientErrorCode, getClientOAuth2ErrorCode } from '../helpers/index.ts';
import type { TokenCreator } from '../token-creator/index.ts';
import { ClientAuthenticationHookEventName } from './constants.ts';
import type { ClientAuthenticationHookEvents, ClientAuthenticationHookOptions } from './types.ts';
import { getClientRequestRetryState, isSafeRequestMethod } from './utils.ts';

const HOOK_SYMBOL = Symbol.for('ClientResponseHook');
const REQUEST_HOOK_SYMBOL = Symbol.for('ClientRequestHook');

// setTimeout overflows past a signed 32-bit delay and fires at once.
const TIMER_MAX_DELAY = 2 ** 31 - 1;

export class ClientAuthenticationHook extends EventEmitter<{
    [K in keyof ClientAuthenticationHookEvents as `${K}`]: ClientAuthenticationHookEvents[K]
}> {
    protected isActive : boolean;

    protected authorizationHeader : AuthorizationHeader | undefined;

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

        for (let i = 0; i < this.clients.length; i++) {
            this.clients[i]!.setAuthorizationHeader(value);
        }

        this.emit(ClientAuthenticationHookEventName.HEADER_SET);
    }

    unsetAuthorizationHeader() {
        this.authorizationHeader = undefined;

        for (let i = 0; i < this.clients.length; i++) {
            this.clients[i]!.unsetAuthorizationHeader();
        }

        this.emit(ClientAuthenticationHookEventName.HEADER_UNSET);
    }

    protected getSessionHeader() : string | undefined {
        return this.authorizationHeader ?
            stringifyAuthorizationHeader(this.authorizationHeader) :
            undefined;
    }

    // ------------------------------------------------

    /**
     * Note on a request that leaves with the header this hook holds: it
     * rides on the session. Any other Authorization value is the caller's
     * own, e.g. one passed for a single call.
     */
    protected markSessionRequest(request: RequestOptions) : RequestOptions {
        const value = request.headers ?
            getHeader(request.headers, HeaderName.AUTHORIZATION) :
            undefined;

        if (value && value === this.getSessionHeader()) {
            getClientRequestRetryState(request).session = true;
        }

        return request;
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
                [REQUEST_HOOK_SYMBOL]: client.on(
                    HookName.REQUEST,
                    (request) => this.markSessionRequest(request),
                ),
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
                        if (
                            !currentState.session &&
                            request.headers &&
                            getHeader(request.headers, HeaderName.AUTHORIZATION)
                        ) {
                            return Promise.reject(err);
                        }

                        currentState.retryCount += 1;

                        const code = getClientErrorCode(err);

                        if (isJWKErrorCode(code)) {
                            // A request sent with an older header says
                            // nothing about the one held now.
                            const value = request.headers ?
                                getHeader(request.headers, HeaderName.AUTHORIZATION) :
                                undefined;

                            if (!value || value === this.getSessionHeader()) {
                                this.unsetAuthorizationHeader();
                            }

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

        const hooked = client as IBaseClient & Record<symbol, unknown>;

        client.off(HookName.RESPONSE_ERROR, hooked[HOOK_SYMBOL] as number);
        client.off(HookName.REQUEST, hooked[REQUEST_HOOK_SYMBOL] as number);

        delete hooked[HOOK_SYMBOL];
        delete hooked[REQUEST_HOOK_SYMBOL];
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
            this.armTimer(refreshInMs);
        }
    }

    /**
     * A delay past what a timer holds is waited out in steps.
     */
    protected armTimer(delay: number) {
        const step = Math.min(delay, TIMER_MAX_DELAY);

        this.timer = setTimeout(
            async () => {
                if (delay > step) {
                    this.armTimer(delay - step);

                    return;
                }

                await this.refresh();
            },
            step,
        );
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

        // The session this refresh belongs to.
        const header = this.getSessionHeader();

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

                // Only a refusal of the grant ends the session. An outage,
                // or an answer refusing nothing (a 403 from a WAF, a 404
                // from an ingress without a route), says nothing about it:
                // the header stays, and the next refused request refreshes
                // again. A session that replaced the refused one meanwhile
                // keeps its header.
                if (
                    isClientErrorEndingSession(e) &&
                    this.getSessionHeader() === header
                ) {
                    this.unsetAuthorizationHeader();
                }

                return Promise.reject(e);
            });
    }
}
