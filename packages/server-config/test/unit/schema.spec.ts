/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { SchemaEntryInput, SchemaInput } from 'confinity';
import {
    buildSchemaDefaults,
    buildSchemaJSONSchema,
    isSchemaEntryInput,
    isSchemaInput,
    mergeSchemaData,
    readSchemaFromEnv,
    readSchemaFromFileTree,
    resolveSchemaData,
} from 'confinity';
import { Envix } from 'envix';
import { Container } from 'validup';
import process from 'node:process';
import { describe, expect, it } from 'vitest';
import {
    CORE_SCHEMA,
    EnvironmentVariable,
    JSON_SCHEMA_ENV_KEY,
    SCHEMA,
    expandToOrigins,
} from '../../src/index.ts';
import type { AuthupConfig } from '../../src/index.ts';

/**
 * Whether a key's validator accepts a value: the validator is mounted under
 * one key, since validup runs validators through a container.
 */
function accepts(validator: SchemaEntryInput<any, any>['validator'], value: unknown) : boolean {
    const container = new Container<{ value: unknown }>();

    container.mount('value', validator);

    return container.safeRunSync({ value }).success;
}

type Declaration = {
    /** the dotted key of the config VALUE, e.g. `core.port` */
    key: string,
    entry: SchemaEntryInput<any, any>
};

/**
 * Every entry of the document, its sections walked through: the registry is
 * shaped like the configuration object, so a key of a section is only
 * reachable through it.
 */
function collectDeclarations<T>(
    schema: SchemaInput<T>,
    prefix = '',
    declarations: Declaration[] = [],
) : Declaration[] {
    for (const [name, entry] of Object.entries(schema as Record<string, unknown>)) {
        const key = prefix ? `${prefix}.${name}` : name;

        if (isSchemaEntryInput(entry)) {
            declarations.push({ key, entry });

            continue;
        }

        if (isSchemaInput(entry)) {
            collectDeclarations<any>(entry, key, declarations);
        }
    }

    return declarations;
}

const DECLARATIONS = collectDeclarations<AuthupConfig>(SCHEMA);

