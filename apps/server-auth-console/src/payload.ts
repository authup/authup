/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AuthorizeInfo, StatusResponse, StatusResponseFeatures } from '@authup/core-http-kit';
import { Client, CookieName, createRebasedTransport } from '@authup/core-http-kit';
import { isUUID } from '@authup/kit';
import { OAuth2UIColorMode } from '@authup/specs';
import { useRequestCookie } from '@routup/basic/cookie';
import { useRequestQuery } from '@routup/basic/query';
import type { IAppEvent } from 'routup';
import { sanitizeRelativeRedirect } from './redirect.ts';
import type { Config } from './types.ts';

/**
 * The service holds no credential of its own. Its page data is what an
 * unauthenticated visitor may see; the only authenticated calls are the
 * render's own, made with the visitor's forwarded access token (see
 * `readRenderCookies`) through a client built per render.
 *
 * Its base url is the browser-facing `apiUrl`, and only the dispatch goes to
 * `apiInternalUrl`, at the transport layer, the same split server-core's own
 * internal client makes. The client is handed to the SSR render (#3662),
 * where everything derived from its base url becomes markup: the identity
 * provider buttons rendered `href="http://127.0.0.1:3000/..."`, which
 * hydration never corrects. Dialing the internal address keeps the call off
 * the public route, so it does not depend on the public address resolving
 * from inside the deployment (#3550).
 */
export function createAPIClient(config: Config) : Client {
    return new Client({
        baseURL: config.apiUrl,
        transport: createRebasedTransport(config.apiUrl, config.apiInternalUrl),
    });
}

/**
 * Report an outbound failure to the operator and raise one the visitor may
 * see, which is deliberately not the same error.
 *
 * This service has no error middleware: routup answers with
 * `event.error.message` verbatim, on the public login page. hapic's own
 * message names the public request url, but the network error it wraps names
 * the address that was dialed, `apiInternalUrl`, which on a split deployment
 * is a service on the operator's own network. So a failure is never passed
 * through as it was raised.
 *
 * The rule and the remedy are server-core's own (`sanitizeError` /
 * `describeError`): the caller gets a message it can act on, the detail goes
 * to the log. `console.error` rather than a logger because a console handler
 * is built from a config alone and is given none -- and because this line is
 * the only trace such a failure leaves, which is how #3550 was diagnosed in
 * the first place.
 */
function failWithoutAddress(error: unknown) : never {
    // eslint-disable-next-line no-console
    console.error('[authup] the auth console could not reach the API:', error);

    throw new Error('The identity provider could not be reached.');
}

/**
 * The deployment status: the feature flags every workflow page gates its
 * form on, and the urls the landing page links. A page that cannot reach it
 * must not silently claim a workflow is disabled, so the failure propagates
 * rather than defaulting to false.
 *
 * Read ONCE and held for the reader's lifetime, the same shape render.ts
 * keeps for the dist template, manifest and render entry: the status document reports
 * the version, the boot-config feature flags and urls, none of which changes
 * without a restart, so a TTL would be a number with nothing behind it.
 * Without it every workflow page render is an API call, and under the
 * composed `authup start` those all arrive over loopback on one shared
 * rate-limit key. Only a SUCCESS is held, so an API that was down at the
 * first render is retried rather than remembered as broken.
 *
 * The cache is instance-scoped rather than module-scoped (098 C4): the
 * answer depends on which API the client was built against, so two handlers
 * in one process must not share one, and a module slot would additionally
 * leak between test cases.
 */
export function createStatusReader(client: Client) : () => Promise<StatusResponse> {
    let cached : StatusResponse | undefined;
    let pending : Promise<StatusResponse> | undefined;

    return () => {
        if (cached) {
            return Promise.resolve(cached);
        }

        if (pending) {
            return pending;
        }

        pending = client.status.get()
            .then((status: StatusResponse) => {
                cached = status;

                return cached;
            })
            .catch((e) => failWithoutAddress(e));

        const clear = () => {
            pending = undefined;
        };

        pending.then(clear, clear);

        return pending;
    };
}

/**
 * The `/authorize` render input, resolved by server-core (plan 101 D2-1).
 * The browser's query is forwarded verbatim: the answer is derived from all
 * of it, the `provider` hint and the closed `error` marker set included.
 */
export async function readAuthorizeInfo(client: Client, event: IAppEvent) : Promise<AuthorizeInfo> {
    const { search } = new URL(event.request.url);

    try {
        return await client.authorize.getInfo(search);
    } catch (e) {
        return failWithoutAddress(e);
    }
}

export type WorkflowPageOptions = {
    // Whether the page consumes the `realmId` (legacy `realm_id`) / `token`
    // query params (e.g. prefill from an email deep link). Off by default so
    // a page never reflects a param it doesn't use.
    realmAware?: boolean,
    tokenAware?: boolean,
};

/**
 * The payload the four workflow pages render from: the feature flags plus
 * the handful of query params each one declares. Unchanged from the
 * assembly server-core did before the split, including the open-redirect
 * guard on `redirect`.
 */
export function buildWorkflowPageData(
    event: IAppEvent,
    features: StatusResponseFeatures,
    options: WorkflowPageOptions = {},
) : Record<string, any> {
    const query = useRequestQuery(event);

    const data: Record<string, any> = {
        features,
        redirect: sanitizeRelativeRedirect(query.redirect),
    };

    if (options.realmAware) {
        const realmId = typeof query.realmId === 'string' ? query.realmId : query.realm_id;

        data.realmId = typeof realmId === 'string' ? realmId : undefined;
    }

    if (options.tokenAware) {
        data.token = typeof query.token === 'string' ? query.token : undefined;
    }

    return data;
}

