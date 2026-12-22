/*
 * Copyright (c) 2022-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ConfigIssue, SchemaInput } from 'confinity';
import { ConfigError, safeReadSchemaFromEnv } from 'confinity';
import { InvalidValueError } from 'envix';
import type { ObjectLiteral } from '@authup/kit';
import type { ConfigEnvReadResult, ConfigReadEvnOptions } from './types.ts';

/**
 * Every variable of the schema, read in one pass: a variable that cannot be
 * read (a malformed number, a blank secret, an unreadable `*_FILE`) is an
 * issue instead of a throw, so an operator sees all of them at once.
 *
 * Only envix's own message is repeated, which names the variable and never
 * its value; whatever a custom reader threw may quote the value.
 */
export function safeReadConfigRawFromEnv<I extends ObjectLiteral>(
    schema: SchemaInput<I>,
) : ConfigEnvReadResult<I> {
    const { data, failures } = safeReadSchemaFromEnv<I>(schema);

    const issues = failures.map((failure) : ConfigIssue => ({
        path: failure.path,
        env: failure.env,
        code: 'env',
        message: failure.error instanceof InvalidValueError ?
            failure.error.message :
            `The environment variable ${failure.env} could not be read.`,
    }));

    return { data, issues };
}

export function readConfigRawFromEnv<I extends ObjectLiteral>(
    schema: SchemaInput<I>,
    options: ConfigReadEvnOptions<I> = {},
) : Partial<I> {
    const { data, issues } = safeReadConfigRawFromEnv(schema);

    if (issues.length > 0) {
        throw new ConfigError(issues);
    }

    if (options.fn) {
        options.fn(data);
    }

    return data;
}
