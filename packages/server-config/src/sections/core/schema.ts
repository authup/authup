/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { USER_PASSWORD_MAX_LENGTH, USER_PASSWORD_MIN_LENGTH } from '@authup/core-kit';
import {
    defineSchema,
    readEnvArray,
    readEnvBool,
    readEnvBoolStrict,
    readEnvInt,
    readEnvJSON,
    readEnvRaw,
    readEnvString,
} from 'confinity';
import { createValidator } from '@validup/zod';
import { z } from 'zod';
import { resolvePolicyTypeSpecifier, resolveRootRelativePath } from '../../helpers/index.ts';
import { assertSecretsEncryptionKey } from './secrets-encryption-key.ts';
import { canonicalizeTrustProxyValue } from './trust-proxy-canonicalize.ts';
import { EnvironmentVariable } from '../../constants.ts';
import {
    CERTIFICATE_SOURCES,
    EVENT_LOG_FEED_SETTLE_SECONDS_DEFAULT,
    EVENT_LOG_RETENTION_DAYS_DEFAULT,
} from './constants.ts';
import { isValidTrustProxyListEntry } from './trust-proxy.ts';
import type { CoreConfig, CoreWorkerConfig, MiddlewareOptions } from './types.ts';

// ---------------------------------------------------------------
// shared shapes
// ---------------------------------------------------------------

const stringType = z.string();
const booleanType = z.boolean();
const nonNegativeNumberType = z.number().nonnegative();
const positiveIntegerType = z.number().int().positive();
const secretType = z.string().min(3).max(256);
const middlewareType = z.boolean().or(z.record(z.string(), z.any()));

// ---------------------------------------------------------------
// registry
// ---------------------------------------------------------------

/**
 * The `core.*` section: the API and IdP service's own keys.
 *
 * An entry declares no location of its own derives
 * it from the section and the key name, so a key cannot end up at a path this
 * section does not own. `host` reaches outside it only through `alt`, the
 * deployment-wide declaration it falls back to.
 */
