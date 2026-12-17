# Nginx
To configure nginx as a reverse proxy,
we need to create a new file (e.g. `app`) in the directory `/etc/nginx/sites-enabled`.

::: warning Info
Don't forget to replace the placeholders with the actual values:
- `[DOMAIN]` Domain name (e.g. app.example.com)
- `[SERVER_CORE_PORT]`: Port of the server core application.
:::

There is one upstream. `authup start` runs the API and every console in
one process, on one listener: the auth console at `/console/auth` (the hosted
login, consent and workflow pages), the admin console at `/console/admin` and
the account console at `/console/account`. Nothing has to be routed by path.

To run the consoles as their own replica set instead, see
[Console Replicas](./console-replicas.md); that is the only shape that needs
per-path rules.

```txt
map $sent_http_content_type $expires {
    "text/html"                 epoch;
    "text/html; charset=utf-8"  epoch;
    default                     off;
}

server {
    server_name [DOMAIN];
    listen 80;

    gzip            on;
    gzip_types      text/plain application/xml text/css text/javascript application/javascript;
    gzip_min_length 1000;
    
    client_max_body_size 0;
    chunked_transfer_encoding on;

    location / {
        expires $expires;

        proxy_redirect                      off;
        proxy_set_header Host               $host;
        proxy_set_header X-Real-IP          $remote_addr;
        proxy_set_header X-Forwarded-For    $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto  $scheme;
        # Clear the client-certificate header so a public request can never
        # spoof it. Only a trusted mTLS location (see below) may set it.
        proxy_set_header X-Forwarded-Tls-Client-Cert "";
        proxy_read_timeout          2m;
        proxy_connect_timeout       2m;
        proxy_pass                          http://127.0.0.1:[SERVER_CORE_PORT];
    }
}
```

## HTTPS

Serve the public address over https only, and let the proxy send
`Strict-Transport-Security` on every response, for example with
`add_header Strict-Transport-Security "max-age=31536000" always;` in the
https `server` block. Authup does not set the header itself. The hosted login
pages keep the session tokens in cookies, which are marked `Secure` whenever
they are written on an https page; the header is what stops a browser from
contacting the host over plain http in the first place.

## Sub-path deployment

Authup can live under a path prefix of a larger site. Strip the prefix in the
proxy and tell authup its public address, so the consoles rebase their asset
URLs and links onto it:

```nginx
location /auth/ {
    rewrite ^/auth(/.*)$ $1 break;

    proxy_set_header Host               $host;
    proxy_set_header X-Real-IP          $remote_addr;
    proxy_set_header X-Forwarded-For    $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto  $scheme;
    proxy_set_header X-Forwarded-Tls-Client-Cert "";
    proxy_pass                          http://127.0.0.1:[SERVER_CORE_PORT];
}
```

```dotenv
PUBLIC_URL=https://[DOMAIN]/auth
```

The API is then reachable under the prefix, and session cookies are scoped to
it, so an application of your own on the same origin is left alone.

The consoles are reachable under the prefix as well
(`https://[DOMAIN]/auth/console/admin`), because the rule above strips it for
them exactly as it does for the API: a console's url carries the prefix, since
that is where a browser reaches it, and the mount subtracts it, since that is
what the listener sees.

::: warning Keep the console urls under the prefix

A console url may name a path of its own (`AUTH_CONSOLE_URL=https://[DOMAIN]/auth/login`),
but it has to stay under the prefix authup is published at, because the proxy
routes nothing else here. A url outside it is refused at startup, naming both
values.

:::

## Certificate

The easiest way to set up a certificate is with the help of certbot. On a Linux based system, letsencrypt can be installed with the following command.

::: tip Certificate roles

The certificate configured in this section identifies the NGINX HTTPS endpoint
to browsers and API clients. It is not an Authup client-certificate trust
anchor. See [Trust Anchors (Trusted CAs)](../user/trust-anchors.md) for the
difference and the mTLS topology.

:::

```shell
sudo apt install certbot python3-certbot-nginx
```

A certificate can be requested and installed with the following command.

```shell
sudo certbot --nginx -d [DOMAIN]
```

## TLS client certificates

