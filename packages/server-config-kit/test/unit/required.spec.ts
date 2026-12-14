/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { Envix, InvalidValueError, NotSetError } from 'envix';
import {
    describe,
    expect,
    it,
} from 'vitest';
import { z } from 'zod';
import {
    assertSchemaRequired,
    buildSchemaDefaults,
    defineSchema,
    mergeSchemaData,
    readEnvInt,
    readEnvString,
    readSchemaFromEnv,
    readSchemaFromFileTree,
    resolveSchemaData,
} from '../../src/index.ts';

type Fixture = {
    env: string,
    clientId: string,
    clientSecret: string,
    port: number,
    listener: {
        url: string
    }
};

function createSchema() {
    const listener = defineSchema<Fixture['listener']>({
        url: {
            type: z.string(),
            description: 'The listener url.',
            default: 'http://localhost:3000',
            env: 'LISTENER_URL',
            readEnv: readEnvString,
            required: true,
        },
    }, { pathPrefix: 'listener' });

    return defineSchema<Fixture, 'env'>({
        env: {
            type: z.string(),
            description: 'The environment.',
            env: 'NODE_ENV',
            readEnv: readEnvString,
            resolve: ({ value }) => (value as string | undefined) ?? 'development',
        },
        clientId: {
            type: z.string(),
            description: 'The client id.',
            default: 'system',
            env: 'CLIENT_ID',
            readEnv: readEnvString,
            blank: 'reject',
            required: { when: ({ get }) => get('env') === 'production' },
        },
        clientSecret: {
            type: z.string(),
            description: 'The client secret.',
            default: 'start123',
            env: 'CLIENT_SECRET',
            readEnv: readEnvString,
            required: { when: ({ get }) => get('env') === 'production' },
        },
        port: {
            type: z.number().int(),
            description: 'The port.',
            default: 3000,
            env: 'PORT',
            readEnv: readEnvInt,
            blank: 'reject',
        },
        listener,
    });
}

const createSource = (values: Record<string, string>) => new Envix({ read: (key) => values[key] });

function check(values: Record<string, string>, tree: unknown = undefined) {
    const schema = createSchema();
    const env = readSchemaFromEnv(schema, createSource(values));
    const file = typeof tree === 'undefined' ? undefined : readSchemaFromFileTree(tree, schema);

    const data = mergeSchemaData(schema, buildSchemaDefaults(schema), file ?? {}, env);

    assertSchemaRequired(schema, data, { source: { env, file } });

    return resolveSchemaData(schema, data);
}

function catchError(fn: () => unknown) : unknown {
    try {
        fn();
    } catch (e) {
        return e;
    }

    return undefined;
}

describe('assertSchemaRequired', () => {
    it('should report every missing key in one error', () => {
        const error = catchError(() => check({ NODE_ENV: 'production' }));

        expect(error).toBeInstanceOf(NotSetError);
        expect((error as NotSetError).keys).toEqual(['CLIENT_ID', 'CLIENT_SECRET', 'LISTENER_URL']);
        expect((error as NotSetError).message).toContain('CLIENT_ID');
        expect((error as NotSetError).message).toContain('CLIENT_SECRET');
        expect((error as NotSetError).message).toContain('LISTENER_URL');
    });

    it('should skip a key whose when answers false', () => {
        expect(() => check({ LISTENER_URL: 'http://localhost:3000' })).not.toThrow();
    });

    it('should require an unconditional key whatever when answers elsewhere', () => {
        const error = catchError(() => check({}));

        expect((error as NotSetError).keys).toEqual(['LISTENER_URL']);
    });

    it('should count a value equal to its default as set when a source supplied it', () => {
        expect(() => check({
            NODE_ENV: 'production',
            CLIENT_ID: 'system',
            CLIENT_SECRET: 'start123',
            LISTENER_URL: 'http://localhost:3000',
        })).not.toThrow();
    });

    it('should count a default alone as unset', () => {
        const schema = createSchema();
        const env = readSchemaFromEnv(schema, createSource({ NODE_ENV: 'production', LISTENER_URL: 'http://a' }));
        const data = mergeSchemaData(schema, buildSchemaDefaults(schema), env);

        // the merged document holds the defaults, the source does not
        expect(data.clientSecret).toEqual('start123');

        const error = catchError(() => assertSchemaRequired(schema, data, { source: { env } }));

        expect((error as NotSetError).keys).toEqual(['CLIENT_ID', 'CLIENT_SECRET']);
    });

    it('should accept a value the file supplied, sections included', () => {
        expect(() => check({ NODE_ENV: 'production' }, {
            clientId: 'messenger',
            clientSecret: 'secret',
            listener: { url: 'https://example.com' },
        })).not.toThrow();
    });

    it('should name the variable and the document path when both sources count', () => {
        const error = catchError(() => check({}, {}));

        expect((error as NotSetError).message).toEqual(
            'Required configuration is not set: LISTENER_URL or "listener.url" in the configuration file.',
        );
    });

    it('should count a blank variable that was skipped as unset', () => {
        const error = catchError(() => check({ LISTENER_URL: '' }));

        expect((error as NotSetError).keys).toEqual(['LISTENER_URL']);
    });

    it('should not mutate the data it reads', () => {
        const schema = createSchema();
        const data = { listener: { url: 'http://a' } };

        assertSchemaRequired(schema, data, { source: { env: data } });

        expect(data).toEqual({ listener: { url: 'http://a' } });
    });
});

describe('blank: reject', () => {
    it('should refuse an empty variable naming it', () => {
        const error = catchError(() => readSchemaFromEnv(createSchema(), createSource({ CLIENT_ID: '' })));

        expect(error).toBeInstanceOf(InvalidValueError);
        expect((error as InvalidValueError).keys).toEqual(['CLIENT_ID']);
        expect((error as InvalidValueError).message).toContain('CLIENT_ID');
    });

    it('should refuse a whitespace-only integer', () => {
        const error = catchError(() => readSchemaFromEnv(createSchema(), createSource({ PORT: '  ' })));

        expect(error).toBeInstanceOf(InvalidValueError);
        expect((error as InvalidValueError).keys).toEqual(['PORT']);
    });

    it('should read a set value as usual', () => {
        expect(readSchemaFromEnv(createSchema(), createSource({ PORT: '4000', CLIENT_ID: 'x' })))
            .toMatchObject({ port: 4000, clientId: 'x' });
    });

    it('should keep skipping a blank variable by default', () => {
        expect(readSchemaFromEnv(createSchema(), createSource({ CLIENT_SECRET: '', LISTENER_URL: '' })))
            .toEqual({ listener: {} });
    });
});