describe('SCHEMA', () => {
    /**
     * The document nests one section per service, so a key belongs to exactly
     * one of them: a name declared twice would be two locations an operator
     * has to know about, and the second would answer for the first.
     */
    it('declares every key exactly once', () => {
        const keys = DECLARATIONS.map((declaration) => declaration.key);

        expect(new Set(keys).size).toEqual(keys.length);
        expect(keys.length).toBeGreaterThan(60);
    });

    /**
     * A section fills its keys' locations in, so nothing spells a path twice
     * and no two keys claim one location. The JSON Schema builder refuses the
     * latter outright; this says so where the declarations are.
     */
    it('places every key at its own absolute path', () => {
        const paths = DECLARATIONS.map(({ key, entry }) => {
            const path = entry.path || key.split('.').pop() as string;

            expect(path).toEqual(expect.any(String));

            return path;
        });

        expect(new Set(paths).size).toEqual(paths.length);
    });


    /**
     * One enum, and the complete list: a name a schema spells without an
     * entry there fails the build, and a name left behind by a retired key
     * would otherwise read as supported.
     *
     * A variable belongs to ONE key. The names an `alt` reaches are the
     * declaring key's, so they are counted there and never here.
     */
    it('maps every environment variable name onto exactly one key', () => {
        const names : string[] = [];

        for (const { entry } of DECLARATIONS) {
            if (typeof entry.env !== 'undefined') {
                names.push(entry.env);
                expect(typeof entry.readEnv).toEqual('function');
            }
        }

        expect(new Set(names).size).toEqual(names.length);
        expect([...names].sort()).toEqual(Object.values(EnvironmentVariable).sort());
    });

    /**
     * What `alt` used to do, and what replaced it: a listener with no host of
     * its own takes the deployment-wide one, and one that names its own keeps
     * it. It settles in `resolveSchemaData` rather than during the reads,
     * because inheriting another key's VALUE means seeing what that key
     * resolved to.
     */
    it('lets every listener inherit the deployment-wide host', () => {
        const resolve = (input: Partial<AuthupConfig>) => resolveSchemaData<AuthupConfig>(
            SCHEMA,
            mergeSchemaData<AuthupConfig>(SCHEMA, buildSchemaDefaults<AuthupConfig>(SCHEMA), input),
        );

        const inherited = resolve({ defaultHost: '10.0.0.5' } as Partial<AuthupConfig>);

        for (const section of ['core', 'authConsole', 'adminConsole', 'accountConsole'] as const) {
            expect((inherited as any)[section].host).toEqual('10.0.0.5');
        }

        const named = resolve({
            defaultHost: '10.0.0.5',
            adminConsole: { host: '127.0.0.1' },
        } as Partial<AuthupConfig>);

        expect((named as any).adminConsole.host).toEqual('127.0.0.1');
        expect((named as any).core.host).toEqual('10.0.0.5');
    });

    it('trims a listener host of the environment and reads a blank one as unset', () => {
        const read = (env: Record<string, string>) => resolveSchemaData<AuthupConfig>(
            SCHEMA,
            mergeSchemaData<AuthupConfig>(
                SCHEMA,
                buildSchemaDefaults<AuthupConfig>(SCHEMA),
                readSchemaFromEnv<AuthupConfig>(SCHEMA, new Envix({ read: (key) => env[key] })),
            ),
        ) as any;

        const config = read({
            HOST: ' 10.0.0.5 ',
            ADMIN_CONSOLE_HOST: '127.0.0.1\n',
            ACCOUNT_CONSOLE_HOST: '  ',
            AUTH_CONSOLE_HOST: ' ::1',
        });

        expect(config.defaultHost).toEqual('10.0.0.5');
        expect(config.adminConsole.host).toEqual('127.0.0.1');
        expect(config.accountConsole.host).toEqual('10.0.0.5');
        expect(config.authConsole.host).toEqual('::1');
    });

    it('lets the worker port inherit core.port unless it names its own', () => {
        const resolve = (...layers: Partial<AuthupConfig>[]) => resolveSchemaData<AuthupConfig>(
            SCHEMA,
            mergeSchemaData<AuthupConfig>(SCHEMA, buildSchemaDefaults<AuthupConfig>(SCHEMA), ...layers),
        );

        expect((resolve({ core: { port: 4001 } } as Partial<AuthupConfig>) as any).core.worker.port).toEqual(4001);

        const file = readSchemaFromFileTree<AuthupConfig>({ core: { port: 4001, worker: { port: 4002 } } }, SCHEMA);

        expect((resolve(file) as any).core.worker.port).toEqual(4002);

        const source = new Envix({ read: (key) => (key === 'WORKER_PORT' ? '4003' : undefined) });

        expect((resolve(file, readSchemaFromEnv<AuthupConfig>(SCHEMA, source)) as any).core.worker.port).toEqual(4003);
    });

    it('takes forwardAuthEnabled only next to a certificate source', () => {
        const resolve = (env: Record<string, string>) => resolveSchemaData<AuthupConfig>(
            SCHEMA,
            mergeSchemaData<AuthupConfig>(
                SCHEMA,
                buildSchemaDefaults<AuthupConfig>(SCHEMA),
                readSchemaFromEnv<AuthupConfig>(SCHEMA, new Envix({ read: (key) => env[key] })),
            ),
        );

        expect(resolve({}).core?.forwardAuthEnabled).toBe(false);
        expect(resolve({
            FORWARD_AUTH_ENABLED: 'true',
            CERTIFICATE_SOURCE: 'forwarded',
        }).core?.forwardAuthEnabled).toBe(true);
        expect(() => resolve({ FORWARD_AUTH_ENABLED: 'true' }))
            .toThrow('forwardAuthEnabled requires certificateSource to be enabled.');
    });

    it('reads the policy endpoints from the environment as a JSON document', () => {
        const value = {
            pdp: {
                url: 'https://pdp.example/access/v1/evaluation',
                auth: { type: 'bearer', token: 'abc' },
            },
        };
        const source = new Envix({ read: (key) => (key === 'POLICY_ENDPOINTS' ? JSON.stringify(value) : undefined) });
        const env = readSchemaFromEnv<AuthupConfig>(SCHEMA, source) as any;

        expect(env.core.policyEndpoints).toEqual(value);

        const { validator: type } = DECLARATIONS.find(({ key }) => key === 'core.policyEndpoints')!.entry;

        expect(accepts(type, env.core.policyEndpoints)).toBe(true);
        expect(accepts(type, { pdp: { url: 'file:///etc/passwd' } })).toBe(false);

        const file = readSchemaFromFileTree<AuthupConfig>({ core: { policyEndpoints: { other: { url: 'https://other.example' } } } }, SCHEMA);
        const merged = mergeSchemaData<AuthupConfig>(SCHEMA, file, env) as any;

        expect(merged.core.policyEndpoints).toEqual(value);
    });

    it('accepts only TCP ports or zero for the worker listener', () => {
        const { validator: type } = DECLARATIONS.find(({ key }) => key === 'core.worker.port')!.entry;

        for (const port of [0, 1, 4001, 65535]) {
            expect(accepts(type, port)).toBe(true);
        }

        for (const port of [-1, 4001.5, 65536]) {
            expect(accepts(type, port)).toBe(false);
        }
    });

    it('reads every key at the path the document spells', () => {
        const tree = {
            publicUrl: 'https://idp.example.com',
            trustedOrigins: ['https://app.example.com'],
            theme: {
                directoryPath: '/etc/authup/theme',
                fragmentsEnabled: true,
            },
            core: { port: 4001 },
            authConsole: { url: 'https://idp.example.com/console/auth', port: 4020 },
            adminConsole: { url: 'https://idp.example.com/console/admin', enabled: false },
            accountConsole: { url: 'https://idp.example.com/console/account', enabled: false },
        };

        expect(readSchemaFromFileTree<AuthupConfig>(tree, SCHEMA)).toEqual({
            publicUrl: 'https://idp.example.com',
            trustedOrigins: ['https://app.example.com'],
            theme: {
                directoryPath: '/etc/authup/theme',
                fragmentsEnabled: true,
            },
            core: { port: 4001 },
            authConsole: {
                url: 'https://idp.example.com/console/auth',
                port: 4020,
            },
            adminConsole: {
                url: 'https://idp.example.com/console/admin',
                enabled: false,
            },
            accountConsole: {
                url: 'https://idp.example.com/console/account',
                enabled: false,
            },
        });
    });

    /**
     * `publicUrl` is derived from a listener's host and port, `internalUrl`
     * from `publicUrl`, and `db` falls back to typeorm-extension's driver
     * default; every other key has to carry a value a service can start on.
     */
    it('defaults every key but the derived ones', () => {
        const defaults = buildSchemaDefaults<AuthupConfig>(SCHEMA);

        for (const { key } of DECLARATIONS) {
            if (key === 'publicUrl' || key === 'internalUrl' || key === 'db') {
                expect(defaults).not.toHaveProperty(key);
            } else {
                expect(defaults).toHaveProperty(key);
            }
        }

        expect(defaults.env).toEqual(expect.any(String));
        expect(defaults.rootPath).toEqual(process.cwd());
        expect(defaults.trustedOrigins).toEqual([]);
        expect(defaults.adminConsole?.enabled).toEqual(true);
        expect(defaults.authConsole?.url).toEqual('');
    });

    /**
     * The array default is one literal shared by every reader, so a caller
     * mutating what it got back must not reach the next one.
     */
    it('hands out a fresh array per call', () => {
        const first = buildSchemaDefaults<AuthupConfig>(SCHEMA);

        (first.trustedOrigins as string[]).push('https://evil.test');

        expect(buildSchemaDefaults<AuthupConfig>(SCHEMA).trustedOrigins).toEqual([]);
    });

    it('rejects a trusted origin that is neither an http(s) origin nor a bare host', () => {
        const { validator: type } = SCHEMA.trustedOrigins;

        expect(accepts(type, ['hub.local', 'https://app.example.com'])).toBe(true);
        // `**` in the authority would turn every realm's console redirect
        // allowlist into allow-any-origin.
        expect(accepts(type, ['https://**.example.com'])).toBe(false);
        expect(accepts(type, ['ftp://example.com'])).toBe(false);
    });

    it('reads the event feed settle window as an integer of at least one', () => {
        const entry = CORE_SCHEMA.eventLogFeedSettleSeconds;

        expect(entry.default).toEqual(10);
        expect(entry.readEnv?.('30', 'EVENT_LOG_FEED_SETTLE_SECONDS')).toEqual(30);
        expect(accepts(entry.validator, 30)).toBe(true);
        expect(accepts(entry.validator, 0)).toBe(false);
        expect(accepts(entry.validator, 1.5)).toBe(false);
    });

    it('rejects a mis-typed trustProxy allowlist entry', () => {
        const { validator: type } = CORE_SCHEMA.trustProxy;

        expect(accepts(type, ['10.0.0.0/8', 'loopback'])).toBe(true);
        // proxy-addr would compile '1' to the address 0.0.0.1
        expect(accepts(type, ['1'])).toBe(false);
        expect(accepts(type, ['true'])).toBe(false);
        expect(accepts(type, [''])).toBe(false);
    });
});