/**
 * The RP's own UI language, from the OIDC Core section 3.1.2.1 `ui_locales`
 * parameter: a space-separated list of BCP47 tags in preference order.
 *
 * It rides the authorization request, so it survives the page GET's hop and
 * the rebuild a federated round-trip makes from the stored code request. The
 * four workflow pages take it straight from their own query, since an RP
 * linking to one can say the same thing there.
 */
export function readUILocalesHint(event: IAppEvent) : string | undefined {
    const { ui_locales: uiLocales } = useRequestQuery(event);

    if (typeof uiLocales !== 'string') {
        return undefined;
    }

    // ponytail: the first well-formed tag wins, and it is NOT narrowed to a
    // locale authup has a catalog for. That is the latitude the navigator
    // path already takes -- a `de-CH` visitor is stamped `lang="de-CH"` and
    // reads the `de` catalog. Narrow here (matchLocale over LOCALES) if the
    // lang attribute ever has to name only an authored locale, which costs
    // this service a dependency on @authup/i18n.
    return uiLocales
        .split(' ')
        .find((tag) => /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]+)*$/.test(tag));
}

/**
 * The color mode the RP renders in, from authup's own `ui_color_mode`. One
 * value rather than a list, since there is nothing to negotiate.
 *
 * Checked against the enum rather than local literals because the realm's
 * discovery document ADVERTISES that same set as
 * `ui_color_modes_supported`: a second spelling here would let the pages and
 * the document disagree about what the deployment accepts.
 */
export function readUIColorModeHint(event: IAppEvent) : string | undefined {
    const { ui_color_mode: uiColorMode } = useRequestQuery(event);

    return typeof uiColorMode === 'string' &&
        (Object.values(OAuth2UIColorMode) as string[]).includes(uiColorMode) ?
        uiColorMode :
        undefined;
}

/**
 * The `user_code` the device page prefills (RFC 8628 section 3.3.1): the
 * query value uppercased and stripped of everything outside `A-Z0-9`, or
 * `undefined` when nothing bounded remains. The page renders it back, so what
 * reaches the payload is at most 16 alphanumeric characters.
 */
export function readDeviceUserCode(event: IAppEvent) : string | undefined {
    const query = useRequestQuery(event);

    if (typeof query.user_code !== 'string') {
        return undefined;
    }

    const canonical = query.user_code.toUpperCase().replace(/[^A-Z0-9]/g, '');

    if (canonical.length === 0 || canonical.length > 16) {
        return undefined;
    }

    return canonical;
}

/**
 * The provider a federated login on the device page came back from (#3589).
 * A routing hint and no secret: the pending login itself rides an HttpOnly
 * cookie. Anything that is not a uuid is dropped, the rule `/authorize`
 * reads its own hint by: the page interpolates the value into the
 * completion request path.
 */
export function readDeviceFederatedLogin(event: IAppEvent) : { providerId: string } | undefined {
    const { provider } = useRequestQuery(event);

    return typeof provider === 'string' && isUUID(provider) ?
        { providerId: provider } :
        undefined;
}

/**
 * The realm server-core stamps into the verification uri (#4028). It only
 * selects which realm's public workflow flags the page shows; the code is
 * still resolved by the lookup, whatever the link says. Anything that is not
 * a uuid is dropped, since server-core only ever writes one.
 */
export function readDeviceRealmId(event: IAppEvent) : string | undefined {
    const { realmId } = useRequestQuery(event);

    return typeof realmId === 'string' && isUUID(realmId) ? realmId : undefined;
}

/**
 * The refusal marker the federated callback may attach. A closed set of one,
 * so nothing request-derived is rendered.
 */
export function readDeviceError(event: IAppEvent) : 'access_denied' | undefined {
    return useRequestQuery(event).error === 'access_denied' ? 'access_denied' : undefined;
}

/**
 * The request's cookies a render may use to show the visitor's own session:
 * the kit's access token and nothing else.
 *
 * The refresh token is deliberately NOT forwarded. A server render can not
 * hand a rotated pair back to the browser, and refresh tokens rotate strictly,
 * so a refresh here would leave the browser replaying a spent token into
 * family revocation. Without it, a token that no longer verifies simply
 * renders the logged-out page and the browser renews it on hydration.
 */
export function readRenderCookies(event: IAppEvent) : Record<string, string> {
    const accessToken = useRequestCookie(event, CookieName.ACCESS_TOKEN);

    return accessToken ? { [CookieName.ACCESS_TOKEN]: accessToken } : {};
}

/**
 * The deployment flags narrowed by a realm's settings (#4002), for a page
 * that knows its realm. An unknown or unreadable realm keeps the deployment
 * flags: the workflow itself refuses what the realm disables.
 */
export async function readRealmFeatures(
    client: Client,
    realmId: string,
    features: StatusResponseFeatures,
) : Promise<StatusResponseFeatures> {
    try {
        const { meta } = await client.realm.getOne(realmId);

        return {
            ...features,
            registration: meta.features.registrationEnabled,
            passwordRecovery: meta.features.passwordRecoveryEnabled,
            emailVerification: meta.features.emailVerificationEnabled,
        };
    } catch {
        return features;
    }
}
