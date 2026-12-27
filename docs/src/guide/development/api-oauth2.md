# OAuth2

Authup implements the OAuth2 (including PKCE) protocol as well as the OpenID specification. The following examples and explanations demonstrate how these flows can be mapped using the Authup API.
For the examples, it is assumed that the backend application is running at `http://localhost:3000`.

## Redirect URIs

When registering a client, you can specify one or more allowed redirect URIs (comma-separated).
During authorization, the requested `redirect_uri` is validated against the registered values.

Authup supports wildcard patterns in registered redirect URIs as a convenience feature:

- `*` matches any characters within a single path segment (does not cross `/`)
- `**` matches any characters across path segments

**Examples:**

| Registered URI | Matches |
|---|---|
| `https://example.com/callback` | Exact match only |
| `https://example.com/*` | `https://example.com/callback`, `https://example.com/auth` |
| `https://example.com/**` | `https://example.com/callback`, `https://example.com/auth/done` |

::: warning
Wildcard redirect URIs deviate from [RFC 6749 §3.1.2.3](https://datatracker.ietf.org/doc/html/rfc6749#section-3.1.2.3), which requires exact string matching. This is acceptable when client registration is restricted to administrators. For production deployments, prefer exact redirect URIs to minimize open-redirect risk.
:::

## Client Secrets

A confidential client (`authMethod: secret`) stores its secret in one of three
modes. The mode is chosen when the client is created, through the two flags
`secretHashed` and `secretEncrypted` (never both):

| Mode | Flags | Stored as | Can it be read back? |
|---|---|---|---|
| `plain` (default) | both `false` | the plaintext | yes, by a reader whose permissions cover the client |
| `hashed` | `secretHashed: true` | a bcrypt hash | no |
| `encrypted` | `secretEncrypted: true` | a cipher blob under the realm's encryption key | yes, by a reader whose permissions cover the client |

Whatever the mode, the stored value is projected only to a reader whose
permissions cover the client, or to the client itself; the hash of a `hashed`
secret is no exception, since a hash of an admin-chosen value is
offline-crackable. A reader outside that reach gets the row without the field.

`encrypted` is the recoverable mode that keeps the plaintext out of the
database. The value is encrypted at rest (AES-256-GCM) under the client
realm's encryption key, the same automatically generated per-realm key that
protects MFA seeds. A reader whose permissions cover the client gets the
decrypted secret back on any read that projects the field
(`?fields=+secret`; the default projection omits `secret`), exactly as for a
`plain` secret; a read never returns the ciphertext. The secret is tied to that key's lifecycle:
while the key is disabled such clients cannot authenticate, and deleting the
key destroys their secrets, so `DELETE /keys/:id` answers `409` while client
secrets (or identity-provider secrets, which the same key protects) reference
it and needs `force` to proceed. Set `secretsEncryptionKey`
(`SECRETS_ENCRYPTION_KEY`, see the
[server configuration](../deployment/configuration-server-core.md)) so the
realm key itself is wrapped at rest. Declaring `secretHashed` and
`secretEncrypted` together answers `400`.

The flags are create-time properties. An update (`POST /clients/:id`) ignores
them; the mode changes only through the rotation endpoint, together with a new
secret. A client created in `hashed` or `encrypted` mode answers with the
stored form in `secret` (the hash, or the cipher blob), not with the value you
sent, so keep the plaintext you chose; an encrypted secret can be read back
later with `GET /clients/:id?fields=+secret`.

### Rotating a secret

`POST /clients/:id/secret` replaces the secret and, optionally, the mode. Both
body fields are optional: without `secret` the server generates one, without
`mode` the client keeps its current mode. `mode` is one of `plain`, `hashed`
or `encrypted`.

```shell
curl -X POST 'http://localhost:3000/clients/YOUR_CLIENT_ID/secret' \
  -H 'Authorization: Bearer YOUR_ACCESS_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{ "mode": "hashed" }'
```

```json
{
    "data": {
        "id": "YOUR_CLIENT_ID",
        "name": "acme-app",
        "authMethod": "secret",
        "secretHashed": true,
        "secretEncrypted": false
    },
    "meta": {
        "secret": "GENERATED_PLAINTEXT"
    }
}
```

`meta.secret` is the plaintext, returned in this response only; a hashed
secret cannot be read back later. The previous secret stops working as soon as
the response is sent, so update the application before it next authenticates.
The same route exists under a realm, `POST /realms/:realmId/clients/:id/secret`.

Rotating into `encrypted` mode works the same way, and the secret stays
readable afterwards:

```shell
curl -X POST 'http://localhost:3000/clients/YOUR_CLIENT_ID/secret' \
  -H 'Authorization: Bearer YOUR_ACCESS_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{ "mode": "encrypted" }'
```

```json
{
    "data": {
        "id": "YOUR_CLIENT_ID",
        "name": "acme-app",
        "authMethod": "secret",
        "secretHashed": false,
        "secretEncrypted": true
    },
    "meta": {
        "secret": "GENERATED_PLAINTEXT"
    }
}
```

A client whose `secretEncrypted` flag predates encrypted storage still holds
a plaintext and keeps authenticating with it. Rotating it without a `mode`
stores the new secret encrypted, which is what the flag was meant to say.

The caller needs the `client_update` permission for the client's realm. A
client may rotate its own secret with `POST /clients/@me/secret` under
`client_self_manage`, keeping its current mode; a mode change is an
administrator's call and answers `403` for a self-managing client. A public
client (`authMethod: none`) has no secret and answers `400`.

Every rotation is recorded as a `clientSecretRotated` event in the security
event log. The event carries the mode and never the secret.

### Changing the secret of a plain client

While a client is in `plain` mode, `POST /clients/:id` with a `secret` still
sets a new plaintext. On a hashed or encrypted client the same request answers
`400` and names the rotation endpoint, so an update can never downgrade a
protected secret.

## Flows

### 1. Password Flow

The Password Grant Flow is used when the client application can directly access the user's credentials. 
This flow allows the client to exchange the user's username and password for an access token. 
It is most often used for trusted applications like mobile apps or desktop apps.

#### Request
To obtain an access token using the Password Grant Flow, send a POST request with the user's credentials:

```shell
curl -X POST 'http://localhost:3000/token' \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  -d 'grant_type=password' \
  -d 'username=USER_USERNAME' \
  -d 'password=USER_PASSWORD'
```

The user is resolved within a single realm. Pass `realm_id` or `realm_name`
(both accept a realm UUID or name) to select it; when neither is provided
(or the provided value does not match any realm), the **master** realm is
used. In multi-realm deployments, users outside the master realm must
therefore include a realm parameter:

```shell
curl -X POST 'http://localhost:3000/token' \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  -d 'grant_type=password' \
  -d 'username=USER_USERNAME' \
  -d 'password=USER_PASSWORD' \
  -d 'realm_id=REALM_ID_OR_NAME'
```

When the request names a client that carries an access policy, a user the
policy excludes is answered `400` with `invalid_grant`.

A confidential client authenticating on this grant by **name** must belong to
the same realm as the user; clients identified by UUID are unaffected. The
realm parameter constrains **name** resolution only. A UUID-identified user
is resolved globally by primary key, and the issued token always carries the
user's actual realm.

The same `realm_id` / `realm_name` semantic (master fallback included) applies
on the `authorization_code` and `refresh_token` grants, where it scopes
client-by-name resolution: a client identified by **name** on those grants
resolves within the hinted realm (master when no hint is given). Pass the
realm parameter (or the client's UUID) when the client lives outside the
master realm.

#### Response
```json
{
    "access_token": "ACCESS_TOKEN",
    "token_type": "bearer",
    "expires_in": 3600
}
```

### 2. Client Credentials Flow
The Client Credentials Flow is typically used for machine-to-machine communication, where the application needs to authenticate without the need for user involvement.

#### Request
To obtain an access token using the Client Credentials Flow, send a POST request to the token endpoint:

```shell
curl -X POST 'http://localhost:3000/token' \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  -d 'grant_type=client_credentials' \
  -d 'client_id=YOUR_CLIENT_ID' \
  -d 'client_secret=YOUR_CLIENT_SECRET'
```

#### Response
```json
{
    "access_token": "ACCESS_TOKEN",
    "token_type": "bearer",
    "expires_in": 3600
}
```

### 3. Refresh Token
If your access token expires, you can use the Refresh Token Flow to obtain a new access token using the refresh token.

#### Request
To request a new access token, use the following POST request:
```shell
curl -X POST 'http://localhost:3000/token' \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  -d 'grant_type=refresh_token' \
  -d 'refresh_token=YOUR_REFRESH_TOKEN'
```

#### Response
```json
{
    "access_token": "***",
    "refresh_token": "xxx",
    "token_type": "bearer",
    "expires_in": 3600
}
```

### 4. Authorization Code Flow (OpenID Connect)

Browser-based applications redirect the user to Authup's hosted `/authorize` page, which handles login and consent. On success the browser is redirected back to the `redirect_uri` with a `code`, which is then exchanged at `/token` (`grant_type=authorization_code`). Public clients must use PKCE (`code_challenge` / `code_verifier`) and `state`. `S256` is the only supported `code_challenge_method`: `plain`, or a `code_challenge` without a method (which means `plain`), is refused.

`response_type=code` is the **only** supported response type (OAuth 2.1 posture): the implicit and hybrid response types (`token`, `id_token`, `none`) are rejected with `unsupported_response_type`: tokens are never delivered via the redirect URL. RPs still relying on implicit must migrate to the code flow with PKCE.

#### Authorize request

```
GET http://localhost:3000/authorize
  ?response_type=code
  &client_id=YOUR_CLIENT_ID
  &realm_id=YOUR_REALM_ID
  &redirect_uri=https://app.example.com/callback
  &scope=global openid
  &state=RANDOM
  &code_challenge=CHALLENGE
  &code_challenge_method=S256
```

A scope the client does not have is left out, and the token response names the granted
`scope`. The request is refused with `insufficient_scope` when nothing remains, or when it
asks for `openid` and the client does not have it. A request that contains `global` is
granted as it is. The request may also be sent as a form
`POST`. `request` and `request_uri` are not supported and answer `request_not_supported`
and `request_uri_not_supported`.

The following [OpenID Connect Core §3.1.2.1](https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest) parameters are supported:

| Parameter | Description |
|---|---|
| `prompt` | Space-delimited list of `none`, `login`, `consent`, `select_account`. `none` performs silent authentication (no UI): a `built_in` client with a valid, realm-matching session is auto-consented and redirected with a `code`; otherwise the OIDC error (`login_required`, `consent_required`, or `interaction_required`) is redirected to the `redirect_uri`. **`prompt=none` must be driven as a top-level navigation, not a hidden iframe**. The authorize page sends `X-Frame-Options: DENY` / `frame-ancestors 'none'`, so the classic iframe silent-renew pattern is blocked. `select_account` shows a "continue as / use another account" chooser when a session already exists; `login` forces re-authentication (with a banner); `consent` forces the consent screen. Unknown values are ignored; `none` combined with any other value is an `invalid_request`. |
| `max_age` | Maximum acceptable age (seconds) of the authentication. If the session is older, the user is asked to re-authenticate (`max_age=0` forces it). |
| `login_hint` | Pre-fills the identifier on the login form. |
| `ui_locales` | Space-delimited BCP47 language tags, most preferred first. The hosted pages open in the first well-formed tag, so a visitor arriving from an application rendered in French is not dropped into their browser's language. A tag Authup has no catalog for renders the fallback catalog rather than failing; the languages worth sending are advertised as `ui_locales_supported`. |

The freshness window for `prompt=login` is configurable via `promptLoginMaxAge` (see the [server configuration](../deployment/configuration-server-core.md)).

One parameter is Authup's own, next to `ui_locales` and read the same way:

| Parameter | Description |
|---|---|
| `ui_color_mode` | `light`, `dark` or `system`. Opens the hosted pages in the color mode your application renders in. One value rather than a list, since there is nothing to negotiate. OIDC defines nothing for this, so the accepted values are advertised as `ui_color_modes_supported`. |

Both are **hints, not settings**. They seed the page only while the visitor has
made no choice on the Authup origin itself: once they use the language or
color-mode switcher there, that choice wins and the hint is ignored. Neither is
ever stored. A color mode outside the three is ignored rather than refused, the
same forward-compatibility rule `prompt` follows; a malformed `ui_locales` list
is an `invalid_request`, like a malformed `max_age`.

They ride the authorization request, so they survive a round-trip through an
external identity provider.

**An application built on `@authup/client-web-kit` sends both already.**
`buildAuthorizeURL` reads the `vc-locale` and `vc-color-mode` cookies its own
locale manager and color mode write, so there is nothing to wire: what the
visitor picked in your application is what the hosted pages open in. It sends
nothing while they have picked nothing, since `auto` and `system` resolve to
the same browser on both sides. Pass `uiLocales` / `uiColorMode` to override
either, or `''` to opt out.
It sends a `prompt` only when given one.

::: tip Hints reach the anonymous pages; the claims below do not
The pages these hints are for (`/authorize`, register, password recovery,
device verification) are anonymous, so there is no token to read a preference
from. The `locale` and `color_mode` claims cover everything after sign-in; the
hints cover the first page. Send both.
:::

The resulting `id_token` includes the OIDC `auth_time` (the real authentication time) and `sid` (session id) claims.

#### The userinfo endpoint

`GET /userinfo` (or `POST /userinfo`, which also takes the token as the form parameter
`access_token`) answers the claims of the user a bearer token was issued for, as a
flat document. Discovery advertises its address as `userinfo_endpoint`; it is the
same for every realm. `sub` is always present, the rest follows the token's scopes:

| Scope | Claims |
|---|---|
| `openid` | none besides `sub` |
| `profile` | `name`, `nickname`, `preferred_username`, `given_name`, `family_name`, `locale`, `color_mode`, `updated_at` |
| `email` | `email`, `email_verified` |
| `roles` | `roles`, the names of the user's roles |
| `global` | the claims of `profile` and `email` |

The `id_token` carries the same claims next to its technical ones. `roles` names the
global roles, the roles of the user's realm and the roles owned by the requesting client,
never a role owned by another client. Names are unique per owner only, so a realm role and a
global role of the same name are one entry. `global` does not include it.

A claim without a value is omitted. The endpoint describes users only: a client's
own token is refused with `403`. A client reads itself from `GET /clients/@me`.

#### The `locale` and `color_mode` claims

A user's language and color mode are account-level preferences, stored as two
user attributes named `locale` and `colorMode`, and served as claims: `locale`
is the OIDC standard claim (Core 5.1), `color_mode` is Authup's own, `light`,
`dark` or `system`. Both appear on the `id_token` and on `/userinfo` with the `profile`
or `global` scope, and on both introspection routes. A user without the attribute gets no claim, not a `null`.
The access token carries neither.

Like every claim, the value in a token is the one at issuance. Introspection
rebuilds the claims from the row on every call, so **`POST /token/introspect`
and `GET /sessions/@me/introspect` answer the current preference**, which is
what an application should read when it wants to follow a change the user made
elsewhere.

The two rows are ordinary user attributes: a user writes their own under
`user_self_manage`, an administrator under `user_update`. What makes them
reserved is that their value is checked (a BCP47 tag of at most 35
characters; one of the three color modes) and that Authup's own consoles and
`@authup/client-web-kit` seed the browser from them and write a switcher change
back, so a preference made in one application is the one every application
opens in.

#### Discovery

Each realm exposes an OpenID Provider metadata document at `GET /realms/<realm>/.well-known/openid-configuration`, advertising the `authorization_endpoint`, `token_endpoint`, `revocation_endpoint` (`/token/revoke`), `end_session_endpoint` (`/logout`), `device_authorization_endpoint` (`/device_authorization`, see [Device Authorization Grant](#_8-device-authorization-grant-rfc-8628)), `jwks_uri`, `prompt_values_supported`, `ui_locales_supported`, `ui_color_modes_supported`, `grant_types_supported`, and the two back-channel logout flags `backchannel_logout_supported` and `backchannel_logout_session_supported` (both `true`, see [Back-Channel Logout](#_7-back-channel-logout)).

`grant_types_supported` lists the six grants Authup implements: `authorization_code`, `client_credentials`, `password`, `refresh_token`, `urn:ietf:params:oauth:grant-type:device_code` and `urn:ietf:params:oauth:grant-type:token-exchange`. It describes the server, not a client: each client's own `grantTypes` allowlist decides what that client may use. With `mtlsPublicUrl` set, `mtls_endpoint_aliases` carries `device_authorization_endpoint` next to the token endpoint alias, because a `tls` client authenticates at the device endpoint exactly as it does at `/token`.

The management read of a realm, `GET /realms/:id`, carries the three values an integrator copies out of that document under `meta.endpoints`: `issuer`, `openidConfiguration` and `jwks`. They are derived from the deployment's public url and the realm name, so a renamed realm answers with a new issuer. The realm collection, `GET /realms`, does not carry them: derive them from `<publicUrl>/realms/<name>` (the issuer; the discovery document and the JWKS sit under it) or read the record. The admin console shows them on the realm's page.

### 5. Federated login (external identity providers)

Nothing changes for a relying party when the person signs in through an
external identity provider. The application sends the same authorization
request, the person picks a provider on the hosted `/authorize` page instead of
typing a password, and the `code` arrives at the application's `redirect_uri`
exactly as it does for any other login. The provider round-trip happens between
Authup and that provider; the application never sees it.

Two things are worth knowing when reading the resulting tokens:

- `amr` is `["ext"]`: the subject authenticated at an external provider. It
  carries `"otp"` in addition when a second factor was verified.
- `acr` is absent for a federated login that verified no local factor. Authup
  checked no credential of its own, so it asserts no authentication context
  class. A password login reports `urn:authup:pwd`, and any login that verified
  a factor reports `urn:authup:mfa`.

Authup does not require its own second factor on top of a federated login,
because the provider is the authentication authority (see
[Identity Providers](../user/identity-providers.md)). An application that needs
a proof regardless can request one:

```http
GET /authorize?...&acr_values=urn:authup:mfa
```

Per [OpenID Connect Core §5.5.1.1](https://openid.net/specs/openid-connect-core-1_0.html#acrSemantics)
this is voluntary, so read the `acr` you get back rather than assuming the
request was satisfiable: a person who holds no factor at all cannot produce
one, and the token then reports what was actually achieved.

### 6. RP-Initiated Logout

To end the Authup session when the user logs out of your application, redirect the browser to the `end_session_endpoint` ([OpenID Connect RP-Initiated Logout 1.0](https://openid.net/specs/openid-connect-rpinitiated-1_0.html)):

```
GET http://localhost:3000/logout
  ?id_token_hint=THE_ID_TOKEN
  &client_id=YOUR_CLIENT_ID
  &post_logout_redirect_uri=https://app.example.com/after-logout
  &state=RANDOM
```

| Parameter | Description |
|---|---|
| `id_token_hint` | An `id_token` previously issued to the user. When its signature verifies (an expired token is accepted: bounded by `endSessionHintGracePeriod` / `END_SESSION_HINT_GRACE_PERIOD` when configured, unbounded by default) and its subject matches the referenced session, that session is revoked immediately without a confirmation prompt; a subject mismatch is ignored as a no-op. |
| `client_id` | The client requesting logout. Cross-checked against the hint's `aud` when both are present. Note `aud` carries the client's **id**, so a name-identified `client_id` will not match a hint's `aud`. |
| `post_logout_redirect_uri` | Where to redirect after logout. Honored only when it is an absolute `http(s)` URL matching one of the client's registered `post_logout_redirect_uri` patterns (a dedicated allow-list, separate from the login `redirect_uri`; same comma-separated wildcard syntax; open-redirect guard); otherwise ignored. |
| `state` | Opaque value echoed back on the redirect (only alongside a validated `post_logout_redirect_uri`). |

Without a valid `id_token_hint`, `/logout` serves a page asking the user to confirm sign-out; no state is changed until they confirm. The same applies when the request is malformed (oversized parameters, an invalid `post_logout_redirect_uri`): every parameter is discarded and the neutral confirm page is served. The `realm_id` / `realm_name` hint (scoping a name-identified `client_id`) is case-insensitive.

### 7. Back-Channel Logout

RP-initiated logout lets your application end the Authup session. Back-channel
logout ([OpenID Connect Back-Channel Logout 1.0](https://openid.net/specs/openid-connect-backchannel-1_0.html))
is the other direction: Authup tells your application when a session it
received tokens for was ended elsewhere, by the user on the account console,
by an administrator, by another application's logout, or by refresh-token
replay detection.

#### Registering the endpoint

Set the client's `backchannelLogoutUri` (admin console client form, or
`POST /clients/:id` with `{"backchannelLogoutUri": "https://app.example.com/logout/backchannel"}`).
It is one absolute `http(s)` URL of at most 2000 characters, not a pattern
list: no wildcards, no comma-separated values. `null` (the default, and what
the provisioned system clients keep) disables the push for that client.

#### The request

Authup sends one request per affected client:

```http
POST /logout/backchannel HTTP/1.1
Host: app.example.com
Content-Type: application/x-www-form-urlencoded

logout_token=eyJhbGciOi...
```

`logout_token` is a JWT signed with the active signing key of your client's
realm, the realm named in `iss`, so it is verifiable against that realm's
`jwks_uri`. Verify it the way the specification asks (section 2.6):

| Claim | Value |
|---|---|
| `iss` | The realm issuer, as in every other token of that realm |
| `aud` | Your client's id |
| `sub` | The subject the session belonged to |
| `sid` | The session id, matching the `sid` of the id_tokens that session issued |
| `events` | `{"http://schemas.openid.net/event/backchannel-logout": {}}` |
| `iat`, `exp`, `jti` | Issued at, expiry (2 minutes after issue), a unique id to reject replays |
| `kind` | `logout_token`. No Authup endpoint accepts a token of this kind as a bearer |

A logout token never carries a `nonce`; refuse one that does, since it could be
an id_token in disguise. The `typ: logout+jwt` header is not set yet, so do not
require it. Answer with any `2xx` once the local session for `sid` is ended.
Applications that keep no per-session state can key on `sub` and end every
session of that user.

#### When it fires

- `DELETE /sessions/:id` and `DELETE /sessions` (the account console's "log
  out other devices", an administrator's force-logout, the sessions UI);
- `/logout` with a verified `id_token_hint`, once the hosted sign-out page
  has confirmed it: the `GET` and `form_post` bindings are browser
  navigations that hand over to that page, and the revoke runs on the JSON
  call the page makes;
- the refresh-token replay reaction, which revokes the whole session.

A session that simply expires sends nothing: its tokens expire with it.
Revoking a single token (`POST /token/revoke`) sends nothing either, because
the session stays alive.

#### Best effort

Delivery is awaited but never blocks the logout: every affected client is
notified concurrently, each request times out after 5 seconds, and a client
that is unreachable or answers a non-`2xx` status is logged on the server and
otherwise ignored. The API call that ended the session succeeds regardless.
Do not treat a missing push as proof that the session is still alive.

Every delivery is recorded in the security event log
(`GET /events?filter[name]=backchannelLogout` for the pushes that landed,
`filter[name]=backchannelLogoutFailed` for the ones that did not). A row
names the client and the ended session, and its `data.jti` is the `jti` of
the logout token, so it can be matched against your application's own log of
the tokens it received. A failed row carries the `status` your endpoint
answered with, or the `errorCode` when no answer arrived (`ECONNREFUSED`,
`ENOTFOUND`, `TimeoutError` after the 5 seconds); one carrying no `jti` at
all is a token that could never be signed, so nothing was sent to you. The
rows are attributed to the user who was signed out, not to your client, so
your own client credentials list none of them: reading another subject's
rows takes the `EVENT_READ` permission, an administrator's. Clients without
a `backchannelLogoutUri` are never contacted and leave no row.

The `status` and `errorCode` of a failed row describe the answer of the URL
the client was given. Whoever may change a client's `backchannelLogoutUri`
and read its rows sees them, so hand out the permission to edit a client with
that in mind.

### 8. Device Authorization Grant (RFC 8628)

The device grant ([RFC 8628](https://datatracker.ietf.org/doc/html/rfc8628))
signs a person in on a device that has no browser or no keyboard: a TV, a
CLI, a printer. The device asks Authup for a pair of codes and shows the short
one. The person opens `<publicUrl>/device` on a phone or a laptop, enters the
code, signs in and approves. Meanwhile the device polls `/token` until the
approval lands.

#### Enabling the grant

The grant is opt-in per client. List
`urn:ietf:params:oauth:grant-type:device_code` in the client's `grantTypes`
allowlist (the admin console's client form, `POST /clients/:id`, or a
[provisioning file](../deployment/provisioning.md#client)). An empty
`grantTypes` allows every other grant but not this one, and a client that does
not list the URN is refused with `unauthorized_client` at both endpoints. The
exception exists because the flow has no redirect URI to bind its result to:
whoever gets a person to type a code approves that device (RFC 8628 §5.4), so
no client carries that surface unless an administrator asked for it. A
deployment that lists the URN on no client has the grant off.

The `authup` CLI is one such device: `authup login --client <id>` runs this
flow against a client the operator lists the URN on (see
[Sign-in and entity commands](../deployment/cli.md)).

#### Request

`POST /device_authorization` is form-encoded and takes the client credentials
the token endpoint takes. A public client (`authMethod: none`) identifies
itself with `client_id` alone; a secret sent for a public client is refused.

```shell
curl -X POST 'http://localhost:3000/device_authorization' \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  -d 'client_id=YOUR_CLIENT_ID' \
  -d 'scope=global openid'
```

A confidential client (`authMethod: secret`) authenticates with
`client_secret` in the body or as a Basic `Authorization` header, never both
at once. It authenticates at both endpoints: here, and again on every poll at
`/token`.

```shell
curl -X POST 'http://localhost:3000/device_authorization' \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  -d 'client_id=YOUR_CLIENT_ID' \
  -d 'client_secret=YOUR_CLIENT_SECRET' \
  -d 'scope=global openid'
```

`scope` is optional. Without it the code carries every scope bound to the
client. A requested scope the client does not have is left out, the same rule
`/authorize` applies, and the token response names the granted `scope`. Nothing left,
or a requested `openid` the client lacks, answers `insufficient_scope`. A request that
contains `global` is granted as it is.

A client identified by name takes the same `realm_id` / `realm_name` hint as
on `/token`: the name resolves within the hinted realm, and within the master
realm when no hint is given, so pass the hint or the client's UUID for a client
outside the master realm. A UUID resolves globally. The request accepts no
`prompt`, `max_age` or `acr_values`; RFC 8628 defines none.

#### Response

```json
{
    "device_code": "DEVICE_CODE",
    "user_code": "BCDF-GHJK",
    "verification_uri": "http://localhost:3000/device",
    "verification_uri_complete": "http://localhost:3000/device?realmId=REALM_ID&user_code=BCDF-GHJK",
    "expires_in": 600,
    "interval": 5
}
```

`device_code` is a 64-character secret the device keeps to itself; it never
reaches a browser. `user_code` is eight consonants shown to the person; case
and dashes do not matter when it is typed. Both expire after `expires_in`
seconds (10 minutes). `verification_uri_complete` pre-fills the code, for a QR
code or a clickable link; the page still displays the code for confirmation.
It also carries the client's realm as `realmId`, so the page offers sign-up and
password recovery as that realm configures them. `verification_uri` stays the
short configured address, since the person types it (RFC 8628 section 3.3).
Failures: `invalid_request` (mixed credentials, a secret without a
`client_id`, an over-long `scope`),
`invalid_client` (`401`: an unknown or inactive client, a wrong or missing
secret, a secret on a public client), `unauthorized_client` (the grant is not
listed) and `insufficient_scope`.

#### Verification

The person opens the verification URI, enters the code, signs in (then
completes the second factor when one is enrolled) and sees the client's name,
its realm and the scopes it asked for. Signing in is a username and password,
or an external identity provider: once a realm is picked the login form offers
that realm's OAuth2 and OpenID Connect providers. A person coming back from a
provider is signed in and lands on the code step again, with the code filled
in, and confirms it before anything is looked up. The link that starts such a
login is an ordinary URL anyone can build for a code of their own, so the page
never skips showing the code it is about to act on. Approving or denying is always an
explicit click, for a `builtIn` client as well: the page cannot know which
device is asking, so nothing is auto-consented. The approval runs the gates
`/authorize` runs. The person's realm must match the client's, a user holding a
confirmed authenticator completes the second factor first, `mfaRequired`
routes a user without one through enrollment, and the client's access policy
is evaluated. A wrong or expired code answers one neutral error whatever the
reason. After ten misses within ten minutes the page refuses further attempts
by that user with `429` (`device_verification_throttled`, `retryAfter` in
seconds). Approving or denying a code forgives the misses counted so far, at
most once per ten minutes, so a few typos before a successful approval do not
add up to a lockout later.

`GET /device` is one of the hosted auth pages: like `/authorize` it hands over
to the auth console, carrying the `user_code` it was called with.

#### Polling

The device polls `/token` every `interval` seconds:

```shell
curl -X POST 'http://localhost:3000/token' \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  -d 'grant_type=urn:ietf:params:oauth:grant-type:device_code' \
  -d 'device_code=DEVICE_CODE' \
  -d 'client_id=YOUR_CLIENT_ID'
```

A confidential client adds its `client_secret` or the Basic header. Success is
the ordinary token response, with an `id_token` when `openid` was granted.
Until then every poll answers an error body carrying Authup's `code` and the
RFC 8628 `error`, both top-level fields:

| Condition (evaluation order) | `code` | `error` | status |
|---|---|---|---|
| client auth failed | `invalid_client` | `invalid_client` | 401 |
| not opted in | `unauthorized_client` | `unauthorized_client` | 400 |
| unknown / redeemed / flushed / client or realm mismatch | `invalid_grant` | `invalid_grant` | 400 |
| past `expires_at` (blob still within retention) | `device_code_expired` | `expired_token` | 400 |
| polled inside the window | `slow_down` | `slow_down` | 400 |
| no decision yet | `authorization_pending` | `authorization_pending` | 400 |
| denied (popped, so once) | `access_denied` | `access_denied` | 400 |
| approved but the pop lost a race, or the access-policy backstop denies | `invalid_grant` | `invalid_grant` | 400 |

An expired code answers `expired_token` once, on the first poll within five
minutes of its expiry. That poll removes the code, so every later poll answers
`invalid_grant`; a code nobody polls in those five minutes is gone and answers
`invalid_grant` as well. A denial is reported once; the next poll finds
nothing. `slow_down` means the device polled within five seconds of its last
accepted poll. RFC 8628 asks the device to add five seconds to its interval,
and the server refuses polls inside the window rather than widening it.
`invalid_grant` is one answer for every code the client cannot redeem: a device
presenting another client's code learns nothing about whether that code
exists, and its poll neither consumes nor slows the legitimate device's flow.

#### The session behind the token

Approving binds the browser session the person approved from. The device's
tokens are issued under that session: `amr` and `acr` report how that session
was established (`pwd`, or `ext` for a federated login made earlier at
`/authorize`, plus `otp` and `urn:authup:mfa` after a second factor), the `id_token` carries that session's `sid` and, as `auth_time`, the
instant that session was created (the login, not the approval), and the
refresh token rotates like any other. A session that ended between the
approval and the poll is not revived: the tokens are then issued under a new
session created from the device's own request. Ending the approver's
session ends the device's access too, whether through `DELETE /sessions/:id`
or an RP-initiated logout with an `id_token_hint` of that session. Consent is recorded for a non-`builtIn`
client, so the device application is listed on the account console's
Applications page and can be revoked there.

#### Deployment notes

The codes are cache entries with a ten minute lifetime, never database rows.
A multi-replica deployment needs Redis for the flow: the request, the approval
and the polls can land on different replicas. A cache flush ends every flow in
flight; the poll then answers `invalid_grant` and the device starts over.
Every approval and denial is recorded in the security event log (`authorize`
with `data.reason: device`, `authorizeFailed` with `reason: denied`); the codes
themselves never appear in an event.

### 9. Token Exchange (RFC 8693)

`grant_type=urn:ietf:params:oauth:grant-type:token-exchange` turns a subject's
access token into a short-lived capability token for one audience, requested by
a confidential client acting as the delegate. The grant is opt-in per client and
also needs a token exchange capability for the audience. The token is verified locally by the
resource server and is never accepted as an Authup access token. Its parameters,
claims, setup and errors are described in [Token Exchange](../user/token-exchange.md).

## Forward auth for a reverse proxy

`GET /forward-auth` lets a reverse proxy ask, per request, whether the TLS client
certificate of the caller belongs to an active client and, optionally, whether
that client holds a permission.
It is not part of OAuth2 and issues no token. It is off by default:
`FORWARD_AUTH_ENABLED=true` turns it on and requires a `CERTIFICATE_SOURCE`.

| Query parameter | Meaning |
|---|---|
| `permission` | Optional. The name of a global permission the client must hold. Without it, every active client the certificate identifies is admitted. |
| `realm` | Id or name of the realm whose clients and trust anchors count. Default: `master`. |

The proxy sets both parameters and the certificate header. A client counts when
it is active, has `authMethod: tls` and is recognised by the certificate under
the same [rules](../user/client-certificates.md) as at the token endpoint:
through one of its certificate identities (subject, DNS name or URI), or, without
any identity, through its own URI `urn:authup:client:<client-uuid>` below any
trusted CA of the realm. Here the caller names no client, so a certificate that
fits two clients of the realm proves neither, and one over the limits for
alternative names proves none. The `Authorization` header and cookies are not
looked at.

When `permission` is given, it must exist and be granted to the client, directly
or through a role, and its policies must allow the request. A permission whose
policy needs data this request does not have (attributes of a record, for
example) is refused. Name a permission when the API behind the proxy does not
check access itself. Leave it out when the API decides on its own, from
`X-Authup-Subject`.

Two rules deserve attention. A permission without any policy is open to everyone
elsewhere in Authup; here it needs a grant. A condition (policy) on a grant is
checked only when the permission itself has `system.default`, so bind that
policy. The realm reach of a grant is not applied, since an API behind a proxy
belongs to no realm: a grant with the reach `none` admits as well.

| Status | Meaning |
|---|---|
| `204` | Admitted. `X-Authup-Subject` holds the client id, `X-Authup-Subject-Name` the client name. |
| `400` | A parameter is empty or given more than once, or is neither `permission` nor `realm`. |
| `401` | No certificate, a malformed header, an unknown realm, or no active client for the certificate. |
| `403` | The named permission does not exist or is not granted to the client. |
| `404` | The endpoint is off. |
| `405` | The proxy sent another method than `GET` or `HEAD`. |

A refusal does not tell the caller why. For `401` and `403` the server log does:
one `warn` line with the reason and the client, or the subject and the SHA-256
thumbprint of the certificate. A `400` or `405` is not logged. The subject is
`none` for a certificate without one. The thumbprint has the base64url form of
`x5t#S256`, which this command prints:

```shell
openssl x509 -in client.crt -outform DER | openssl dgst -sha256 -binary \
    | openssl base64 | tr '+/' '-_' | tr -d '='
```

Requests beyond the rate limit are answered `429` and not logged.

The result itself is not cached. Trust anchors and certificate identities are
read from the database every time, so a change applies to the next request. The
client, its grants and the permission come from the read cache: a deactivated or
deleted client or a removed grant applies to the next request with one API
process or with Redis. Several processes
[without Redis](../deployment/configuration-server-core-redis.md) can answer
from older data for up to 60 seconds. A known client spends the rate limit
budget of clients, everything else the anonymous budget of its address.

See the [NGINX](../deployment/nginx.md#protect-an-api-with-client-certificates)
guide for a complete configuration.

## Token Size

An access token carries the role names of its subject, so its length grows with
the number of roles. `POST /token/introspect` and `POST /token/revoke`, on the
root and the `/realms/<realm>` routes, accept a `token` parameter of up to
16,384 characters, which is Node's default limit for HTTP headers. A token
longer than that cannot be sent as a bearer, so it counts as invalid:
introspection answers `{ "active": false }` and revocation answers `200` without
revoking anything. A reverse proxy can lower the usable size for a bearer (nginx
allows 8 KB per header line by default).
