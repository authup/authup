/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyTypeDefinition } from '@authup/access';
import {
    BuiltInPolicyType,
    REMOTE_POLICY_TYPE,
    createRemotePolicyType,
    isPolicyTypeDefinition,
} from '@authup/access';
import { isObject } from '@authup/kit';
import type { Logger } from '@authup/server-kit';
import type { IContainer } from 'eldin';
import { read } from 'locter';
import type { IModule } from 'orkos';
import { getMetadataArgsStorage } from 'typeorm';
import { PolicyEntity } from '../../../adapters/database/domains/index.ts';
import type { IPolicyTypeRegistry } from '../../../core/index.ts';
import { IDENTITY_PROVIDER_SECRET_ATTRIBUTES, PolicyTypeRegistry } from '../../../core/index.ts';
import { describeError } from '../../../utils/error.ts';
import { ConfigInjectionKey } from '../config/index.ts';
import { ModuleName } from '../constants.ts';
import { DatabaseInjectionKey } from '../database/index.ts';
import { LoggerInjectionKey } from '../logger/index.ts';
import { createPolicyEndpointAuthorization } from './authorization.ts';
import { PolicyTypeRegistryInjectionKey } from './constants.ts';

/**
 * Registers the process's policy types: the built-in ones plus every type the
 * modules named by `policyTypes` export. A pre-registered registry wins
 * (the test seam). A module that does not load, exports no definition, or
 * defines a type another module or a built-in already defines fails the boot.
 */
export class PolicyModule implements IModule {
    readonly name: string;

    readonly dependencies: string[];

    constructor() {
        this.name = ModuleName.POLICY;
        this.dependencies = [ModuleName.CONFIG, ModuleName.LOGGER, ModuleName.DATABASE];
    }

    async setup(container: IContainer): Promise<void> {
        const logger = container.resolve(LoggerInjectionKey);

        if (!container.has(PolicyTypeRegistryInjectionKey)) {
            const config = container.resolve(ConfigInjectionKey);
            const definitions = await loadPolicyTypes(config.policyTypes);

            // the remote type exists only where a decision point is configured
            if (Object.keys(config.policyEndpoints).length > 0) {
                definitions.push(createRemotePolicyType({
                    endpoints: config.policyEndpoints,
                    withheldProperties: collectWithheldProperties(),
                    authorization: createPolicyEndpointAuthorization(config.policyEndpoints),
                    onError: ({ endpoint, error }) => logger.warn(describeError(error, `The policy endpoint ${endpoint} gave no decision.`)),
                }));
            }

            container.register(PolicyTypeRegistryInjectionKey, { useValue: new PolicyTypeRegistry(definitions) });
        }

        await warnUnregisteredTypes(container, container.resolve(PolicyTypeRegistryInjectionKey), logger);
    }
}

/**
 * The record fields no remote policy may send: every column a read leaves out
 * (`select: false`, read off typeorm's metadata as `EntitySubscriber` does)
 * and the identity provider secrets, which are attribute rows. By name alone,
 * since a policy may name no resource.
 */
function collectWithheldProperties() : string[] {
    return [
        ...getMetadataArgsStorage().columns
            .filter((column) => column.options.select === false)
            .map((column) => column.propertyName),
        ...IDENTITY_PROVIDER_SECRET_ATTRIBUTES,
    ];
}

async function loadPolicyTypes(specifiers: string[]) : Promise<PolicyTypeDefinition[]> {
    const owners = new Map<string, string>(
        [
            ...Object.values(BuiltInPolicyType).map((type) : [string, string] => [type, 'the built-in types']),
            [REMOTE_POLICY_TYPE, 'the built-in AuthZEN type'],
        ],
    );
    const output : PolicyTypeDefinition[] = [];

    for (const specifier of specifiers) {
        let raw : unknown;

        try {
            raw = await read(specifier);
        } catch (e) {
            throw new Error(`The policy type module "${specifier}" could not be loaded.`, { cause: e });
        }

        const exported = isObject(raw) && 'default' in raw ? raw.default : raw;
        const items = Array.isArray(exported) ? exported : [exported];

        if (items.length === 0) {
            throw new Error(`The policy type module "${specifier}" exports no policy type.`);
        }

        for (const item of items) {
            if (!isPolicyTypeDefinition(item)) {
                throw new Error(
                    `The policy type module "${specifier}" must export a policy type definition ` +
                    '(definePolicyType of @authup/access) or an array of them.',
                );
            }

            const owner = owners.get(item.type);

            if (owner) {
                throw new Error(`The policy type "${item.type}" of "${specifier}" is already defined by ${owner}.`);
            }

            owners.set(item.type, `"${specifier}"`);
            output.push(item);
        }
    }

    return output;
}

/**
 * A stored policy of a type nothing registers evaluates as a deny: say so
 * once per type at boot, since every request otherwise denies silently.
 */
async function warnUnregisteredTypes(
    container: IContainer,
    registry: IPolicyTypeRegistry,
    logger: Logger,
) : Promise<void> {
    try {
        const dataSource = container.resolve(DatabaseInjectionKey.DataSource);
        const rows : { type: string, count: string | number }[] = await dataSource
            .getRepository(PolicyEntity)
            .createQueryBuilder('policy')
            .select('policy.type', 'type')
            .addSelect('COUNT(*)', 'count')
            .groupBy('policy.type')
            .getRawMany();

        for (const row of rows) {
            if (!registry.get(row.type)) {
                logger.warn(
                    `${Number(row.count)} stored policies have the type "${row.type}", which no module registers: ` +
                    'they deny until the type is registered.',
                );
            }
        }
    } catch (e) {
        logger.warn(describeError(e, 'Counting the stored policy types failed.'));
    }
}