The recommended topology uses a dedicated hostname that requests a client
certificate and routes to the same private Authup listener. Configure Authup:

```dotenv
CERTIFICATE_SOURCE=forwarded
MTLS_PUBLIC_URL=https://mtls.auth.example.com
```

Then add an NGINX server/location for that hostname:

```nginx
server {
    listen 443 ssl;
    server_name mtls.auth.example.com;

    ssl_certificate     /etc/letsencrypt/live/mtls.auth.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/mtls.auth.example.com/privkey.pem;

    # Ask for a certificate but leave realm-specific trust decisions to Authup.
    # This also permits self-signed certificates used only for token binding.
    ssl_verify_client optional_no_ca;

    location / {
        proxy_pass http://127.0.0.1:[SERVER_CORE_PORT];
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Always derive this value from the current TLS handshake. Never pass
        # through a public request's header value.
        proxy_set_header X-Forwarded-Tls-Client-Cert $ssl_client_escaped_cert;
    }
}
```

If ordinary OAuth clients share the same hostname, `optional_no_ca` lets them
connect without a certificate; Authup rejects only requests whose client or
token configuration requires one. A separate mTLS hostname avoids browser
certificate prompts on the normal console origin and is published through
`mtls_endpoint_aliases` when `MTLS_PUBLIC_URL` is set.

The Authup listener must remain private. Any other proxy location that reaches
it must clear the forwarding header:

```nginx
proxy_set_header X-Forwarded-Tls-Client-Cert "";
```

::: danger Native forwarded mode has no intermediate chain

`$ssl_client_escaped_cert` contains the leaf certificate only. With
`CERTIFICATE_SOURCE=forwarded`, a client using `authMethod: tls` must have a
leaf signed directly by an enabled trust anchor in its realm.

For a root → intermediate → leaf PKI, use an ingress that emits RFC 9440
`Client-Cert` and `Client-Cert-Chain` and select
`CERTIFICATE_SOURCE=standard`.

:::

NGINX requests and attests the handshake certificate; Authup validates TLS
client-authentication chains against its live realm trust anchors. Do not copy
those realm trust anchors into a second authorization CA store in NGINX. See
[OAuth Client Certificates](../user/client-certificates.md) for client URI-SAN
and token-binding requirements.

## Protect an API with client certificates

NGINX can ask Authup on every request whether the TLS client certificate of the
caller belongs to an active client, and whether that client holds a permission.
The API behind it needs no change, and the caller no token. Turn the endpoint on:

```dotenv
CERTIFICATE_SOURCE=forwarded
FORWARD_AUTH_ENABLED=true
TRUST_PROXY=1
```

