/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { SystemPolicyName } from '@authup/core-kit';
import type { Policy } from '@authup/core-kit';
import {
    PolicyRepository,
    PolicyRepositoryAdapter,
    RealmEntity,
} from '../../src/index.ts';
import type { TestHTTPApplication } from '../app/index.ts';

/**
 * Change the names the built-in `user.names.self_manage` denylist refuses,
 * as an operator's provisioning would: the policy API refuses a built-in
 * policy. Answers the names it held, for the caller to restore.
 */
export async function setUserSelfManageDeniedNames(
    suite: TestHTTPApplication,
    update: (names: string[]) => string[],
): Promise<string[]> {
    const repository = new PolicyRepositoryAdapter({
        repository: new PolicyRepository(suite.dataSource),
        realmRepository: suite.dataSource.getRepository(RealmEntity),
    });

    const policy = await repository.findOneByName(SystemPolicyName.USER_NAMES_SELF_MANAGE) as Policy & { names: string[] } | null;

    if (!policy) {
        throw new Error(`The policy ${SystemPolicyName.USER_NAMES_SELF_MANAGE} is not provisioned.`);
    }

    const previous = [...policy.names];

    policy.names = update(previous);

    await repository.save(policy);

    return previous;
}