export const CORE_SCHEMA = defineSchema<CoreConfig, never, EnvironmentVariable>(
    {
        // The one directory the process WRITES to. Kept apart from the
        // provisioning directory below, which is operator-authored input a
        // running process must never be able to rewrite (the rule the theme
        // directory already follows).
        logDirectoryPath: {
            validator: createValidator(stringType),
            default: 'logs',
            description: 'Directory the production log files are written to. A relative path resolves against rootPath.',
            env: EnvironmentVariable.LOG_DIRECTORY_PATH,
            readEnv: readEnvString,
            // Relative to `rootPath`, so one document means the same directory
            // to every service it configures, whichever process cwd each was
            // started from.
            resolve: ({ value, get }) => resolveRootRelativePath(value as string, get('rootPath') as string),
        },

        provisioningDirectoryPath: {
            validator: createValidator(stringType),
            default: 'provisioning',
            description: 'Directory file-based provisioning is read from. Read-only to the process; a relative path resolves against rootPath.',
            env: EnvironmentVariable.PROVISIONING_DIRECTORY_PATH,
            readEnv: readEnvString,
            resolve: ({ value, get }) => resolveRootRelativePath(value as string, get('rootPath') as string),
        },

        policyTypes: {
            validator: createValidator(z.array(z.string().min(1))),
            default: [],
            description: 'Modules registering custom policy types: a path (relative to rootPath) or a package name; comma-separated in the environment. ' +
            'Each module\'s default export is a policy type definition (definePolicy of @authup/access) or an array of them. The code runs in the server process with its privileges.',
            env: EnvironmentVariable.POLICY_TYPES,
            readEnv: readEnvArray,
            resolve: ({ value, get }) => (value as string[]).map((entry) => resolvePolicyTypeSpecifier(entry, get('rootPath') as string)),
        },

        policyEndpoints: {
            validator: createValidator(z.record(
                z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/),
                z.object({
                    url: z.url({ protocol: /^https?$/ }),
                    timeout: positiveIntegerType.max(60_000).default(2_000),
                    auth: z.discriminatedUnion('type', [
                        z.object({
                            type: z.literal('bearer'),
                            token: z.string().min(1),
                        }).strict(),
                        z.object({
                            type: z.literal('oauth2'),
                            tokenUrl: z.url({ protocol: /^https?$/ }),
                            grantType: z.enum(['client_credentials', 'password']).default('client_credentials'),
                            clientId: z.string().min(1),
                            clientSecret: z.string().min(1).optional(),
                            username: z.string().min(1).optional(),
                            password: z.string().min(1).optional(),
                            scope: z.string().min(1).optional(),
                        }).strict().refine(
                            (value) => value.grantType !== 'password' || (!!value.username && !!value.password),
                            { message: 'The password grant needs a username and a password.', path: ['username'] },
                        ),
                    ]).optional(),
                    cacheTtl: z.number().int().nonnegative().default(0),
                }).strict(),
            )),
            default: {},
            description: 'AuthZEN 1.0 policy decision points a remote policy may ask, keyed by the name the policy refers to: ' +
            '{ url, timeout?, auth?, cacheTtl? }. url is the access evaluation endpoint; timeout (ms, default 2000) bounds each request; ' +
            'auth is { type: bearer, token } or { type: oauth2, tokenUrl, grantType (client_credentials | password), clientId, clientSecret?, ' +
            'username?, password?, scope? }, whose token is renewed before it expires; cacheTtl (ms, default 0) reuses a decision for an ' +
            'identical request. In the environment, the same map as a JSON document.',
            env: EnvironmentVariable.POLICY_ENDPOINTS,
            readEnv: readEnvJSON,
        },

        logger: {
            validator: createValidator(booleanType),
            default: true,
            description: 'Enable the application logger.',
        },

        worker: defineSchema<CoreWorkerConfig, never, EnvironmentVariable>({
            enabled: {
                validator: createValidator(booleanType),
                default: true,
                description: 'Run the worker (the background cron sweeps) in this process. Under the default mode the API runs it alongside itself; set false on API replicas when a dedicated `authup start worker` process runs it. Worker mode refuses to start when this is false.',
                env: EnvironmentVariable.WORKER_ENABLED,
                readEnv: readEnvBoolStrict,
            },
            port: {
                validator: createValidator(z.number().int().nonnegative().max(65535)),
                // 0 means unset, the `core.host` pattern: a real default
                // would BE the value, and `core.port` could never reach it.
                default: 0,
                description: 'TCP port the health listener of `authup start worker` binds. Inherits `core.port` (PORT) when unset (0); set it only to run the worker and the API on one host. The listener binds `core.host`.',
                env: EnvironmentVariable.WORKER_PORT,
                readEnv: readEnvInt,
                resolve: ({ value, get }) => (value as number) || get('core.port') as number,
            },
        }, { pathPrefix: 'core.worker' }),
        migrationEnabled: {
            validator: createValidator(booleanType),
            default: true,
            description: 'Apply pending schema migrations at startup. When false, startup runs no DDL and fails loud when migrations are pending; the migration CLI command is unaffected and sqlite always synchronizes.',
            env: EnvironmentVariable.MIGRATION_ENABLED,
            readEnv: readEnvBoolStrict,
        },

        port: {
            validator: createValidator(nonNegativeNumberType),
            default: 3000,
            description: 'TCP port the HTTP listener binds.',
            env: EnvironmentVariable.PORT,
            readEnv: readEnvInt,
        },
        host: {
            validator: createValidator(stringType),
            // '' means unset, which is what makes the inheritance below
            // reachable: a real default would BE the value, and the
            // deployment-wide one could never reach this listener.
            default: '',
            description: 'Host address the HTTP listener binds. Inherits the deployment-wide `host` (HOST) unless it names its own.',
            resolve: ({ value, get }) => (value as string) || get('host') as string,
        },
        mtlsPublicUrl: {
            validator: createValidator(z.url().nullable()),
            default: null,
            description: 'Optional externally reachable base URL dedicated to endpoints that request TLS client certificates, published as RFC 8705 mTLS endpoint aliases. The reverse proxy may route it to the same backend listener.',
            env: EnvironmentVariable.MTLS_PUBLIC_URL,
            readEnv: readEnvString,
            // The mTLS alias is only meaningful once a certificate source is
            // configured; without one the listener would advertise an address
            // no evidence can ever arrive on.
            resolve: ({ value, get }) => {
                if (value && get('core.certificateSource') === 'disabled') {
                    throw new Error('mtlsPublicUrl requires certificateSource to be enabled.');
                }

                return value as string | null;
            },
        },
        certificateSource: {
            validator: createValidator(z.enum(CERTIFICATE_SOURCES)),
            default: 'disabled',
            description: 'Trusted-proxy client-certificate header contract: the RFC 9440 Client-Cert headers (standard) or the X-Forwarded-Tls-Client-Cert header (forwarded). ' +
            'Enabling a source asserts that the backend listener is reachable only through a proxy that removes or overwrites the selected headers.',
            env: EnvironmentVariable.CERTIFICATE_SOURCE,
            readEnv: readEnvString,
        },
        forwardAuthEnabled: {
            validator: createValidator(booleanType),
            default: false,
            description: 'Serve GET /forward-auth, through which a reverse proxy asks whether the TLS client certificate of a request belongs to an active client, and whether that client holds a permission the proxy names. It checks client certificates only; an API that receives tokens uses the introspection endpoint.',
            env: EnvironmentVariable.FORWARD_AUTH_ENABLED,
            readEnv: readEnvBoolStrict,
            // Without a certificate source no evidence ever arrives, and
            // every check would be refused.
            resolve: ({ value, get }) => {
                if (value && get('core.certificateSource') === 'disabled') {
                    throw new Error('forwardAuthEnabled requires certificateSource to be enabled.');
                }

                return value as boolean;
            },
        },
        trustProxy: {
            validator: createValidator(z.union([
                z.boolean(),
                z.number().int().nonnegative(),
                // scalar strings are canonicalized by the consuming service
                // (integer and boolean words become their semantic type)
                z.string(),
                // the explicit allowlist form: an integer-string or boolean
                // word entry is a mis-typed scalar and must fail loud, since
                // proxy-addr would silently compile '1' to 0.0.0.1
                z.array(z.string().refine(
                    isValidTrustProxyListEntry,
                    'must be an IP, CIDR, or proxy-addr preset',
                )),
            ])),
            default: true,
            description: 'Which upstream proxies to trust when deriving the client IP from X-Forwarded-For: true trusts every hop, false trusts none, a number trusts that many hops, a string or string list is a proxy-addr allowlist (IPs, CIDRs, or the presets loopback, linklocal, uniquelocal). ' +
            'SECURITY: with every hop trusted any direct client can spoof its IP into the login throttle, the audit log and the session inventory; pin the actual proxy when the listener is reachable without one.',
            env: EnvironmentVariable.TRUST_PROXY,
            readEnv: readEnvRaw,
            // Canonicalized where it is declared, so every surface reading it
            // (the app options, and therefore every proxy-dependent request
            // helper) sees the same shape whichever config surface set it.
            resolve: ({ value }) => canonicalizeTrustProxyValue(value as MiddlewareOptions),
        },

        middlewareBody: {
            validator: createValidator(middlewareType),
            default: true,
            description: 'Enable the body-parsing middleware, or pass its options. `true` caps json and url-encoded bodies at 10mb; an options object keeps that limit for each parser it does not disable or give a limit of its own.',
        },
        middlewareCors: {
            validator: createValidator(middlewareType),
            default: true,
            description: 'Enable the CORS middleware, or pass its options.',
        },
        middlewareCookie: {
            validator: createValidator(middlewareType),
            default: true,
            description: 'Enable the cookie-parsing middleware, or pass its options.',
        },
        middlewarePrometheus: {
            validator: createValidator(middlewareType),
            default: true,
            description: 'Enable the Prometheus metrics middleware, or pass its options.',
        },
        middlewareQuery: {
            validator: createValidator(middlewareType),
            default: true,
            description: 'Enable the query-parsing middleware, or pass its options.',
        },
        middlewareRateLimit: {
            validator: createValidator(middlewareType),
            default: true,
            description: 'Enable the rate-limit middleware, or pass its options. Before authentication each source address may cause 300 failed authentications a minute (a wrong password, client secret or forged token answered with 401; an expired or revoked token and a request without credentials are not counted); afterwards an authenticated request counts against its identity and an anonymous one against its address, within the budgets rateLimitAnonymousMax, rateLimitUserMax and rateLimitClientMax. The options apply to the second stage; a numeric max among them replaces all three budgets.',
        },
        rateLimitAnonymousMax: {
            validator: createValidator(z.number().int().positive()),
            default: 1200,
            description: 'Requests per minute an anonymous request may make, counted per source address. A sign-in is anonymous until it succeeds, so raise this when many users share one address (a hospital or an office behind one NAT).',
            env: EnvironmentVariable.RATE_LIMIT_ANONYMOUS_MAX,
            readEnv: readEnvInt,
        },
        rateLimitUserMax: {
            validator: createValidator(z.number().int().positive()),
            default: 15_000,
            description: 'Requests per minute an authenticated user may make, counted per user.',
            env: EnvironmentVariable.RATE_LIMIT_USER_MAX,
            readEnv: readEnvInt,
        },
        rateLimitClientMax: {
            validator: createValidator(z.number().int().positive()),
            default: 300_000,
            description: 'Requests per minute an authenticated client may make, counted per client.',
            env: EnvironmentVariable.RATE_LIMIT_CLIENT_MAX,
            readEnv: readEnvInt,
        },
        middlewareSwagger: {
        // a plain boolean, unlike its siblings: the Swagger mount takes no
        // options today, and widening it would start accepting a document
        // shape nothing reads.
            validator: createValidator(booleanType as z.ZodType<MiddlewareOptions>),
            default: true,
            description: 'Serve the Swagger UI and the OpenAPI document.',
        },
        querySchemaDiscoveryEnabled: {
            validator: createValidator(booleanType),
            default: true,
            description: 'Serve the query-schema discovery routes (GET /schemas and GET /<collection>/@schema), which report the queryable vocabulary of every registered entity to an authenticated caller. Disabled, both answer 404 to an authenticated caller; an anonymous one is refused with 401 either way, since the login gate runs first.',
            env: EnvironmentVariable.QUERY_SCHEMA_DISCOVERY_ENABLED,
            readEnv: readEnvBoolStrict,
        },

        tokenRefreshMaxAge: {
            validator: createValidator(nonNegativeNumberType),
            default: 259_200,
            description: 'Refresh token validity in seconds.',
            env: EnvironmentVariable.TOKEN_REFRESH_MAX_AGE,
            readEnv: readEnvInt,
        },
        tokenAccessMaxAge: {
            validator: createValidator(nonNegativeNumberType),
            default: 900,
            description: 'Access token validity in seconds.',
            env: EnvironmentVariable.TOKEN_ACCESS_MAX_AGE,
            readEnv: readEnvInt,
        },
        tokenRefreshGracePeriod: {
            validator: createValidator(nonNegativeNumberType),
            default: 0,
            description: 'Grace period in seconds during which a just-rotated refresh token is still accepted, minting new chain-linked tokens instead of triggering replay detection. Absorbs multi-tab and mobile refresh races; zero is strict (first use wins).',
            env: EnvironmentVariable.TOKEN_REFRESH_GRACE_PERIOD,
            readEnv: readEnvInt,
        },
        promptLoginMaxAge: {
            validator: createValidator(nonNegativeNumberType),
            default: 60,
            description: 'Max age in seconds of the authentication a prompt=login or max_age authorize request accepts before forcing re-authentication, judged against the session creation time.',
            env: EnvironmentVariable.PROMPT_LOGIN_MAX_AGE,
            readEnv: readEnvInt,
        },
        endSessionHintGracePeriod: {
            validator: createValidator(nonNegativeNumberType),
            default: 0,
            description: 'Seconds past its expiry an expired id_token_hint presented at the RP-initiated logout endpoint is still accepted for a server-side session revoke. Zero accepts any expired hint; beyond the window the click-gated confirm page still works.',
            env: EnvironmentVariable.END_SESSION_HINT_GRACE_PERIOD,
            readEnv: readEnvInt,
        },

        registrationEnabled: {
            validator: createValidator(booleanType),
            default: false,
            description: 'Enable user self-registration.',
            env: EnvironmentVariable.REGISTRATION_ENABLED,
            readEnv: readEnvBool,
        },
        emailVerificationEnabled: {
            validator: createValidator(booleanType),
            default: false,
            description: 'Require email verification for registration or login.',
            env: EnvironmentVariable.EMAIL_VERIFICATION_ENABLED,
            readEnv: readEnvBool,
        },
        passwordRecoveryEnabled: {
            validator: createValidator(booleanType),
            default: false,
            description: 'Allow password reset via email.',
            env: EnvironmentVariable.PASSWORD_RECOVERY_ENABLED,
            readEnv: readEnvBool,
        },
        passwordMinLength: {
            validator: createValidator(z.number().int().positive().max(USER_PASSWORD_MAX_LENGTH)),
            default: USER_PASSWORD_MIN_LENGTH,
            description: 'Minimum length for user-chosen passwords (user create and update, registration, password reset). The maximum is fixed at 512.',
            env: EnvironmentVariable.PASSWORD_MIN_LENGTH,
            readEnv: readEnvInt,
        },

        eventLogEnabled: {
            validator: createValidator(booleanType),
            default: true,
            description: 'Persist security audit events (login, authorize, replay detection) to the auth_events table. When disabled only the structured log line is emitted.',
            env: EnvironmentVariable.EVENT_LOG_ENABLED,
            readEnv: readEnvBoolStrict,
        },
        eventLogRetentionDays: {
            validator: createValidator(nonNegativeNumberType),
            default: EVENT_LOG_RETENTION_DAYS_DEFAULT,
            description: 'Per-row retention for persisted audit events in days, stamped at write time and swept by the event cleaner. Zero keeps rows forever.',
            env: EnvironmentVariable.EVENT_LOG_RETENTION_DAYS,
            readEnv: readEnvInt,
        },
        eventLogEntityEnabled: {
            validator: createValidator(booleanType),
            default: true,
            description: 'Additionally mirror every entity create, update and delete published on the domain-event bus into the auth_events table. Only effective while eventLogEnabled is true.',
            env: EnvironmentVariable.EVENT_LOG_ENTITY_ENABLED,
            readEnv: readEnvBoolStrict,
        },
        eventLogEntityRetentionDays: {
            validator: createValidator(nonNegativeNumberType),
            default: 7,
            description: 'Per-row retention for entity-CRUD audit events in days, deliberately short so entity churn self-prunes. Zero keeps rows forever.',
            env: EnvironmentVariable.EVENT_LOG_ENTITY_RETENTION_DAYS,
            readEnv: readEnvInt,
        },
        eventLogFeedSettleSeconds: {
            validator: createValidator(positiveIntegerType),
            default: EVENT_LOG_FEED_SETTLE_SECONDS_DEFAULT,
            description: "Seconds an entity change is withheld from the event feed (GET /events/@feed) after it was recorded, so a consumer's cursor never passes a change whose transaction has not committed yet. Must exceed the longest write transaction plus the maximum clock skew between replicas, with a margin.",
            env: EnvironmentVariable.EVENT_LOG_FEED_SETTLE_SECONDS,
            readEnv: readEnvInt,
        },
        eventLogAggregateRetentionDays: {
            validator: createValidator(nonNegativeNumberType),
            default: 0,
            description: 'Retention for the daily event rollups (auth_event_aggregates) in days. Zero keeps them forever. Rollups hold counts only, no personal data.',
            env: EnvironmentVariable.EVENT_LOG_AGGREGATE_RETENTION_DAYS,
            readEnv: readEnvInt,
        },
        loginAttemptThrottleEnabled: {
            validator: createValidator(booleanType),
            default: false,
            description: 'Throttle failed interactive logins per (identifier, ip) pair by counting recent loginFailed audit events. Requires eventLogEnabled.',
            env: EnvironmentVariable.LOGIN_ATTEMPT_THROTTLE_ENABLED,
            readEnv: readEnvBoolStrict,
            // The throttle counts LOGIN_FAILED rows, so it is inert without the
            // event log. Declared here rather than in a normalization step,
            // because the rule belongs to the key it constrains.
            resolve: ({ value, get }) => {
                if (value && !get('core.eventLogEnabled')) {
                    throw new Error('loginAttemptThrottleEnabled requires eventLogEnabled.');
                }

                return value as boolean;
            },
        },
        loginAttemptThreshold: {
            validator: createValidator(positiveIntegerType),
            default: 5,
            description: 'Failed attempts per (identifier, ip) pair within the window before the pair is throttled.',
            env: EnvironmentVariable.LOGIN_ATTEMPT_THRESHOLD,
            readEnv: readEnvInt,
        },
        loginAttemptWindow: {
            validator: createValidator(positiveIntegerType),
            default: 900,
            description: 'Sliding login-throttle window in seconds.',
            env: EnvironmentVariable.LOGIN_ATTEMPT_WINDOW,
            readEnv: readEnvInt,
        },

        secretsEncryptionKey: {
        // '' = unset; otherwise a base64 string (the consuming service
        // enforces the decoded 32-byte length at boot).
            validator: createValidator(z.union([z.literal(''), z.base64()])),
            default: '',
            description: 'Optional base64-encoded 32-byte key (AES-256-GCM) wrapping the realm key store material at rest; an empty value leaves the material unwrapped (Keycloak and authentik parity). ' +
            'SECURITY: setting it later wraps rows lazily on read, and removing it while wrapped rows exist fails loud at first use.',
            env: EnvironmentVariable.SECRETS_ENCRYPTION_KEY,
            readEnv: readEnvString,
            envFile: true,
            // Validated where it is declared: a key that does not decode to 32
            // bytes is a boot failure, not a runtime surprise inside the
            // cipher.
            resolve: ({ value }) => {
                assertSecretsEncryptionKey(value as string);

                return value as string;
            },
        },

        mfaEnabled: {
            validator: createValidator(booleanType),
            default: false,
            description: 'Multi-factor authentication feature toggle. When enabled, users can enroll authenticator devices, and a user holding a confirmed device must present a second factor on interactive authorization and the password grant.',
            env: EnvironmentVariable.MFA_ENABLED,
            readEnv: readEnvBoolStrict,
        },
        mfaRequired: {
            validator: createValidator(booleanType),
            default: false,
            description: 'Enforce MFA for every user: a user without a confirmed device is routed to inline enrollment at the next interactive login. Requires mfaEnabled.',
            env: EnvironmentVariable.MFA_REQUIRED,
            readEnv: readEnvBoolStrict,
            resolve: ({ value, get }) => {
                if (value && !get('core.mfaEnabled')) {
                    throw new Error('mfaRequired requires mfaEnabled.');
                }

                return value as boolean;
            },
        },
        mfaFreshnessMaxAge: {
            validator: createValidator(nonNegativeNumberType),
            default: 60,
            description: 'Max age in seconds of the session second-factor proof an acr_values=urn:authup:mfa step-up request accepts before forcing a fresh challenge. The window absorbs the hosted challenge round-trip.',
            env: EnvironmentVariable.MFA_FRESHNESS_MAX_AGE,
            readEnv: readEnvInt,
        },
        mfaTicketMaxAge: {
            validator: createValidator(positiveIntegerType),
            default: 600,
            description: 'Lifetime in seconds of the MFA-pending login ticket the password grant issues when the second factor cannot ride the single POST (email, WebAuthn), and of the pending session backing it. Sized to cover the email OTP window.',
            env: EnvironmentVariable.MFA_TICKET_MAX_AGE,
            readEnv: readEnvInt,
        },

        clientAuthBasic: {
            validator: createValidator(booleanType),
            default: false,
            description: 'Accept HTTP Basic authentication with client credentials on the management API.',
            env: EnvironmentVariable.CLIENT_AUTH_BASIC,
            readEnv: readEnvBool,
        },
        clientSystemEnabled: {
            validator: createValidator(booleanType),
            default: false,
            description: 'Provision the system client in the master realm.',
            env: EnvironmentVariable.CLIENT_SYSTEM_ENABLED,
            readEnv: readEnvBool,
        },
        clientSystemSecret: {
            validator: createValidator(secretType),
            default: 'start123',
            description: 'Secret of the system client.',
            env: EnvironmentVariable.CLIENT_SYSTEM_SECRET,
            readEnv: readEnvString,
            envFile: true,
            // Upstream: tada5hi/confinity#148 (a blank CLIENT_SYSTEM_SECRET_FILE still counts as not set)
            rejectEmpty: true,
        },
        clientSystemSecretReset: {
            validator: createValidator(booleanType),
            default: false,
            description: 'Reset the system client secret on application startup.',
            env: EnvironmentVariable.CLIENT_SYSTEM_SECRET_RESET,
            readEnv: readEnvBool,
        },

        userAuthBasic: {
            validator: createValidator(booleanType),
            default: false,
            description: 'Accept HTTP Basic authentication with user credentials on the management API.',
            env: EnvironmentVariable.USER_AUTH_BASIC,
            readEnv: readEnvBool,
        },
        userAdminEnabled: {
            validator: createValidator(booleanType),
            default: true,
            description: 'Provision the default admin user.',
            env: EnvironmentVariable.USER_ADMIN_ENABLED,
            readEnv: readEnvBoolStrict,
        },
        userAdminPassword: {
            validator: createValidator(secretType),
            default: 'start123',
            description: 'Password of the default admin user.',
            env: EnvironmentVariable.USER_ADMIN_PASSWORD,
            readEnv: readEnvString,
            envFile: true,
            // Upstream: tada5hi/confinity#148 (a blank USER_ADMIN_PASSWORD_FILE still counts as not set)
            rejectEmpty: true,
        },
        userAdminPasswordReset: {
            validator: createValidator(booleanType),
            default: false,
            description: 'Reset the admin password on application startup.',
            env: EnvironmentVariable.USER_ADMIN_PASSWORD_RESET,
            readEnv: readEnvBool,
        },

        permissions: {
            validator: createValidator(z.string().or(z.array(z.string()))),
            default: [],
            description: 'Additional permission names to provision, as a list or a comma-separated string.',
            env: EnvironmentVariable.PERMISSIONS,
            readEnv: readEnvArray,
        },
        permissionsDefaultPolicyAssignment: {
            validator: createValidator(booleanType),
            default: true,
            description: 'Auto-assign the system.default policy to new permissions without policies. Deprecated, to be removed in v2.0.0: external systems should assign policies explicitly.',
            env: EnvironmentVariable.PERMISSIONS_DEFAULT_POLICY_ASSIGNMENT,
            readEnv: readEnvBool,
        },
    },
    { pathPrefix: 'core' },
);