In Authup, create a [trust anchor](../user/trust-anchors.md) for the CA, a
client with the authentication method `TLS certificate` and a
[certificate identity](../user/client-certificates.md#certificate-identities-a-ca-and-a-name)
(not needed when the certificate contains the client's own URI). Then create a
global permission (`data_import` below) and assign it to the client or to a role
of the client.

The trust anchor, the client and its certificate identity must be in the realm
`master`. To use another realm, name it in the `proxy_pass` line of the internal
location below:

```nginx
proxy_pass http://127.0.0.1:[SERVER_CORE_PORT]/forward-auth?permission=data_import&realm=partners;
```

The `permission` parameter is optional. Keep it when the API does not check
access itself: the client must then hold that permission. Without it, **every**
active client the certificate identifies is admitted, whatever it was created
for. That suits an API that decides on its own, from the client id in
`X-Authup-Subject`.

The block below serves one API under `/api/` and Authup under `/auth/`. The whole
API needs the permission, except the one route listed as open, `/api/status`:

```nginx
server {
    listen 443 ssl;
    server_name api.example.com;

    ssl_certificate     /etc/nginx/certs/api.example.com.crt;
    ssl_certificate_key /etc/nginx/certs/api.example.com.key;

    # Authup decides which certificate is trusted.
    ssl_verify_client      optional_no_ca;
    # Tells callers which CAs to pick a certificate from. It grants nothing.
    ssl_client_certificate /etc/nginx/certs/client-ca-hints.pem;
    ssl_verify_depth       3;

    # NGINX refuses a request body over 1 MB by default.
    client_max_body_size 0;

    location = /_authup/data-import {
        internal;

        proxy_pass http://127.0.0.1:[SERVER_CORE_PORT]/forward-auth?permission=data_import;
        proxy_pass_request_body off;
        proxy_set_header Content-Length "";
        proxy_set_header Authorization "";
        proxy_set_header Cookie "";
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Tls-Client-Cert $ssl_client_escaped_cert;
    }

    # The default: everything below /api/ is checked.
    location /api/ {
        auth_request     /_authup/data-import;
        auth_request_set $authup_subject $upstream_http_x_authup_subject;
        auth_request_set $authup_subject_name $upstream_http_x_authup_subject_name;

        # Always set, so a caller cannot send these itself.
        proxy_set_header X-Authup-Subject $authup_subject;
        proxy_set_header X-Authup-Subject-Name $authup_subject_name;
        proxy_set_header X-Forwarded-Tls-Client-Cert "";

        proxy_pass http://127.0.0.1:[API_PORT]/;
    }

    # The exception: one open route, by its exact path.
    location = /api/status {
        proxy_set_header X-Authup-Subject "";
        proxy_set_header X-Authup-Subject-Name "";
        proxy_set_header X-Forwarded-Tls-Client-Cert "";
        proxy_set_header X-Original-URL "";
        proxy_set_header X-Rewrite-URL "";

        proxy_pass http://127.0.0.1:[API_PORT]/status;
    }

    location /auth/ {
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Tls-Client-Cert "";
        proxy_pass http://127.0.0.1:[SERVER_CORE_PORT]/;
    }
}
```

A permitted caller reaches the API. A caller without a certificate, or with one
Authup does not know, gets `401`, and a known client without the permission
`403`. NGINX itself answers an expired certificate with `400`. Any other answer
of Authup (a wrong `permission` parameter, the endpoint turned off, a failing
database) and an unreachable Authup refuse the request with `500`.

::: danger Protect by default, open by exception

If only a part of an API needs the check, still protect all of it and list the
open routes. Never do it the other way round, with a location for the protected
part and an open one for the rest. NGINX and the API do not read a path alike:
the API may ignore the case, drop `;a=b` or a trailing space, decode a second
time or accept a line break (`%0A`). A spelling that misses the protected
location but still reaches the same route of the API is then served unchecked.
With the block above such a spelling misses the open route instead, and is
checked.

Name an open route by its exact path (`location =`). A prefix such as
`location /api/public/` also passes on `/api/public/..;/import`, which some
servers read as `/import`. A narrower location that asks for another permission
has the same limit: a spelling that misses it needs only the permission of
`/api/`.

Some API frameworks take the path from `X-Original-URL` or `X-Rewrite-URL`
instead of the request line, so clear both on every open route.

:::

Every other rule matters as well:

- **Clear `X-Forwarded-Tls-Client-Cert` on every other route to Authup**, on
  every listener, plain HTTP included. A route that passes the header on lets a
  caller present any certificate without its private key. The Authup port itself
  must not be reachable from outside.
- **Repeat the headers per location.** A `proxy_set_header` in a location drops
  all the ones set on the server level, the clearing one included.
- **Clear `Authorization` and `Cookie` on the subrequest.** They are meant for
  your API, and Authup decides by the certificate alone. A refused request that
  carries an `Authorization` header also counts as a failed authentication:
  after 300 a minute Authup answers every request of that address with `429`,
  those of known clients included.
- **Set `X-Forwarded-For` and `TRUST_PROXY`.** Refused callers then count
  against the anonymous rate limit of their own address, which also bounds the
  lines they cause in the log. Otherwise all of them share one limit.
- **List the root next to an intermediate in `ssl_client_certificate`.** With the
  intermediate alone NGINX answers `400` to a certificate it issued.
- **The CA of the certificate must be the trust anchor itself**, also when it is
  an intermediate: NGINX forwards the leaf only (see above).

In production Authup logs the refused calls only. To see which client made a
permitted one, add `$authup_subject_name` to the `log_format` of the API's access
log.

The endpoint is described in
[OAuth2](../development/api-oauth2.md#forward-auth-for-a-reverse-proxy).
