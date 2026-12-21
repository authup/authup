/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { SchemaInput } from 'confinity';
import { findUnknownSchemaPaths, readConfigFiles, readSchemaFromFileTree } from 'confinity';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import {
    FILE_EXTENSIONS,
    FILE_NAME,
} from '../constants.ts';
import type { ConfigReadFsOptions } from './types.ts';
import type { ObjectLiteral } from '@authup/kit';
import { SCHEMA } from '../schema.ts';
import type { AuthupConfig } from '../types.ts';

/**
 * One file, `authup.yml`, never a family: the candidates are named, one per
 * extension, and a candidate that does not exist is skipped. Each document is
 * read from its root.
 */
const CANDIDATES = [...FILE_EXTENSIONS]
    .map((extension) => `${FILE_NAME}.${extension}`)
    .sort();

function isPlainObject(input: unknown) : input is Record<string, unknown> {
    return typeof input === 'object' && input !== null && !Array.isArray(input);
}

/**
 * Two documents (an `authup.yml` next to an `authup.json`) merge, the later
 * one in file name order winning; an array is one value.
 */
function mergeTrees(target: Record<string, unknown>, source: Record<string, unknown>) : Record<string, unknown> {
    const output : Record<string, unknown> = { ...target };

    for (const [key, value] of Object.entries(source)) {
        const current = output[key];

        output[key] = isPlainObject(current) && isPlainObject(value) ?
            mergeTrees(current, value) :
            value;
    }

    return output;
}

function toExtension(name: string) : string {
    return name.slice(name.lastIndexOf('.') + 1);
}

/**
 * A file DISCOVERY would have picked up before and does not now: an
 * `authup.conf`, or the per-component `authup.<name>.<ext>` family in any
 * format. Scoped to the `authup.` prefix, because the directory it scans is
 * the working directory and holds files belonging to other programs.
 */
function isRetiredConfigFileName(name: string) : boolean {
    if (!name.startsWith(`${FILE_NAME}.`)) {
        return false;
    }

    const extension = toExtension(name);

    if (extension === 'conf') {
        return true;
    }

    if (!FILE_EXTENSIONS.includes(extension)) {
        return false;
    }

    return name.slice(0, -(extension.length + 1)) !== FILE_NAME;
}

/**
 * A file the operator NAMED, where the prefix says nothing: `.conf` is the
 * retired FORMAT whatever the file is called.
 */
function isRetiredConfigFilePath(filePath: string) : boolean {
    const name = path.basename(filePath);

    return toExtension(name) === 'conf' || isRetiredConfigFileName(name);
}

const RETIRED_FILE_HINT = `The authup.conf family is no longer read. Rewrite the configuration as ${FILE_NAME}.yml; the deployment-wide keys (publicUrl, db, redis, smtp, trustedOrigins, theme) moved out of the server.core section.`;

const warnedAboutDirectories = new Set<string>();

/**
 * A file left in the discovery directory is not read, which is invisible from
 * the outside (the server simply boots on its defaults), so say it once. Once
 * per directory, since a command may read the document more than once.
 */
function warnAboutRetiredConfigFiles(cwd?: string) {
    const directory = cwd || process.cwd();

    if (warnedAboutDirectories.has(directory)) {
        return;
    }

    let entries : string[];

    try {
        entries = fs.readdirSync(directory);
    } catch {
        return;
    }

    const retired = entries.filter(isRetiredConfigFileName);

    if (retired.length === 0) {
        return;
    }

    warnedAboutDirectories.add(directory);

    // eslint-disable-next-line no-console
    console.warn(`[authup] ${retired.join(', ')} is not read. ${RETIRED_FILE_HINT}`);
}

/**
 * A file the operator NAMED is a different case from one left lying around:
 * it would load, and the keys that moved out of the server.core section would
 * be dropped in silence. A configuration that is half applied is worse than
 * none, since what it silently drops is the issuer, the database connection
 * and the redirect allowlist, so refuse it instead of warning.
 */
function assertNoRetiredConfigFile(file: string | string[]) {
    const files = Array.isArray(file) ? file : [file];

    const retired = files.filter(isRetiredConfigFilePath);

    if (retired.length === 0) {
        return;
    }

    throw new Error(`${retired.join(', ')} can not be loaded. ${RETIRED_FILE_HINT}`);
}

/**
 * The configuration document as it was written, before any key is resolved
 * onto a Config key. `config validate` needs it to report what the read
 * deliberately ignores.
 */
export async function readConfigFileTree<T extends ObjectLiteral>(
    options: ConfigReadFsOptions<T> = {},
) : Promise<{ tree: unknown, files: string[] }> {
    let files : string[];

    if (options.file) {
        assertNoRetiredConfigFile(options.file);

        files = Array.isArray(options.file) ? options.file : [options.file];

        // Upstream: tada5hi/confinity#144 (local check until `files` can mark a file as required)
        // confinity skips a named file that does not exist; one the operator
        // named explicitly is an error.
        for (const file of files) {
            const filePath = path.resolve(options.cwd || process.cwd(), file);

            if (!fs.existsSync(filePath)) {
                throw new Error(`The configuration file ${filePath} does not exist.`);
            }
        }
    } else {
        files = CANDIDATES;
    }

    // confinity's file reading (module unwrap, non-object skip, prototype key
    // stripping, a parse failure wrapped in a `LoadError` naming the file)
    // without its schema: the document is wanted as it was written, before
    // any key is validated.
    const documents = await readConfigFiles(files, { cwd: options.cwd });

    if (!options.file) {
        warnAboutRetiredConfigFiles(options.cwd);
    }

    return {
        tree: documents.reduce<Record<string, unknown>>((tree, document) => mergeTrees(tree, document.data), {}),
        files: documents.map((document) => document.file),
    };
}

export async function readConfigRawFromFS<T extends ObjectLiteral>(
    schema: SchemaInput<T>,
    options: ConfigReadFsOptions<T> = {},
) : Promise<Partial<T>> {
    const { tree } = await readConfigFileTree(options);

    // No prefix: every entry of the selection carries the absolute path its
    // one declaration spells.
    return readSchemaFromFileTree(tree, schema);
}

export type ConfigFileInspection = {
    /**
     * The files the read actually loaded. Empty means the configuration came
     * from the environment alone, which is a valid deployment and a mistyped
     * directory alike.
     */
    files: string[],
    /**
     * The paths the document holds that no Config key claims: a key left at a
     * retired location, or a typo. The read itself is permissive (an
     * unclaimed path is skipped, so a document written for a newer version
     * still boots), which is exactly what makes the two indistinguishable at
     * runtime.
     */
    unknown: string[]
};

/**
 * What `config validate` reports about the file itself, as opposed to the
 * configuration the file resolves to.
 *
 * Checked against the WHOLE document, not this service's selection: one
 * `authup.yml` configures every service in the deployment, so a key a console
 * service reads is not an unknown one just because server-core does not read
 * it. Every entry carries its absolute path, so the pass needs no prefix.
 */
export async function inspectConfigFile<T extends ObjectLiteral>(
    options: ConfigReadFsOptions<T> = {},
) : Promise<ConfigFileInspection> {
    const { tree, files } = await readConfigFileTree(options);

    return {
        files,
        // The document type is supplied rather than inferred: inference
        // runs backwards through the mapped `SchemaInput<T>`, and a derived
        // key's entry declares `default?: undefined`, so it reconstructs
        // `publicUrl` and `db` as `undefined` and then rejects the registry
        // that produced it.
        unknown: findUnknownSchemaPaths<AuthupConfig>(tree, SCHEMA),
    };
}
