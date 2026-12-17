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
        - authup-client-certificate
      tls:
        options: authup-client-certificate

  middlewares:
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

The middleware writes the URL-escaped PEM leaf to
`X-Forwarded-Tls-Client-Cert`. Do not expose the Authup backend service outside
the private container/Kubernetes network, and ensure no second route reaches
it while preserving a caller-supplied certificate header.

::: danger Native forwarded mode has no intermediate chain

Traefik's PEM option forwards the leaf certificate, not the complete chain.
With `CERTIFICATE_SOURCE=forwarded`, an `authMethod: tls` leaf must be signed
directly by an enabled trust anchor in the client's realm.

If your PKI issues through intermediates, use a gateway that emits RFC 9440
`Client-Cert` plus `Client-Cert-Chain` and configure
`CERTIFICATE_SOURCE=standard`.

:::

Traefik should request, not authorize, the certificate. Do not duplicate every
realm trust anchor into Traefik: that creates two trust stores with different
reload and realm semantics. For the complete client configuration and token
behavior, see [OAuth Client Certificates](../user/client-certificates.md).

## Protect an API with client certificates

Authup can decide per request whether a client certificate may reach an API,
see [GET /forward-auth](../development/api-oauth2.md#forward-auth-for-a-reverse-proxy).
Traefik's `forwardAuth` middleware can call that endpoint, but the certificate
does not arrive in a form Authup reads: Traefik 3 writes the bare base64
certificate into `X-Forwarded-Tls-Client-Cert`, without the PEM markers
(tested with 3.8). Authup treats that header as malformed and refuses every
request with `401`. Use [NGINX](./nginx.md#protect-an-api-with-client-certificates)
in front of such an API, or a gateway that emits the RFC 9440 `Client-Cert`
header with `CERTIFICATE_SOURCE=standard`.

With any other proxy:

- remove `Client-Cert`, `Client-Cert-Chain` and `X-Forwarded-Tls-Client-Cert`
  of the caller before the check;
- call the endpoint with `GET`. With Traefik's `preserveRequestMethod` every
  request except `GET` and `HEAD` is refused with `405`;
- count only a `2xx` answer as permitted;
- check the whole API and list the open routes, never the reverse
  ([why](./nginx.md#protect-an-api-with-client-certificates)).
