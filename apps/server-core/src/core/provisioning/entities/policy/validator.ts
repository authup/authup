/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PolicyValidator, SystemPolicyName  } from '@authup/core-kit';
import { BuiltInPolicyType } from '@authup/access';
import { createValidator } from '@validup/zod';
import type { ContainerInput, ContainerRunOptions } from 'validup';
import { Container, ValidupError } from 'validup';
import { defineIssueItem } from '@ebec/core';
import { z } from 'zod';
import { ProvisioningStrategyValidator } from '../../strategy/index.ts';
import type { PathProvisioningRelations } from '../path/index.ts';
import { mountPathRelations } from '../path/utils.ts';
import { createProvisioningEntitiesValidator } from '../utils.ts';
import type { PolicyProvisioningEntity } from './types.ts';

// The names the built-in policies had up to v1.0.0-beta.80 (#3909).
const RENAMED_POLICY_NAMES = new Map<string | undefined, string>([
    ['system.permission-binding', SystemPolicyName.PERMISSION_BINDING],
    ['system.client-owned', SystemPolicyName.CLIENT_OWNED],
    ['system.client-names-self-manage', SystemPolicyName.CLIENT_NAMES_SELF_MANAGE],
    ['system.user-names-self-manage', SystemPolicyName.USER_NAMES_SELF_MANAGE],
]);

export class PolicyProvisioningValidator extends Container<PolicyProvisioningEntity> {
    override async run(
        input?: ContainerInput<PolicyProvisioningEntity>,
        options?: ContainerRunOptions<PolicyProvisioningEntity>,
    ): Promise<PolicyProvisioningEntity> {
        const output = await super.run(input, options);

        // An override under the old name would create an unused policy and leave
        // the default one in force, so a tightened denylist would silently open.
        const renamedTo = RENAMED_POLICY_NAMES.get(output.attributes?.name);

        if (renamedTo) {
            throw new ValidupError([
                defineIssueItem({
                    path: ['attributes', 'name'],
                    message: `The built-in policy was renamed, use ${renamedTo}.`,
                }),
            ]);
        }

        // A composite policy with no children can never be satisfied and makes
        // any permission bound to it permanently un-grantable (#3304). Reject
        // it up front so provisioning fails at config load with a clear
        // message, rather than silently provisioning a "stale" permission that
        // only fails — with an opaque empty-issue error — once evaluated.
        if (
            output.attributes?.type === BuiltInPolicyType.COMPOSITE &&
            (!output.children || output.children.length === 0)
        ) {
            throw new ValidupError([
                defineIssueItem({
                    path: ['children'],
                    message: 'A composite policy must define at least one child policy.',
                }),
            ]);
        }

        return output;
    }

    protected initialize() {
        super.initialize();

        const strategyValidator = new ProvisioningStrategyValidator();

        this.mount('strategy', { optional: true }, strategyValidator);

        const attributesValidator = new PolicyValidator();

        this.mount('attributes', attributesValidator);

        const relationsValidator = new Container<PathProvisioningRelations>();

        mountPathRelations(relationsValidator);

        this.mount('relations', { optional: true }, relationsValidator);

        this.mount('extraAttributes', { optional: true }, createValidator(
            z.record(z.string(), z.any()),
        ));

        this.mount('children', { optional: true }, createProvisioningEntitiesValidator(this));
    }
}
