/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AuthupConfig, ConfigReadFsOptions } from '@authup/server-config';
import {
    JSON_SCHEMA_ENV_KEY,
    SCHEMA,
    inspectConfigFile,
    readConfigFileTree,
    safeReadConfigRawFromEnv,
} from '@authup/server-config';
import {
    buildSchemaJSONSchema,
    mergeSchemaData,
    mountSchema,
    readSchemaFromFileTree,
} from 'confinity';
import { describeConfigError, readConfig } from '@authup/server-core';
import { defineCommand } from 'citty';
import process from 'node:process';
import { Container, stringifyPath } from 'validup';
import type { ValidupError } from 'validup';

function collectIssueLines(issues: ValidupError['issues'], output: string[] = []) : string[] {
    for (const issue of issues) {
        if (issue.type === 'group' && issue.issues.length > 0) {
            collectIssueLines(issue.issues, output);

            continue;
        }

        output.push(`  ${stringifyPath(issue.path)}: ${issue.message}`);
    }

    return output;
}

/**
 * Check every key of the document against the zod type its one declaration
 * carries, not just the ones a single service reads: an operator writes one
 * file for the whole deployment, so a value a console service will reject has
 * to be reported here.
 *
 * A variable that cannot be read and a value that is refused are reported
 * together, so one run names everything there is to fix.
 */
async function validateDocument(configFs: ConfigReadFsOptions) : Promise<string[]> {
    const { tree } = await readConfigFileTree({ ...configFs });
    const env = safeReadConfigRawFromEnv<AuthupConfig>(SCHEMA);

    const container = new Container<AuthupConfig>();

    mountSchema(container, SCHEMA);

    const result = await container.safeRun(mergeSchemaData<AuthupConfig>(
        SCHEMA,
        readSchemaFromFileTree<AuthupConfig>(tree, SCHEMA),
        env.data,
    ));

    const lines = env.issues.map((issue) => `  ${issue.path}: ${issue.message}`);

    if (!result.success) {
        collectIssueLines(result.error.issues, lines);
    }

    return lines;
}

export function defineCLIConfigCommand(
    configFs: ConfigReadFsOptions = {},
) {
    return defineCommand({
        meta: {
            name: 'config',
            description: 'Inspect the configuration the deployment would read.',
        },
        subCommands: {
            validate: defineCommand({
                meta: {
                    name: 'validate',
                    description: 'Read the configuration file and the environment, and report what does not hold.',
                },
                async run() {
                    try {
                        // The file itself first: what it holds that nothing
                        // reads, and whether it was found at all. The read
                        // below reports neither, because it skips what it does
                        // not claim and an absent file is a valid deployment.
                        const { files, unknown } = await inspectConfigFile({ ...configFs });

                        if (files.length === 0 && (configFs.cwd || configFs.file)) {
                            // Named a place and nothing was there: reporting
                            // the environment as valid would answer a question
                            // the operator did not ask.
                            // eslint-disable-next-line no-console
                            console.error(`No configuration file was found in ${configFs.cwd || process.cwd()}.`);
                            process.exit(1);
                        }

                        if (unknown.length > 0) {
                            const paths = unknown.map((entry) => `  ${entry}`).join('\n');

                            // eslint-disable-next-line no-console
                            console.error(`The configuration file holds options that are not read.\n${paths}`);
                            process.exit(1);
                        }

                        // Every key of the document next, including the ones
                        // only a console service reads, and every variable
                        // that cannot be read.
                        const lines = await validateDocument(configFs);

                        if (lines.length > 0) {
                            // eslint-disable-next-line no-console
                            console.error(`The configuration is invalid.\n${lines.join('\n')}`);
                            process.exit(1);

                            return;
                        }

                        // and then server-core's own read, because normalizing
                        // it is where the cross-section invariants live (a
                        // console url on another origin, a throttle without an
                        // event log). The document pass above carries none of
                        // them: a zod type only ever sees its own key.
                        await readConfig({ env: true, fs: { ...configFs } });
                    } catch (e) {
                        // eslint-disable-next-line no-console
                        console.error(describeConfigError(e));
                        process.exit(1);
                    }
                },
            }),
            schema: defineCommand({
                meta: {
                    name: 'schema',
                    description: 'Print the JSON Schema of the configuration file.',
                },
                run() {
                    const schema = buildSchemaJSONSchema(
                        SCHEMA,
                        { title: 'Authup configuration', envKey: JSON_SCHEMA_ENV_KEY },
                    );

                    // The docs workflow redirects this stream into
                    // docs/src/public/schema/config.json, so the document has
                    // to be the only thing on stdout.
                    // eslint-disable-next-line no-console
                    console.log(JSON.stringify(schema, null, 4));
                },
            }),
        },
    });
}
