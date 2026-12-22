# Configuration

The API configuration is read from the `core` section of `authup.yml` (or of
`authup.{json,js,ts,...}`; see the [configuration introduction](./configuration) for
the file lookup and the `--configDirectory`/`--configFile` CLI flags).

Most options can also be provided as environment variables (shown in the `.env` tab below).
**An environment variable always overrides the file value** for the same option.
A few options are file-only and have no environment variable: they are marked as such.

Not every option below sits under `core`. `env`, `host`, `rootPath`,
`publicUrl`, `internalUrl` and `trustedOrigins` are top-level, the two theme options are
`theme.directoryPath` and `theme.fragmentsEnabled`, and the console options are
`adminConsole.*`, `accountConsole.*` and `authConsole.*`. The
`authup.yml` tab shows each one at its place.

`host` appears at both levels on purpose, and they are not alternatives. The
top-level one (env `HOST`) is the deployment-wide bind address every listener
inherits, so one line binds the API and all three console services; `core.host`
overrides it for the API listener alone and is what the sample below sets.
`port` has no top-level counterpart, because several listeners cannot share one.

Of those, server-core itself reads only `enabled` and `url` per console: `enabled`
gates the console's two sign-in routes, `url` is where it sends the browser. The rest
of a console's section, and the whole `theme` section, are read by the **console
service** that serves the console, so setting them on an API-only process
(`authup start core`) does nothing. See [Console Replicas](./console-replicas.md) for the
full per-console option list.

::: danger Security
The admin password and the `system` client secret both default to `start123`.
Set your own values (`userAdminPassword` / `clientSystemSecret`, or the
`USER_ADMIN_PASSWORD` / `CLIENT_SYSTEM_SECRET` environment variables) before
deploying to production: the examples below carry placeholders, never copy a
credential out of documentation. The admin password is applied only when the
admin user is created: to change it on an existing deployment, also set
`userAdminPasswordReset` (`USER_ADMIN_PASSWORD_RESET=true`). A production
process configured with the default admin password logs a warning on startup.
:::

For MFA enforcement behavior and its federated-login, password-grant, feature-toggle,
and cache-availability boundaries, see [Multi-factor authentication](./configuration-server-core-mfa.md).

The infrastructure connections are documented on their own pages:
[Database](./configuration-server-core-database) (`db`),
[Redis](./configuration-server-core-redis) (`redis`) and
[SMTP](./configuration-server-core-smtp) (`smtp`).

::: code-group

