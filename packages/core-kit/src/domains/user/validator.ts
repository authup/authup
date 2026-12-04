/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { z } from 'zod';
import { ValidatorGroup } from '@authup/kit';
import { OAuth2UIColorMode } from '@authup/specs';
import { createAttributesSchema } from '../attribute/index.ts';
import { USER_LOCALE_MAX_LENGTH, USER_PASSWORD_MAX_LENGTH, USER_PASSWORD_MIN_LENGTH } from './constants.ts';
import type { User } from './entity.ts';
import type { UserValidatorOptions } from './types.ts';
import { isUserNameValid } from './utils.ts';

export class UserValidator extends Container<User> {
    declare protected options: UserValidatorOptions;

    constructor(options: UserValidatorOptions = {}) {
        super(options);
    }

    protected override initialize() {
        super.initialize();

        const nameValidator = createValidator(
            z
                .string()
                .trim()
                .toLowerCase()
                .min(3)
                .max(128)
                .check((ctx) => {
                    try {
                        isUserNameValid(ctx.value, { throwOnFailure: true });
                    } catch (e) {
                        ctx.issues.push({
                            input: ctx.value,
                            code: 'custom',
                            message: e instanceof Error ? e.message : 'The user name is not valid.',
                        });
                    }
                }),
        );

        this.mount(
            'name',
            { group: [ValidatorGroup.CREATE, ValidatorGroup.PROVISIONING] },
            nameValidator,
        );
        this.mount(
            'name',
            {
                group: ValidatorGroup.UPDATE,
                optional: true,
            },
            nameValidator,
        );

        this.mount(
            'nameLocked',
            { optional: true },
            createValidator(z.boolean()),
        );

        // ----------------------------------------------

        this.mount(
            'firstName',
            { optional: true },
            createValidator(z.string().min(3).max(128).nullable()),
        );

        this.mount(
            'lastName',
            { optional: true },
            createValidator(z.string().min(3).max(128).nullable()),
        );

        // ----------------------------------------------

        this.mount(
            'displayName',
            { optional: true },
            createValidator(z.string().min(3).max(256).nullable()),
        );

        // ----------------------------------------------

        const emailValidator = createValidator(
            z.email()
                .trim()
                .toLowerCase()
                .regex(/^[^A-Z]+$/, 'Email must be lowercase.'),
        );

        this.mount(
            'email',
            { group: ValidatorGroup.CREATE },
            emailValidator,
        );
        this.mount(
            'email',
            {
                optional: true,
                group: ValidatorGroup.UPDATE,
            },
            emailValidator,
        );
        // provisioning: email is optional — the user synchronizer backfills
        // a placeholder when omitted
        this.mount(
            'email',
            {
                optional: true,
                group: ValidatorGroup.PROVISIONING,
            },
            emailValidator,
        );

        // ----------------------------------------------

        this.mount(
            'password',
            { optional: true },
            createValidator(
                z.string()
                    .min(this.options.passwordMinLength ?? USER_PASSWORD_MIN_LENGTH)
                    .max(USER_PASSWORD_MAX_LENGTH),
            ),
        );

        // ----------------------------------------------

        this.mount(
            'active',
            { optional: true },
            createValidator(z.boolean()),
        );

        // Admin-settable, like `active`, so an operator can vouch for an address
        // an activation round-trip never covered. Denied on the self-edit path
        // by `system.user-names-self-manage` (#3519).
        this.mount(
            'emailVerified',
            { optional: true },
            createValidator(z.boolean()),
        );

        this.mount(
            'nameLocked',
            { optional: true },
            createValidator(z.boolean()),
        );

        // A user keeps the realm it was created in. UPDATE deliberately has no
        // mount, so a submitted realmId is stripped instead of moving the row:
        // the junction tables (user_role.user_realm_id,
        // user_permission.user_realm_id, identity_provider_account.user_realm_id)
        // and every per-user child table (sessions, consents, attributes,
        // authenticators) denormalize the realm, and a move would strand all of
        // them in the old realm.
        this.mount(
            'realmId',
            {
                group: [ValidatorGroup.CREATE, ValidatorGroup.PROVISIONING],
                optional: true,
            },
            createValidator(z.uuid().nullable()),
        );

        // Unlike realmId above, a folder is not fixed at creation: a user
        // moves between folders, so every group may write it.
        this.mount(
            'pathId',
            { optional: true },
            createValidator(z.uuid().nullable()),
        );

        this.mount(
            'status',
            { optional: true },
            createValidator(z.string().min(3).max(256).nullable()),
        );

        this.mount(
            'statusMessage',
            { optional: true },
            createValidator(z.string().min(3).max(256).nullable()),
        );

        this.mount(
            'locale',
            { optional: true },
            createValidator(z.string().max(USER_LOCALE_MAX_LENGTH).regex(/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{1,8})*$/).nullable()),
        );

        this.mount(
            'colorMode',
            { optional: true },
            createValidator(z.enum(OAuth2UIColorMode).nullable()),
        );

        this.mount(
            'attributes',
            { optional: true },
            createValidator(createAttributesSchema()),
        );
    }
}
