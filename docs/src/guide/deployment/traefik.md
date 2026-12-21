# Traefik

Traefik can terminate TLS, request a client certificate, and forward the
handshake certificate to Authup. Authup then owns realm-specific chain and
client-identity validation.

This example uses Traefik's native `passTLSClientCert.pem` output and Authup's
`forwarded` source:

```dotenv
CERTIFICATE_SOURCE=forwarded
MTLS_PUBLIC_URL=https://mtls.auth.example.com
```

```yaml
# Traefik dynamic configuration
http:
  routers:
    authup-mtls:
      rule: Host(`mtls.auth.example.com`)
      service: authup
      middlewares:
        - drop-client-certificate-header
        - authup-client-certificate
      tls:
        options: authup-client-certificate

  middlewares:
    # Must stand before passTLSClientCert, which writes the header only when
    # the handshake carried a certificate and otherwise passes on what the
    # caller sent.
    drop-client-certificate-header:
      headers:
        customRequestHeaders:
          X-Forwarded-Tls-Client-Cert: ""

    authup-client-certificate:
      passTLSClientCert:
        pem: true

  services:
    authup:
      loadBalancer:
        servers:
          - url: http://authup:3000

tls:
  options:
    authup-client-certificate:
      clientAuth:
        # Request a certificate without making Traefik's CA store the
        # authorization source. Authup validates TLS-authentication chains
        # against the client's realm trust anchors.
        clientAuthType: RequestClientCert
```

Use `RequireAnyClientCert` on a dedicated router if every request through that
hostname must carry a certificate. `RequestClientCert` is useful when the same
host must also accept ordinary secret/public OAuth clients; Authup still fails
closed when a particular client or token requires certificate evidence.

The middleware writes the certificate as base64 without PEM markers to
`X-Forwarded-Tls-Client-Cert`, and only when the handshake carried one. A
request without a certificate keeps the header its caller sent, unless the
entrypoint removed it: Traefik strips forwarded headers by default, but not
with `forwardedHeaders.insecure` or for a caller inside
`forwardedHeaders.trustedIPs`. A certificate is public, so a caller who can
send the header can name any client. Hence the `drop-client-certificate-header`
middleware above: put it on every router that reaches Authup, the ones without
`passTLSClientCert` included. Do not expose the Authup backend service outside
the private container/Kubernetes network.

::: tip Intermediate certificates

Traefik forwards every certificate the caller sent in the handshake, the leaf
first. With an intermediate CA, let the caller send its certificate followed by
the intermediate, and add the root as trust anchor. A caller that sends only
its leaf needs the issuing intermediate itself as trust anchor.

:::

Traefik should request, not authorize, the certificate. Do not duplicate every
realm trust anchor into Traefik: that creates two trust stores with different
reload and realm semantics. For the complete client configuration and token
behavior, see [OAuth Client Certificates](../user/client-certificates.md).

## Protect an API with client certificates

Authup can decide per request whether a client certificate may reach an API,
see [GET /forward-auth](../development/api-oauth2.md#forward-auth-for-a-reverse-proxy).
Enable the endpoint in Authup, next to the settings above:

```dotenv
CERTIFICATE_SOURCE=forwarded
FORWARD_AUTH_ENABLED=true
TRUST_PROXY=1
```

The trust anchor, the client and the permission are set up as described for
[NGINX](./nginx.md#protect-an-api-with-client-certificates). This configuration
serves an API under `/api/`, with `/api/status` open to everyone:

```yaml
# Traefik dynamic configuration
http:
  routers:
    api:
      rule: Host(`api.example.com`) && PathPrefix(`/api/`)
      service: api
      middlewares:
        - drop-client-certificate-header
        - client-certificate
        - data-import
      tls:
        options: client-certificate

    api-status:
      rule: Host(`api.example.com`) && Path(`/api/status`)
      # Above the length of the other rule, which is its default priority.
      priority: 1000
      service: api
      middlewares:
        - drop-identity-headers
      tls:
        options: client-certificate

  middlewares:
    # Must stand first: passTLSClientCert writes the header only when the
    # handshake carried a certificate, so the one a caller sent is removed here.
    drop-client-certificate-header:
      headers:
        customRequestHeaders:
          X-Forwarded-Tls-Client-Cert: ""

    # Must stand before the check: it writes the header the check reads.
    client-certificate:
      passTLSClientCert:
        pem: true

    data-import:
      forwardAuth:
        address: http://authup:3000/forward-auth?permission=data_import
        # The caller's Authorization and Cookie are not for Authup.
        authRequestHeaders:
          - X-Forwarded-Tls-Client-Cert
        authResponseHeaders:
          - X-Authup-Subject
          - X-Authup-Subject-Name

    drop-identity-headers:
      headers:
        customRequestHeaders:
          X-Authup-Subject: ""
          X-Authup-Subject-Name: ""

  services:
    api:
      loadBalancer:
        servers:
          - url: http://api:8080

tls:
  options:
    client-certificate:
      clientAuth:
        clientAuthType: RequestClientCert
```

Tested with Traefik 2.11 and 3.8. What matters:

- **Check the whole API and list the open routes, never the reverse**
  ([why](./nginx.md#protect-an-api-with-client-certificates)). Use `Path` for an
  open route, not `PathPrefix` or a regular expression.
- **Remove the caller's `X-Forwarded-Tls-Client-Cert` before `passTLSClientCert`.**
  Without a certificate in the handshake the middleware leaves the header as
  it arrived.
- **List both headers in `authResponseHeaders`.** Traefik then replaces what the
  caller sent in them. A route without the check must drop them, as above.
- **Leave `preserveRequestMethod` off.** With it, every request except `GET` and
  `HEAD` is refused with `405`.
- **Keep the API reachable through Traefik only**, like Authup itself.

The `permission` parameter is optional, and `realm` names a realm other than
`master`.

With any other proxy, remove `Client-Cert`, `Client-Cert-Chain` and
`X-Forwarded-Tls-Client-Cert` of the caller before the check, call the endpoint
with `GET` and count only a `2xx` answer as permitted.
