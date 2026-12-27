/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createHash } from 'node:crypto';
import { faker } from '@faker-js/faker';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { ErrorCode } from '@authup/errors';
import { createNoopLogger } from '@authup/server-kit';
import { createAllowAllActor } from '@authup/server-test-kit';
import {
    PASSWORD_RESET_COOLDOWN_SECONDS,
    PASSWORD_RESET_EXPIRES_IN_MINUTES,
} from '../../../../../src/core/identity/password-recovery/constants.ts';
import { PasswordRecoveryService } from '../../../../../src/core/identity/password-recovery/service.ts';
import { UserService } from '../../../../../src/core/entities/user/service.ts';
import { MailTemplateRenderer } from '../../../../../src/core/mail/index.ts';
import { FakeRealmRepository } from '../../entities/realm/fake-repository.ts';
import { FakeUserRepository } from '../../entities/user/fake-repository.ts';
import { FakeMailClient } from '../../helpers/fake-mail-client.ts';
import { FakeSessionManager } from '../../helpers/fake-session-manager.ts';
import { createFakeUser } from '../../../../utils/domains/index.ts';

describe('core/identity/password-recovery/service', () => {
    let repository: FakeUserRepository;
    let realmRepository: FakeRealmRepository;
    let mailClient: FakeMailClient;
    let mailTemplateRenderer: MailTemplateRenderer;

    beforeEach(() => {
        repository = new FakeUserRepository();
        realmRepository = new FakeRealmRepository();
        mailClient = new FakeMailClient();
        mailTemplateRenderer = new MailTemplateRenderer();
    });

    describe('forgotPassword', () => {
        it('should throw when password recovery is not enabled', async () => {
            const service = new PasswordRecoveryService({
                options: { passwordRecoveryEnabled: false },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            await expect(
                service.forgotPassword({ email: faker.internet.email().toLowerCase() }),
            ).rejects.toMatchObject({ code: ErrorCode.PASSWORD_RECOVERY_DISABLED });
        });

        it('should throw when email verification is not enabled', async () => {
            const service = new PasswordRecoveryService({
                options: {
                    passwordRecoveryEnabled: true,
                    emailVerificationEnabled: false,
                },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            await expect(
                service.forgotPassword({ email: faker.internet.email().toLowerCase() }),
            ).rejects.toMatchObject({ code: ErrorCode.EMAIL_VERIFICATION_REQUIRED });
        });

        it('should throw when the realm disables password recovery', async () => {
            Object.assign(realmRepository.getMasterRealm(), { passwordRecoveryEnabled: false });

            const service = new PasswordRecoveryService({
                options: { passwordRecoveryEnabled: true, emailVerificationEnabled: true },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            await expect(
                service.forgotPassword({ email: faker.internet.email().toLowerCase() }),
            ).rejects.toMatchObject({ code: ErrorCode.PASSWORD_RECOVERY_DISABLED });
        });

        it('should throw when the realm switches email verification off', async () => {
            Object.assign(realmRepository.getMasterRealm(), { emailVerificationEnabled: false });

            const service = new PasswordRecoveryService({
                options: { passwordRecoveryEnabled: true, emailVerificationEnabled: true },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            await expect(
                service.forgotPassword({ email: faker.internet.email().toLowerCase() }),
            ).rejects.toMatchObject({ code: ErrorCode.EMAIL_VERIFICATION_REQUIRED });
        });

        it('should answer an unknown user like a known one, without mail', async () => {
            const service = new PasswordRecoveryService({
                options: {
                    passwordRecoveryEnabled: true,
                    emailVerificationEnabled: true,
                },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            const result = await service.forgotPassword({ email: 'nonexistent@example.com' });

            expect(result.resetExpires).toBeDefined();
            expect(mailClient.sent).toHaveLength(0);
        });

        it('should set resetHash and resetExpires and send email', async () => {
            const email = faker.internet.email().toLowerCase();
            const masterRealm = realmRepository.getMasterRealm();

            repository.seed([createFakeUser({
                name: 'test-user',
                email,
                realmId: masterRealm.id,
            })]);

            const service = new PasswordRecoveryService({
                options: {
                    passwordRecoveryEnabled: true,
                    emailVerificationEnabled: true,
                },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            const result = await service.forgotPassword({ email });

            expect(result.resetExpires).toBeDefined();
            expect(mailClient.sent).toHaveLength(1);
            expect(mailClient.sent[0]).toMatchObject({ to: email });
            expect(mailClient.sent[0].subject).toContain('Reset');

            const user = await repository.findOneBy({
                email,
                realmId: masterRealm.id,
            });

            expect(user!.resetHash).toBeDefined();
            expect(user!.resetHash).not.toBeNull();
            expect(user!.resetExpires).toBeDefined();
        });

        it('should store only a digest of the mailed reset code', async () => {
            const masterRealm = realmRepository.getMasterRealm();
            const entity = repository.seed(createFakeUser({
                name: 'digest-user',
                realmId: masterRealm.id,
            }));

            const service = new PasswordRecoveryService({
                options: {
                    passwordRecoveryEnabled: true,
                    emailVerificationEnabled: true,
                },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            await service.forgotPassword({ name: 'digest-user' });

            const code = mailClient.sent[0].text!.match(/[0-9a-f]{64}/)![0];
            const saved = await repository.findOneById(entity.id);

            expect(saved!.resetHash).toEqual(createHash('sha256').update(code).digest('hex'));

            await expect(service.resetPassword({
                name: 'digest-user',
                token: saved!.resetHash!,
                password: 'newpass12345',
            })).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });

            await expect(service.resetPassword({
                name: 'digest-user',
                token: code,
                password: 'newpass12345',
            })).resolves.toBeDefined();
        });

        describe('cooldown', () => {
            const startedAt = new Date('2026-01-01T12:00:00.000Z').getTime();
            const expiry = 1000 * 60 * PASSWORD_RESET_EXPIRES_IN_MINUTES;

            beforeEach(() => {
                vi.useFakeTimers({ toFake: ['Date'] });
                vi.setSystemTime(startedAt);
            });

            afterEach(() => {
                vi.useRealTimers();
            });

            it('should send one mail per account within the cooldown and keep the pending code', async () => {
                const masterRealm = realmRepository.getMasterRealm();
                const entity = repository.seed(createFakeUser({
                    name: 'cooldown-user',
                    realmId: masterRealm.id,
                }));

                const service = new PasswordRecoveryService({
                    options: {
                        passwordRecoveryEnabled: true,
                        emailVerificationEnabled: true,
                    },
                    mailClient,
                    mailTemplateRenderer,
                    repository,
                    realmRepository,
                });

                const first = await service.forgotPassword({ name: 'cooldown-user' });
                const issued = await repository.findOneById(entity.id);
                const { resetHash, resetExpires } = issued!;

                expect(mailClient.sent).toHaveLength(1);

                vi.setSystemTime(startedAt + 10_000);

                const throttled = await service.forgotPassword({ name: 'cooldown-user' });
                const unknown = await service.forgotPassword({ name: 'cooldown-nobody' });

                expect(mailClient.sent).toHaveLength(1);

                const kept = await repository.findOneById(entity.id);

                expect(kept!.resetHash).toEqual(resetHash);
                expect(kept!.resetExpires).toEqual(resetExpires);

                expect(Object.keys(throttled)).toEqual(Object.keys(first));
                expect(throttled).toEqual(unknown);
                expect(new Date(throttled.resetExpires).getTime()).toEqual(startedAt + 10_000 + expiry);

                vi.setSystemTime(startedAt + ((PASSWORD_RESET_COOLDOWN_SECONDS + 1) * 1000));

                await service.forgotPassword({ name: 'cooldown-user' });

                expect(mailClient.sent).toHaveLength(2);

                const renewed = await repository.findOneById(entity.id);

                expect(renewed!.resetHash).not.toEqual(resetHash);
            });

            it('should send one mail for a burst of requests arriving together', async () => {
                const masterRealm = realmRepository.getMasterRealm();

                repository.seed(createFakeUser({
                    name: 'burst-user',
                    realmId: masterRealm.id,
                }));

                const service = new PasswordRecoveryService({
                    options: {
                        passwordRecoveryEnabled: true,
                        emailVerificationEnabled: true,
                    },
                    mailClient,
                    mailTemplateRenderer,
                    repository,
                    realmRepository,
                });

                const results = await Promise.all(
                    Array.from({ length: 5 }, () => service.forgotPassword({ name: 'burst-user' })),
                );

                expect(mailClient.sent).toHaveLength(1);
                expect(repository.transactionOptions).toEqual({ lock: 'write-non-key' });

                for (const result of results) {
                    expect(result).toEqual(results[0]);
                }
            });

            it('should put a pending code back when the mail for a new one cannot be sent', async () => {
                const masterRealm = realmRepository.getMasterRealm();
                const resetHash = createHash('sha256').update('pending-code').digest('hex');
                const resetExpires = new Date(startedAt + (20 * 60 * 1000)).toISOString();
                const entity = repository.seed(createFakeUser({
                    name: 'pending-user',
                    realmId: masterRealm.id,
                    resetHash,
                    resetExpires,
                }));

                mailClient.failNext(new Error('SMTP error'));

                const service = new PasswordRecoveryService({
                    options: {
                        passwordRecoveryEnabled: true,
                        emailVerificationEnabled: true,
                    },
                    mailClient,
                    mailTemplateRenderer,
                    repository,
                    realmRepository,
                });

                await expect(service.forgotPassword({ name: 'pending-user' }))
                    .rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });

                const kept = await repository.findOneById(entity.id);

                expect(kept!.resetHash).toEqual(resetHash);
                expect(kept!.resetExpires).toEqual(resetExpires);

                await service.forgotPassword({ name: 'pending-user' });

                expect(mailClient.sent).toHaveLength(1);
            });
        });

        it('should accept name instead of email for lookup', async () => {
            const masterRealm = realmRepository.getMasterRealm();

            repository.seed([createFakeUser({
                name: 'forgot-user',
                realmId: masterRealm.id,
            })]);

            const service = new PasswordRecoveryService({
                options: {
                    passwordRecoveryEnabled: true,
                    emailVerificationEnabled: true,
                },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            const result = await service.forgotPassword({ name: 'forgot-user' });

            expect(result.resetExpires).toBeDefined();
        });

        it('should localize the reset mail and mention the expiry window', async () => {
            const email = faker.internet.email().toLowerCase();
            const masterRealm = realmRepository.getMasterRealm();

            repository.seed([createFakeUser({
                name: 'locale-user',
                email,
                realmId: masterRealm.id,
            })]);

            const service = new PasswordRecoveryService({
                options: {
                    passwordRecoveryEnabled: true,
                    emailVerificationEnabled: true,
                },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            await service.forgotPassword({ email }, { locale: 'fr' });

            expect(mailClient.sent).toHaveLength(1);
            expect(mailClient.sent[0].subject).toEqual('Réinitialisez votre mot de passe');
            expect(mailClient.sent[0].text).toContain('30 minutes');
        });

        it('should set resetExpires to ~30 minutes from now', async () => {
            const email = faker.internet.email().toLowerCase();
            const masterRealm = realmRepository.getMasterRealm();

            repository.seed([createFakeUser({
                name: 'timer-user',
                email,
                realmId: masterRealm.id,
            })]);

            const service = new PasswordRecoveryService({
                options: {
                    passwordRecoveryEnabled: true,
                    emailVerificationEnabled: true,
                },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            const before = Date.now();
            const result = await service.forgotPassword({ email });
            const after = Date.now();

            const expires = new Date(result.resetExpires).getTime();
            const thirtyMinutes = 1000 * 60 * 30;

            expect(expires).toBeGreaterThanOrEqual(before + thirtyMinutes - 1000);
            expect(expires).toBeLessThanOrEqual(after + thirtyMinutes + 1000);
        });

        it('should log why the reset mail could not be sent', async () => {
            repository.seed(createFakeUser({
                name: 'mail-log-user',
                realmId: realmRepository.getMasterRealm().id,
            }));
            mailClient.failNext(new Error('self-signed certificate'));

            const logger = createNoopLogger();
            const error = vi.spyOn(logger, 'error');
            const service = new PasswordRecoveryService({
                options: { passwordRecoveryEnabled: true, emailVerificationEnabled: true },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
                logger,
            });

            await expect(service.forgotPassword({ name: 'mail-log-user' }))
                .rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });

            expect(error).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('self-signed certificate'));
        });

        it('should store nothing when the mail cannot be sent', async () => {
            const email = faker.internet.email().toLowerCase();
            const masterRealm = realmRepository.getMasterRealm();
            const entity = repository.seed(createFakeUser({
                name: 'mail-fail-user',
                email,
                realmId: masterRealm.id,
            }));

            mailClient.failNext(new Error('SMTP error'));

            const service = new PasswordRecoveryService({
                options: {
                    passwordRecoveryEnabled: true,
                    emailVerificationEnabled: true,
                },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            await expect(service.forgotPassword({ email })).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });

            const user = await repository.findOneById(entity.id);

            expect(user!.resetHash ?? null).toBeNull();
            expect(user!.resetExpires ?? null).toBeNull();
            expect(user!.updatedAt).toEqual(entity.updatedAt);
        });
    });

    describe('resetPassword', () => {
        it('should throw when the realm disables password recovery', async () => {
            Object.assign(realmRepository.getMasterRealm(), { passwordRecoveryEnabled: false });

            const service = new PasswordRecoveryService({
                options: { passwordRecoveryEnabled: true, emailVerificationEnabled: true },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            await expect(
                service.resetPassword({
                    email: faker.internet.email().toLowerCase(),
                    token: 'abc',
                    password: 'newpass123',
                }),
            ).rejects.toMatchObject({ code: ErrorCode.PASSWORD_RECOVERY_DISABLED });
        });

        it('should throw when password recovery is not enabled', async () => {
            const service = new PasswordRecoveryService({
                options: { passwordRecoveryEnabled: false },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            await expect(
                service.resetPassword({
                    email: faker.internet.email().toLowerCase(),
                    token: 'abc',
                    password: 'newpass123',
                }),
            ).rejects.toMatchObject({ code: ErrorCode.PASSWORD_RECOVERY_DISABLED });
        });

        it('should throw NotFoundError when token does not match', async () => {
            const masterRealm = realmRepository.getMasterRealm();

            repository.seed([createFakeUser({
                name: 'reset-user',
                email: 'reset@example.com',
                resetHash: createHash('sha256').update('valid-token').digest('hex'),
                resetExpires: new Date(Date.now() + 60000).toISOString(),
                realmId: masterRealm.id,
            })]);

            const service = new PasswordRecoveryService({
                options: {
                    passwordRecoveryEnabled: true,
                    emailVerificationEnabled: true,
                },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            await expect(
                service.resetPassword({
                    email: 'reset@example.com',
                    token: 'wrong-token',
                    password: 'newpass123',
                }),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should throw BadRequestError when token has expired', async () => {
            const masterRealm = realmRepository.getMasterRealm();

            repository.seed([createFakeUser({
                name: 'expired-user',
                email: 'expired@example.com',
                resetHash: createHash('sha256').update('expired-token').digest('hex'),
                resetExpires: new Date(Date.now() - 60000).toISOString(),
                realmId: masterRealm.id,
            })]);

            const service = new PasswordRecoveryService({
                options: {
                    passwordRecoveryEnabled: true,
                    emailVerificationEnabled: true,
                },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            await expect(
                service.resetPassword({
                    email: 'expired@example.com',
                    token: 'expired-token',
                    password: 'newpass123',
                }),
            ).rejects.toMatchObject({ code: ErrorCode.RESET_TOKEN_EXPIRED });
        });

        it('should reset password, clear reset fields, and hash new password', async () => {
            const masterRealm = realmRepository.getMasterRealm();
            const entity = repository.seed(createFakeUser({
                name: 'valid-user',
                email: 'valid@example.com',
                resetHash: createHash('sha256').update('valid-token').digest('hex'),
                resetExpires: new Date(Date.now() + 60000).toISOString(),
                realmId: masterRealm.id,
            }));

            const service = new PasswordRecoveryService({
                options: {
                    passwordRecoveryEnabled: true,
                    emailVerificationEnabled: true,
                },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            const result = await service.resetPassword({
                email: 'valid@example.com',
                token: 'valid-token',
                password: 'newpass123',
            });

            expect(result.resetAt).toBeDefined();

            const user = await repository.findOneById(entity.id);

            expect(user!.resetHash).toBeNull();
            expect(user!.resetExpires).toBeNull();
            expect(user!.password).toMatch(/^\$2[aby]\$/);
            expect(user!.password).not.toBe('newpass123');
        });

        describe('a change committed while the new password is hashed', () => {
            const seedUser = () => repository.seed(createFakeUser({
                name: 'raced-user',
                active: true,
                resetHash: createHash('sha256').update('raced-token').digest('hex'),
                resetExpires: new Date(Date.now() + 60000).toISOString(),
                realmId: realmRepository.getMasterRealm().id,
            }));

            const reset = () => new PasswordRecoveryService({
                options: { passwordRecoveryEnabled: true, emailVerificationEnabled: true },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            }).resetPassword({
                name: 'raced-user',
                token: 'raced-token',
                password: 'newpass123',
            });

            it('should keep a deactivation', async () => {
                const { id } = seedUser();

                repository.beforeTransaction = async () => {
                    await repository.save({ ...(await repository.findOneBy({ id }))!, active: false });
                };

                await reset();

                expect((await repository.findOneBy({ id }))!.active).toBe(false);
                expect(repository.transactionOptions).toEqual({ lock: 'write-non-key' });
            });

            it('should refuse a code another request used', async () => {
                const { id } = seedUser();

                repository.beforeTransaction = async () => {
                    await repository.save({
                        ...(await repository.findOneBy({ id }))!,
                        password: 'other',
                        resetHash: null,
                        resetExpires: null,
                    });
                };

                await expect(reset()).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
                expect((await repository.findOneBy({ id }))!.password).toBe('other');
            });
        });

        it('should reject a new password below the default minimum length', async () => {
            const masterRealm = realmRepository.getMasterRealm();

            repository.seed([createFakeUser({
                name: 'short-pass-user',
                email: 'short-pass@example.com',
                resetHash: createHash('sha256').update('short-pass-token').digest('hex'),
                resetExpires: new Date(Date.now() + 60000).toISOString(),
                realmId: masterRealm.id,
            })]);

            const service = new PasswordRecoveryService({
                options: {
                    passwordRecoveryEnabled: true,
                    emailVerificationEnabled: true,
                },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            await expect(
                service.resetPassword({
                    email: 'short-pass@example.com',
                    token: 'short-pass-token',
                    password: 'a'.repeat(9),
                }),
            ).rejects.toThrow(/password/i);
        });

        it('should honor a configured minimum password length', async () => {
            const masterRealm = realmRepository.getMasterRealm();

            repository.seed([createFakeUser({
                name: 'strict-pass-user',
                email: 'strict-pass@example.com',
                resetHash: createHash('sha256').update('strict-pass-token').digest('hex'),
                resetExpires: new Date(Date.now() + 60000).toISOString(),
                realmId: masterRealm.id,
            })]);

            const service = new PasswordRecoveryService({
                options: {
                    passwordRecoveryEnabled: true,
                    emailVerificationEnabled: true,
                    passwordMinLength: 12,
                },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            await expect(
                service.resetPassword({
                    email: 'strict-pass@example.com',
                    token: 'strict-pass-token',
                    password: 'a'.repeat(11),
                }),
            ).rejects.toThrow(/password/i);

            const result = await service.resetPassword({
                email: 'strict-pass@example.com',
                token: 'strict-pass-token',
                password: 'a'.repeat(12),
            });

            expect(result.resetAt).toBeDefined();
        });

        it('should reset password by name instead of email', async () => {
            const masterRealm = realmRepository.getMasterRealm();
            const entity = repository.seed(createFakeUser({
                name: 'name-reset-user',
                resetHash: createHash('sha256').update('name-token').digest('hex'),
                resetExpires: new Date(Date.now() + 60000).toISOString(),
                realmId: masterRealm.id,
            }));

            const service = new PasswordRecoveryService({
                options: {
                    passwordRecoveryEnabled: true,
                    emailVerificationEnabled: true,
                },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            const result = await service.resetPassword({
                name: 'name-reset-user',
                token: 'name-token',
                password: 'newpass456',
            });

            expect(result.resetAt).toBeDefined();

            const user = await repository.findOneById(entity.id);

            expect(user!.resetHash).toBeNull();
        });

        it('should end every session of the user', async () => {
            const masterRealm = realmRepository.getMasterRealm();
            const entity = repository.seed(createFakeUser({
                name: 'session-reset-user',
                email: 'session-reset@example.com',
                resetHash: createHash('sha256').update('session-token').digest('hex'),
                resetExpires: new Date(Date.now() + 60000).toISOString(),
                realmId: masterRealm.id,
            }));

            const sessionManager = new FakeSessionManager();
            const service = new PasswordRecoveryService({
                options: {
                    passwordRecoveryEnabled: true,
                    emailVerificationEnabled: true,
                },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
                sessionManager,
            });

            await service.resetPassword({
                name: 'session-reset-user',
                token: 'session-token',
                password: 'newpass789',
            });

            expect(sessionManager.revokeByOwnerCalls).toEqual([
                {
                    sub: entity.id,
                    subKind: 'user',
                    exceptId: undefined,
                },
            ]);
        });
        // A code mailed before the owner changed its password or its address
        // must not survive the change: whoever still holds it would otherwise
        // undo the rotation.
        describe.each([
            ['the password', { password: 'changed-password-123' }],
            ['the address', { email: 'changed@example.com' }],
        ])('after a change of %s', (_label, change) => {
            it('should refuse the code mailed before it', async () => {
                const masterRealm = realmRepository.getMasterRealm();
                const entity = repository.seed(createFakeUser({
                    name: 'pending-reset-user',
                    email: 'pending-reset@example.com',
                    realmId: masterRealm.id,
                }));

                const service = new PasswordRecoveryService({
                    options: {
                        passwordRecoveryEnabled: true,
                        emailVerificationEnabled: true,
                    },
                    mailClient,
                    mailTemplateRenderer,
                    repository,
                    realmRepository,
                });

                await service.forgotPassword({ name: 'pending-reset-user' });

                const code = mailClient.sent[0].text!.match(/[0-9a-f]{64}/)![0];

                await new UserService({ repository, realmRepository })
                    .update(entity.id, change, createAllowAllActor());

                const user = await repository.findOneById(entity.id);

                expect(user!.resetHash).toBeNull();
                expect(user!.resetExpires).toBeNull();

                await expect(service.resetPassword({
                    name: 'pending-reset-user',
                    token: code,
                    password: 'attacker-password-123',
                })).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
            });
        });

        it('should keep a pending code across an unrelated change', async () => {
            const masterRealm = realmRepository.getMasterRealm();
            const entity = repository.seed(createFakeUser({
                name: 'unrelated-change-user',
                email: 'unrelated-change@example.com',
                realmId: masterRealm.id,
            }));

            const service = new PasswordRecoveryService({
                options: {
                    passwordRecoveryEnabled: true,
                    emailVerificationEnabled: true,
                },
                mailClient,
                mailTemplateRenderer,
                repository,
                realmRepository,
            });

            await service.forgotPassword({ name: 'unrelated-change-user' });

            const code = mailClient.sent[0].text!.match(/[0-9a-f]{64}/)![0];

            await new UserService({ repository, realmRepository })
                .update(entity.id, { displayName: 'Unrelated', email: 'unrelated-change@example.com' }, createAllowAllActor());

            await expect(service.resetPassword({
                name: 'unrelated-change-user',
                token: code,
                password: 'reset-password-123',
            })).resolves.toBeDefined();
        });
    });
});