```typescript [authup.ts]

export default {
    /**
     * Application environment (e.g., 'production').
     * env: NODE_ENV
     * default: development
     */
    env: 'production',

    /**
     * Base path for resolving relative paths (e.g. a relative
     * logDirectoryPath). File-only (no environment variable).
     * default: process working directory
     */
    rootPath: '/opt/authup',

    /**
     * API base URL.
     * May include a path prefix (e.g. https://example.com/auth) when the
     * server runs behind a reverse proxy that strips the prefix. Asset
     * URLs and links of the served consoles are rebased onto it
     * automatically.
     * env: PUBLIC_URL
     * default: derived from host & port (http://localhost:3000)
     * (a wildcard bind address renders as localhost)
     */
    publicUrl: 'http://localhost:3000',

    /**
     * API base URL for calls made from INSIDE the deployment, e.g. a
     * cluster service address.
     * `publicUrl` is where a browser reaches authup, and nothing
     * guarantees that address resolves from inside: a container
     * published on another port, an ingress hostname that only exists
     * outside, a TLS terminator a self-call would have to trust. The
     * hosted auth pages render server-side (they read /authorize/info
     * and /), so those calls take this address instead.
     * Nothing derived from it reaches a browser: publicUrl stays the
     * issuer, the cookie scope and the API address the served consoles
     * hand their pages.
     * A path is allowed and means what it means on publicUrl: the
     * address may name an internal proxy that strips a prefix.
     * `authup start` overrides it with its own listen address unless
     * the document names a DIFFERENT address, since there the API is
     * that very process. Setting it equal to publicUrl therefore
     * changes nothing: it names no inside address, and reaching
     * yourself through your own ingress is what this key exists to
     * avoid. Run the console as its own service to control that hop.
     * env: INTERNAL_URL
     * default: publicUrl
     */
    internalUrl: 'http://authup:3000',

    /**
     * Additional trusted origins. Entries are http(s) origins
     * (e.g. https://app.example.com; other protocols are rejected) or
     * bare hosts (e.g. hub.local, hub.local:8080); a bare host expands
     * to both its http and https origin; pass a full origin to
     * restrict to one scheme.
     * Each origin is added to the redirect-URI allowlist of the per-realm
     * public system clients (as `<origin>/**`).
     * The origin of `publicUrl` is always trusted implicitly.
     * A host may carry a `*` (e.g. https://*.example.com), which matches
     * any host ending in `.example.com`. The wildcard never crosses a `/`,
     * so it cannot reach past the host, and a non-default port has to be
     * written out (https://*.example.com:8443).
     *
     * Security: the system clients are built-in with global scope, so any
     * allowlisted origin can complete a login and obtain a full-permission
     * token: only add origins you control. A wildcard host trusts every
     * subdomain, so use one only where you control the whole domain.
     * The consoles authup serves need no entry: they are on the
     * publicUrl origin. In non-production, a console's standalone vite dev
     * server origin (http://localhost:5173) is seeded automatically.
     * env: TRUSTED_ORIGINS (comma-separated)
     * default: []
     */
    trustedOrigins: ['https://app.example.com'],

    /**
     * Seconds every listener (the API and each console service) keeps
     * serving after SIGTERM or SIGINT while `GET /readyz` answers 503, so a
     * load balancer can stop routing to the process before it closes. Zero
     * closes at once.
     * env: SHUTDOWN_DELAY
     * default: 0
     */
    shutdownDelay: 0,

    theme: {
        /**
         * EXPERIMENTAL (may change in a minor release; see the Theming guide).
         * Directory holding the operator theme applied to the served consoles.
         * Read by the console services, not by server-core: in a split
         * deployment it must be mounted into the console containers.
         * Relative paths are resolved against rootPath. Empty disables theming.
         * See the Theming guide.
         * env: THEME_DIRECTORY_PATH
         * default: '' (disabled)
         */
        directoryPath: '/etc/authup/theme',

        /**
         * EXPERIMENTAL, alongside directoryPath.
         * Read fragments/head.html from the theme directory and splice it
         * into the head of every served console. Raw, unsanitized markup on
         * the identity provider origin, so it is opt-in.
         * env: THEME_FRAGMENTS_ENABLED
         * default: false
         */
        fragmentsEnabled: false,
    },

    adminConsole: {
        /**
         * Where the admin console is published. server-core sends the browser
         * there once a sign-in is complete; the console service rebases its
         * asset URLs and links onto it. Only the path may differ from
         * publicUrl, never the origin. `port` and `host` (the console's own
         * listener, used by `authup start console`) are documented in the
         * Console Replicas guide.
         * env: ADMIN_CONSOLE_URL
         * default: '' (derived: <publicUrl>/console/admin)
         */
        url: '',

        /**
         * Serve the admin console at `<publicUrl>/console/admin` (realms, clients,
         * users, roles, permissions, policies, keys, sessions, events).
         * Disable it to administer the instance through the API alone.
         * env: ADMIN_CONSOLE_ENABLED
         * default: true
         */
        enabled: true,

        /**
         * Send the console page with a content security policy admitting its
         * own scripts plus the injected config script (by hash), and requests
         * to its own and the API origin. Off, only framing is denied. Never
         * sent while theme.fragmentsEnabled is on.
         * env: ADMIN_CONSOLE_CSP_ENABLED
         * default: true
         */
        cspEnabled: true,

        /**
         * EXPERIMENTAL. Package directory replacing the served admin console. It
         * points at a directory holding the built dist/. Empty resolves the
         * packaged console from node_modules. See the Theming guide.
         * A source checkout there is served from source with hot module
         * replacement by `authup dev` instead (also EXPERIMENTAL; see the
         * Quick Start guide).
         * env: ADMIN_CONSOLE_PATH
         * default: ''
         */
        path: '',
    },

    accountConsole: {
        /**
         * Where the account console is published, same rules as
         * adminConsole.url above.
         * env: ACCOUNT_CONSOLE_URL
         * default: '' (derived: <publicUrl>/console/account)
         */
        url: '',

        /**
         * Serve the account self-service surface at `<publicUrl>/console/account`
         * (profile, password, authenticators, sessions, applications).
         * Disable it when you run your own self-service portal.
         * env: ACCOUNT_CONSOLE_ENABLED
         * default: true
         */
        enabled: true,

        /**
         * Send the console page with a content security policy admitting its
         * own scripts plus the injected config script (by hash), and requests
         * to its own and the API origin. Off, only framing is denied. Never
         * sent while theme.fragmentsEnabled is on.
         * env: ACCOUNT_CONSOLE_CSP_ENABLED
         * default: true
         */
        cspEnabled: true,

        /**
         * EXPERIMENTAL. Package directory replacing the served account console. It
         * points at a directory holding the built dist/. Empty resolves the
         * packaged console from node_modules. See the Theming guide.
         * A source checkout there is served from source with hot module
         * replacement by `authup dev` instead (also EXPERIMENTAL; see the
         * Quick Start guide).
         * env: ACCOUNT_CONSOLE_PATH
         * default: ''
         */
        path: '',
    },

    authConsole: {
        /**
         * Where the hosted login, consent and workflow pages are published.
         * The six page GETs on this server redirect there, carrying the
         * request's own query. Same rules as adminConsole.url above; there is
         * no `enabled`, because those pages are the issuance surface.
         * env: AUTH_CONSOLE_URL
         * default: '' (derived: <publicUrl>/console/auth)
         */
        url: '',

        /**
         * EXPERIMENTAL. Package directory replacing the served auth console. It
         * points at a directory holding the built dist/. Empty resolves the
         * packaged console from node_modules. See the Theming guide.
         * A source checkout there is served from source with hot module
         * replacement by `authup dev` instead (also EXPERIMENTAL; see the
         * Quick Start guide).
         * env: AUTH_CONSOLE_PATH
         * default: ''
         */
        path: '',
    },

    core: {
        /**
         * Directory the production log files are written to. This is the one
         * directory the process writes to. Relative paths are resolved
         * against rootPath. The SQLite database is NOT placed here - its path
         * comes from the database configuration (db.database / DB_DATABASE).
         * env: LOG_DIRECTORY_PATH
         * default: logs
         */
        logDirectoryPath: 'logs',

        /**
         * Directory file-based provisioning is read from. Operator-authored
         * input, read-only to the process, so it belongs next to the
         * configuration file rather than in the log directory. Relative paths
         * are resolved against rootPath.
         * env: PROVISIONING_DIRECTORY_PATH
         * default: provisioning
         */
        provisioningDirectoryPath: 'provisioning',

        /**
         * Modules registering custom policy types: a path (starting with `.`
         * or `/`, resolved against rootPath) or a package name. The code
         * runs in the server process. See "Custom Policy Types".
         * env: POLICY_TYPES (comma-separated)
         * default: []
         */
        policyTypes: [],

        /**
         * AuthZEN 1.0 policy decision points a `remote` policy may ask,
         * keyed by the name the policy refers to. Each entry is
         * { url, timeout?, auth?, cacheTtl? }, auth being a bearer
         * token or an OAuth2 grant (client credentials or password). See "Custom Policy Types".
         * env: POLICY_ENDPOINTS (the same map as a JSON document)
         * default: {}
         */
        policyEndpoints: {},

        /**
         * Enable logging. File-only (no environment variable).
         * default: true
         */
        logger: true,

        worker: {
            /**
             * Run the worker (the background cron sweeps) in this process.
             * Under the default mode the API runs it alongside itself; set
             * false on API replicas when a dedicated
             * `authup start worker` process runs it. Worker mode
             * refuses to start when this is false. Set it false only once
             * such a process exists: with it false everywhere, nothing
             * sweeps. See the Worker guide.
             * env: WORKER_ENABLED
             * default: true
             */
            enabled: true,

            /**
             * The port of the worker's health listener in worker mode
             * (`authup start worker`). 0 means unset: it inherits `port`.
             * Set it only when the worker shares a host with another role;
             * the image healthcheck and `authup healthcheck` probe `/readyz` on `port`.
             * env: WORKER_PORT
             * default: 0
             */
            port: 0,
        },

        /**
         * Apply pending schema migrations at startup. When false, startup runs
         * no DDL: it verifies that no migration is pending and fails loud
         * otherwise, so a replica never races a sibling for the same DDL. Run
         * `authup migration run` as a separate step instead; that command
         * is unaffected by this option. Ignored on SQLite, which ships no
         * migrations and always synchronizes its schema. See the Worker guide.
         * env: MIGRATION_ENABLED
         * default: true
         */
        migrationEnabled: true,

        /**
         * Application port number.
         * env: PORT
         * default: 3000
         */
        port: 3000,

        /**
         * Address the HTTP server binds to. Has no environment variable of
         * its own: HOST sets the top-level `host`, which this listener and
         * every console listener inherit unless they name their own.
         * default: the top-level host (0.0.0.0, all interfaces)
         */
        host: '0.0.0.0',

        /**
         * Optional public base URL whose proxy requests TLS client certificates.
         * Published in OpenID discovery as RFC 8705 mtls_endpoint_aliases.
         * Requires certificateSource to be enabled.
         * env: MTLS_PUBLIC_URL
         * default: null
         */
        mtlsPublicUrl: 'https://mtls.example.com',

        /**
         * Trusted-proxy certificate header contract:
         * - disabled: ignore certificate headers (default)
         * - standard: RFC 9440 Client-Cert / Client-Cert-Chain
         * - forwarded: X-Forwarded-Tls-Client-Cert as NGINX or Traefik writes it
         *
         * Enabling this requires a private backend listener and a proxy that
         * removes/overwrites public certificate headers on every request.
         * env: CERTIFICATE_SOURCE
         * default: disabled
         */
        certificateSource: 'forwarded',

        /**
         * Serve GET /forward-auth, through which a reverse proxy asks whether
         * the TLS client certificate of a request belongs to an active client,
         * and whether that client holds a permission the proxy names. It checks
         * client certificates only, no tokens. Answers 404 while it is off.
         * Requires certificateSource to be enabled.
         * env: FORWARD_AUTH_ENABLED
         * default: false
         */
        forwardAuthEnabled: false,

        /**
         * Which upstream proxies to trust when deriving the client IP from
         * X-Forwarded-For: true trusts every hop, false trusts none (the
         * socket peer address is used), a number trusts that many hops, and
         * a string / list is an allowlist of proxy IPs, CIDRs, or the
         * presets loopback, linklocal, uniquelocal.
         *
         * Security: with `true` (the default), a DIRECT client can spoof
         * its IP via X-Forwarded-For: login-throttle keys, audit events,
         * the access log, and the session inventory then record the forged
         * value. The rate limiter keys on the same address, so such a
         * client can also spread its requests over many keys, and behind a
         * same-host proxy a forwarded 127.0.0.1 is treated as the
         * deployment's own traffic and not counted at all. Pin the actual
         * proxy (e.g. 1, or loopback for a same-host proxy) when the
         * listener is reachable without a proxy or exact attribution
         * matters. String forms are canonicalized: "1" means
         * one trusted hop (never trust-all), "true"/"false" parse as
         * booleans, anything else is a comma-separated allowlist. Allowlist
         * entries are trimmed and lowercased, so " LOOPBACK " is accepted;
         * a hop count outside the safe integer range is rejected at boot.
         * env: TRUST_PROXY
         * default: true
         */
        trustProxy: 1,

        // ----------------------------------------------------

        /**
         * Built-in HTTP middlewares. Each accepts a boolean or an options
         * object (options objects require the js/ts file variant), except
         * middlewareSwagger, which is boolean-only.
         * File-only (no environment variables).
         * default: true (each)
         */
        middlewareBody: true,       // request body parsing; caps json and
                                    // url-encoded bodies at 10mb, measured
                                    // after decompression. An options object
                                    // is applied per parser on top of that:
                                    // both stay on at 10mb unless it sets one
                                    // to false or names its own `limit`
                                    // ({ json: { limit: '20mb' } }).
        middlewareCookie: true,     // cookie parsing
        middlewareCors: true,       // CORS (reflects any origin by default;
                                    // pass options for an explicit allowlist)
        middlewarePrometheus: true, // /metrics endpoint
        middlewareQuery: true,      // query-string parsing
        middlewareRateLimit: true,  // rate limiting in two stages: each
                                    // source address may cause 300 failed
                                    // authentications a minute before
                                    // authentication (a wrong password,
                                    // client secret or forged token; an
                                    // expired token is not one); afterwards a request
                                    // counts against its identity or,
                                    // anonymous, its address, within the
                                    // three budgets below. Options configure
                                    // the second stage; a numeric `max`
                                    // there replaces all three budgets.
        middlewareSwagger: true,    // /docs endpoint

        /**
         * Requests per minute an anonymous request may make, counted per
         * source address. A sign-in is anonymous until it succeeds, so raise
         * this when many users share one address (a hospital or an office
         * behind one NAT); the user and client budgets stay as they are.
         * env: RATE_LIMIT_ANONYMOUS_MAX
         * default: 1200
         */
        rateLimitAnonymousMax: 1200,

        /**
         * Requests per minute an authenticated user may make, per user.
         * env: RATE_LIMIT_USER_MAX
         * default: 15000
         */
        rateLimitUserMax: 15000,

        /**
         * Requests per minute an authenticated client may make, per client.
         * env: RATE_LIMIT_CLIENT_MAX
         * default: 300000
         */
        rateLimitClientMax: 300000,

        // ----------------------------------------------------

        /**
         * Refresh token validity in seconds (default: 259,200s / 3 days).
         * env: TOKEN_REFRESH_MAX_AGE
         * default: 259_200
         */
        tokenRefreshMaxAge: 259_200,

        /**
         * Access token validity in seconds (default: 900s / 15 minutes).
         * env: TOKEN_ACCESS_MAX_AGE
         * default: 900
         */
        tokenAccessMaxAge: 900,

        /**
         * Grace period (seconds) during which a just-rotated refresh token is
         * still accepted, minting new chain-linked tokens instead of triggering
         * replay detection. Absorbs multi-tab / mobile refresh races. A few
         * seconds (e.g. 10) suit apps whose clients refresh outside one
         * browser lock: apps sharing a session across subdomains, or
         * browsers without the Web Locks API.
         * env: TOKEN_REFRESH_GRACE_PERIOD
         * default: 0 (strict: first-use-wins)
         */
        tokenRefreshGracePeriod: 0,

        /**
         * Max age (seconds) of the authentication that a `prompt=login` / `max_age`
         * authorize request accepts before forcing re-authentication. Judged against
         * the session's creation time (a stateless approximation).
         * env: PROMPT_LOGIN_MAX_AGE
         * default: 60
         */
        promptLoginMaxAge: 60,

        /**
         * Seconds past its expiry an (expired) id_token_hint presented at the
         * RP-initiated logout endpoint (/logout) is still accepted for a
         * server-side session revoke. Bounds how long a leaked id_token stays a
         * replayable remote logout; beyond the window the click-gated confirm
         * page still works.
         * env: END_SESSION_HINT_GRACE_PERIOD
         * default: 0 (unbounded: spec/Keycloak parity)
         */
        endSessionHintGracePeriod: 0,

        // ----------------------------------------------------

        /**
         * Enable user registration?
         * env: REGISTRATION_ENABLED
         * default: false
         */
        registrationEnabled: false,

        /**
         * Require email verification for registration or login?
         * env: EMAIL_VERIFICATION_ENABLED
         * default: false
         */
        emailVerificationEnabled: false,

        /**
         * Allow password reset via email?
         * env: PASSWORD_RECOVERY_ENABLED
         * default: false
         */
        passwordRecoveryEnabled: false,

        /**
         * Minimum length for user-chosen passwords (user create/update,
         * registration, password reset). The maximum is fixed at 512.
         * env: PASSWORD_MIN_LENGTH
         * default: 10
         */
        passwordMinLength: 10,

        /**
         * Persist security events (login, loginFailed, authorize,
         * logout, refresh replay, ...) to the auth_events table. The
         * admin console's dashboard counts these rows; with the log off
         * it shows a notice instead.
         * env: EVENT_LOG_ENABLED
         * default: true
         */
        eventLogEnabled: true,

        /**
         * Retention for persisted security events in days. Raise it for
         * longer compliance windows; 0 = keep forever.
         * env: EVENT_LOG_RETENTION_DAYS
         * default: 90
         */
        eventLogRetentionDays: 90,

        /**
         * Additionally mirror every entity create/update/delete into the
         * auth_events table (scope: entity). Only effective while
         * eventLogEnabled is true.
         * env: EVENT_LOG_ENTITY_ENABLED
         * default: true
         */
        eventLogEntityEnabled: true,

        /**
         * Retention for entity create/update/delete events in days:
         * deliberately short so entity churn self-prunes. 0 = keep forever.
         * env: EVENT_LOG_ENTITY_RETENTION_DAYS
         * default: 7
         */
        eventLogEntityRetentionDays: 7,

        /**
         * Seconds an entity change is withheld from the event feed
         * (GET /events/@feed) after it was recorded, so a consumer's cursor
         * never passes a change whose transaction has not committed yet.
         * Must exceed the longest write transaction plus the maximum clock
         * skew between replicas, with a margin.
         * env: EVENT_LOG_FEED_SETTLE_SECONDS
         * default: 10
         */
        eventLogFeedSettleSeconds: 10,

        /**
         * Retention for the daily event rollups (auth_event_aggregates) in
         * days. They hold counts only and back the day and month event
         * statistics, so they may outlive the events. 0 = keep forever.
         * env: EVENT_LOG_AGGREGATE_RETENTION_DAYS
         * default: 0
         */
        eventLogAggregateRetentionDays: 0,

        /**
         * Throttle failed logins per (identifier, ip) pair by counting recent
         * loginFailed events plus the attempts still in flight, so a
         * concurrent burst is held to the threshold too: attempts beyond it
         * are refused while the others run, successful ones included, with
         * a retryAfter of 1 second. A user id is counted across realms.
         * Requires eventLogEnabled.
         * The IP half of the key follows `trustProxy`: pin it to the actual
         * proxy (hops or allowlist) so a direct client cannot spoof the IP
         * via X-Forwarded-For.
         * env: LOGIN_ATTEMPT_THROTTLE_ENABLED
         * default: false
         */
        loginAttemptThrottleEnabled: false,

        /**
         * Failed attempts per (identifier, ip) pair within the window before
         * the pair is throttled (HTTP 429).
         * env: LOGIN_ATTEMPT_THRESHOLD
         * default: 5
         */
        loginAttemptThreshold: 5,

        /**
         * Sliding throttle window in seconds.
         * env: LOGIN_ATTEMPT_WINDOW
         * default: 900
         */
        loginAttemptWindow: 900,

        /**
         * Optional base64-encoded 32-byte key (AES-256-GCM) wrapping the
         * realm key store's material at rest: the per-realm JWT signing
         * private keys and the auto-generated per-realm encryption keys
         * that protect MFA seeds, client secrets stored in encrypted
         * mode and identity-provider secrets (the OAuth2 client secret,
         * the LDAP bind password). Without it those values are encrypted under a key that
         * sits unwrapped in the same database. Generate one with:
         * openssl rand -base64 32
         * or:
         * node -e "console.log(crypto.randomBytes(32).toString('base64'))"
         * Must be standard base64 (+, /, = padding) decoding to exactly
         * 32 bytes; base64url or any other length is rejected at startup.
         * Unset, key material is stored unwrapped in the database (the
         * Keycloak/authentik posture). Setting it later wraps existing
         * rows lazily on read; removing it while wrapped rows exist fails
         * loud at first use, so treat it as a long-lived secret.
         * env: SECRETS_ENCRYPTION_KEY
         * default: '' (unset)
         */
        secretsEncryptionKey: '',

        /**
         * Enable multi-factor authentication. Users can enroll authenticator
         * devices (TOTP app, recovery codes); a user holding a confirmed
         * device must present a second factor on interactive authorization
         * and on the password grant (otp parameter). Seed-encryption keys
         * are generated per realm automatically: no further configuration
         * is required.
         * env: MFA_ENABLED
         * default: false
         */
        mfaEnabled: false,

        /**
         * Enforce MFA for every user: a user without a confirmed device is
         * routed to inline enrollment at next interactive login.
         * Requires mfaEnabled.
         * env: MFA_REQUIRED
         * default: false
         */
        mfaRequired: false,

        /**
         * Max age (seconds) of the session's second-factor proof an
         * acr_values=urn:authup:mfa step-up request accepts before forcing
         * a fresh challenge.
         * env: MFA_FRESHNESS_MAX_AGE
         * default: 60
         */
        mfaFreshnessMaxAge: 60,

        /**
         * Lifetime (seconds) of the MFA-pending login ticket a fresh
         * interactive login receives when its second factor needs an
         * interactive challenge (email / WebAuthn), and of the pending
         * session backing it.
         * env: MFA_TICKET_MAX_AGE
         * default: 600
         */
        mfaTicketMaxAge: 600,

        // ----------------------------------------------------

        /**
         * Permit HTTP Basic authentication with client credentials
         * against the management API.
         * env: CLIENT_AUTH_BASIC
         * default: false
         */
        clientAuthBasic: false,

        /**
         * Activate the built-in `system` client of the master realm.
         * Applied on every start, so it also (de)activates an
         * existing client.
         * env: CLIENT_SYSTEM_ENABLED
         * default: false
         */
        clientSystemEnabled: false,

        /**
         * The secret of the built-in `system` client.
         * env: CLIENT_SYSTEM_SECRET
         * default: 'start123'
         */
        clientSystemSecret: '<unique-secret>',

        /**
         * Reset the `system` client secret on application startup.
         * env: CLIENT_SYSTEM_SECRET_RESET
         * default: false
         */
        clientSystemSecretReset: false,

        // ----------------------------------------------------

        /**
         * Permit HTTP Basic authentication with user credentials
         * against the management API. With MFA enabled, a user
         * holding a confirmed authenticator is refused.
         * env: USER_AUTH_BASIC
         * default: false
         */
        userAuthBasic: false,

        /**
         * Enable default admin user. Setting it to false deactivates an
         * existing admin user on the next start. Setting it back to true
         * does NOT reactivate that user (an admin deactivated through the
         * API stays deactivated): another admin updates it, or a
         * provisioning file declares the master realm's `admin` user with
         * `active: true` and `strategy: { type: merge, attributes: [active] }`
         * for one start. The environment value must be a recognized
         * boolean, anything else fails the start.
         * env: USER_ADMIN_ENABLED
         * default: true
         */
        userAdminEnabled: true,

        /**
         * The password of the default admin user.
         * env: USER_ADMIN_PASSWORD
         * default: 'start123'
         */
        userAdminPassword: '<strong-password>',

        /**
         * Reset admin password on application startup.
         * env: USER_ADMIN_PASSWORD_RESET
         * default: false
         */
        userAdminPasswordReset: false,

        // ----------------------------------------------------

        /**
         * Additional (non-built-in) permission names to provision on startup.
         * env: PERMISSIONS (comma-separated)
         * default: []
         */
        permissions: [],

        /**
         * Auto-assign the system.default policy to new permissions
         * created without an explicit policyId.
         * Transitional option: will be removed in the next major release.
         * Set to false to opt into the allow-by-default model.
         * env: PERMISSIONS_DEFAULT_POLICY_ASSIGNMENT
         * default: true
         */
        permissionsDefaultPolicyAssignment: true,
    },
}
```

```yaml [authup.yml]
# yaml-language-server: $schema=https://authup.org/schema/config.json
env: production
publicUrl: http://localhost:3000
shutdownDelay: 0
trustedOrigins:
  - https://app.example.com

