/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyTypeDefinition, RemotePolicy } from '@authup/access';
import {
    BuiltInPolicyType,
    REMOTE_POLICY_TYPE,
    createRemotePolicyType,
    isPolicyTypeDefinition,
} from '@authup/access';
import { REALM_MASTER_NAME } from '@authup/core-kit';
import { isObject } from '@authup/kit';
import type { Logger } from '@authup/server-kit';
import type { IContainer } from 'eldin';
import { read } from 'locter';
import type { IModule } from 'orkos';
import { PolicyEntity } from '../../../adapters/database/domains/policy/entity.ts';
import { RealmEntity } from '../../../adapters/database/domains/realm/entity.ts';
import type { IPolicyTypeRegistry } from '../../../core/index.ts';
import { PolicyTypeRegistry, isRealmCipherBlob } from '../../../core/index.ts';
import { describeError } from '../../../utils/error.ts';
import { ConfigInjectionKey } from '../config/index.ts';
import { ModuleName } from '../constants.ts';
import { DatabaseInjectionKey } from '../database/index.ts';
import { LoggerInjectionKey } from '../logger/index.ts';
import { OAuth2InjectionToken } from '../oauth2/constants.ts';
import { createRemotePolicyAuthorization } from './authorization.ts';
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

            definitions.push(createRemotePolicyType({
                origins: config.policyEndpointOrigins,
                authorization: createRemotePolicyAuthorization({ reveal: createSecretRevealer(container) }),
                onError: ({ url, error }) => logger.warn(describeError(error, `The policy endpoint ${url} gave no decision.`)),
            }));

            container.register(PolicyTypeRegistryInjectionKey, { useValue: new PolicyTypeRegistry(definitions) });
        }

        await warnUnregisteredTypes(container, container.resolve(PolicyTypeRegistryInjectionKey), logger);
    }
}

/**
 * Decrypts a secret a policy stores, under the key of the policy's realm (the
 * master realm's for a global policy), as the policy service encrypted it.
 * A plaintext (a provisioned policy) passes as is. The cipher is resolved on
 * first use: it is registered by a module that depends on this one.
 */
function createSecretRevealer(container: IContainer) {
    let masterRealmId : Promise<string> | undefined;

    const resolveMasterRealmId = () => {
        if (!masterRealmId) {
            masterRealmId = container.resolve(DatabaseInjectionKey.DataSource)
                .getRepository(RealmEntity)
                .findOneByOrFail({ name: REALM_MASTER_NAME })
                .then((realm) => realm.id);

            masterRealmId.catch(() => {
                masterRealmId = undefined;
            });
        }

        return masterRealmId;
    };

    return async (value: string, policy: RemotePolicy) : Promise<string> => {
        if (!isRealmCipherBlob(value)) {
            return value;
        }

        const { realmId } = policy as RemotePolicy & { realmId?: string | null };

        return container.resolve(OAuth2InjectionToken.RealmCipher)
            .decrypt(value, realmId || await resolveMasterRealmId());
    };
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