/**
 * The document `authup config schema` prints, which the docs workflow
 * publishes at the URL an `authup.yml` names in its
 * `# yaml-language-server: $schema=` line. Nothing is committed any more, so
 * this is the only place its shape is pinned.
 */
describe('buildSchemaJSONSchema(SCHEMA)', () => {
    const schema = buildSchemaJSONSchema(SCHEMA, { title: 'Authup configuration', envKey: JSON_SCHEMA_ENV_KEY });

    function resolveProperty(path: string) {
        let node = schema as Record<string, any>;

        for (const segment of path.split('.')) {
            expect(node.properties).toBeDefined();
            node = node.properties[segment];
            expect(node).toBeDefined();
        }

        return node as Record<string, unknown>;
    }

    it('emits a draft 2020-12 object schema carrying the title', () => {
        expect(schema.$schema).toEqual('https://json-schema.org/draft/2020-12/schema');
        expect(schema.type).toEqual('object');
        expect(schema.title).toEqual('Authup configuration');
    });

    /**
     * A section per service, and the deployment-wide keys at the root: an
     * operator writes ONE file, so the document has to describe every key,
     * including the ones only another service reads.
     */
    it('nests every key at the path its entry spells', () => {
        expect(Object.keys(schema.properties as Record<string, unknown>).sort()).toEqual([
            'accountConsole',
            'adminConsole',
            'authConsole',
            'core',
            'db',
            'env',
            'host',
            'internalUrl',
            'publicUrl',
            'redis',
            'rootPath',
            'shutdownDelay',
            'smtp',
            'theme',
            'trustedOrigins',
        ]);

        // a section is a way of DECLARING the document, never a part of it:
        // its keys sit at the paths their entries carry. Every key a service
        // reads now sits at the top level, so nothing wraps them.
        const properties = schema.properties as Record<string, unknown>;

        expect(properties).not.toHaveProperty('server');

        expect(resolveProperty('core.port')).toBeDefined();
        expect(resolveProperty('authConsole.port')).toBeDefined();
        expect(resolveProperty('adminConsole.path')).toBeDefined();
        expect(resolveProperty('accountConsole.host')).toBeDefined();
        expect(resolveProperty('theme.directoryPath')).toBeDefined();
    });

    it('describes every key of the document', () => {
        for (const { key, entry } of DECLARATIONS) {
            const property = resolveProperty(entry.path || key.split('.').pop() as string);

            expect(property.description).toEqual(expect.any(String));
            expect((property.description as string).length).toBeGreaterThan(0);
        }
    });

    it('carries the env name and the static default, and omits a process-derived one', () => {
        const port = resolveProperty('core.port');

        expect(port['x-authup-env']).toEqual('PORT');
        expect(port.default).toEqual(3000);

        // rootPath defaults to the cwd, which is no value to publish.
        const rootPath = resolveProperty('rootPath');

        expect(rootPath).not.toHaveProperty('default');
    });

    it('publishes the event rollup retention, forever by default', () => {
        const retention = resolveProperty('core.eventLogAggregateRetentionDays');

        expect(retention['x-authup-env']).toEqual('EVENT_LOG_AGGREGATE_RETENTION_DAYS');
        expect(retention.default).toEqual(0);
    });

    it('publishes the event feed settle window, ten seconds by default', () => {
        const settle = resolveProperty('core.eventLogFeedSettleSeconds');

        expect(settle['x-authup-env']).toEqual('EVENT_LOG_FEED_SETTLE_SECONDS');
        expect(settle.default).toEqual(10);
    });

    it('represents an enum type', () => {
        expect(resolveProperty('core.certificateSource').enum)
            .toEqual(['disabled', 'standard', 'forwarded']);
    });
});

describe('expandToOrigins', () => {
    it('expands a bare host to both schemes and keeps an explicit one', () => {
        expect(expandToOrigins('hub.local')).toEqual(['http://hub.local', 'https://hub.local']);
        expect(expandToOrigins('https://hub.local')).toEqual(['https://hub.local']);
    });
});