theme:
  directoryPath: /etc/authup/theme
  fragmentsEnabled: false

adminConsole:
  enabled: true
  path: ''
accountConsole:
  enabled: true
  path: ''
authConsole:
  path: ''
core:
  logDirectoryPath: logs
  provisioningDirectoryPath: provisioning
  worker:
    enabled: true
    port: 0
  migrationEnabled: true
  port: 3000
  host: 0.0.0.0
  mtlsPublicUrl: https://mtls.example.com
  certificateSource: forwarded
  forwardAuthEnabled: false
  trustProxy: 1
  tokenRefreshMaxAge: 259200
  tokenAccessMaxAge: 900
  tokenRefreshGracePeriod: 0
  promptLoginMaxAge: 60
  endSessionHintGracePeriod: 0
  registrationEnabled: false
  emailVerificationEnabled: false
  passwordRecoveryEnabled: false
  passwordMinLength: 10
  eventLogEnabled: true
  eventLogRetentionDays: 90
  eventLogEntityEnabled: true
  eventLogEntityRetentionDays: 7
  eventLogFeedSettleSeconds: 10
  eventLogAggregateRetentionDays: 0
  loginAttemptThrottleEnabled: false
  loginAttemptThreshold: 5
  loginAttemptWindow: 900
  secretsEncryptionKey: ''
  mfaEnabled: false
  mfaRequired: false
  mfaFreshnessMaxAge: 60
  mfaTicketMaxAge: 600
  clientAuthBasic: false
  clientSystemEnabled: false
  clientSystemSecret: '<unique-secret>'
  clientSystemSecretReset: false
  userAuthBasic: false
  userAdminEnabled: true
  userAdminPassword: '<strong-password>'
  userAdminPasswordReset: false
  permissionsDefaultPolicyAssignment: true
```

```dotenv [.env]
NODE_ENV=production
LOG_DIRECTORY_PATH=logs
PROVISIONING_DIRECTORY_PATH=provisioning
THEME_DIRECTORY_PATH=/etc/authup/theme
THEME_FRAGMENTS_ENABLED=false
WORKER_ENABLED=true
WORKER_PORT=0
MIGRATION_ENABLED=true
SHUTDOWN_DELAY=0
PORT=3000
HOST=0.0.0.0
PUBLIC_URL=http://localhost:3000
# INTERNAL_URL=http://authup:3000
MTLS_PUBLIC_URL=https://mtls.example.com
CERTIFICATE_SOURCE=forwarded
FORWARD_AUTH_ENABLED=false
TRUST_PROXY=1
TRUSTED_ORIGINS=https://app.example.com
TOKEN_REFRESH_MAX_AGE=259200
TOKEN_ACCESS_MAX_AGE=900
TOKEN_REFRESH_GRACE_PERIOD=0
PROMPT_LOGIN_MAX_AGE=60
END_SESSION_HINT_GRACE_PERIOD=0
REGISTRATION_ENABLED=false
EMAIL_VERIFICATION_ENABLED=false
PASSWORD_RECOVERY_ENABLED=false
PASSWORD_MIN_LENGTH=10
ACCOUNT_CONSOLE_ENABLED=true
ADMIN_CONSOLE_ENABLED=true
EVENT_LOG_ENABLED=true
EVENT_LOG_RETENTION_DAYS=90
EVENT_LOG_ENTITY_ENABLED=true
EVENT_LOG_ENTITY_RETENTION_DAYS=7
EVENT_LOG_FEED_SETTLE_SECONDS=10
EVENT_LOG_AGGREGATE_RETENTION_DAYS=0
LOGIN_ATTEMPT_THROTTLE_ENABLED=false
LOGIN_ATTEMPT_THRESHOLD=5
LOGIN_ATTEMPT_WINDOW=900
SECRETS_ENCRYPTION_KEY=
MFA_ENABLED=false
MFA_REQUIRED=false
MFA_FRESHNESS_MAX_AGE=60
MFA_TICKET_MAX_AGE=600
CLIENT_AUTH_BASIC=false
CLIENT_SYSTEM_ENABLED=false
CLIENT_SYSTEM_SECRET=<unique-secret>
CLIENT_SYSTEM_SECRET_RESET=false
USER_AUTH_BASIC=false
USER_ADMIN_ENABLED=true
USER_ADMIN_PASSWORD=<strong-password>
USER_ADMIN_PASSWORD_RESET=false
PERMISSIONS_DEFAULT_POLICY_ASSIGNMENT=true

```
:::

::: tip Secrets from files
`USER_ADMIN_PASSWORD`, `CLIENT_SYSTEM_SECRET`, `SECRETS_ENCRYPTION_KEY`, `REDIS` and `SMTP` can
each be read from a mounted secret instead: set the variable with a `_FILE` suffix to the path of
a file holding the value (`USER_ADMIN_PASSWORD_FILE=/run/secrets/admin-password`). One trailing
line break is dropped, the rest of the file is the value as written. Use an absolute path: a relative one is
resolved against the working directory of the process. Setting a variable together with its
`_FILE` variable, or naming a file that cannot be read, refuses the start. The `DB_*` variables
have no `_FILE` form.

`USER_ADMIN_PASSWORD` and `CLIENT_SYSTEM_SECRET` also refuse the start when they are set but
blank, so an empty secret never falls back to the default. A blank `_FILE` variable
(`USER_ADMIN_PASSWORD_FILE=`) is not refused yet: it counts as not set, and the default applies.
Check that the path a `_FILE` variable carries is not empty.
:::

::: tip File-only options
`rootPath`, `logger` and the `middleware*` options have no environment
variable: set them in a configuration file. Middleware *options objects*
(e.g. an explicit CORS allowlist) additionally require the `js`/`ts` file
variant, since they cannot be expressed as flat strings.
:::
