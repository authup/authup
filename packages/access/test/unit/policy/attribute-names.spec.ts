/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import type { AttributeNamesPolicyValue } from '../../../src/index.ts';
import {
    AttributeNamesPolicyEvaluator,
    AttributeNamesPolicyValidator,
    BuiltInPolicyType,
    LocalPolicyDecisionPoint,
    PolicyData,
    PolicyEngine,
    PolicyIssueCode,
    definePolicyEvaluationContext,
} from '../../../src/index.ts';
import { PolicyDefaultEvaluators } from '../../../src/policy/built-in/defaults.ts';
import { typedPolicy } from '../../utils/policy.ts';

const evaluator = new AttributeNamesPolicyEvaluator();

describe('src/policy/attribute-names', () => {
    it('should succeed with known attributes', async () => {
        const policy : AttributeNamesPolicyValue = {
            invert: false,
            names: ['foo', 'bar'],
        };

        const outcome = await evaluator.evaluate(policy, definePolicyEvaluationContext({
            data: new PolicyData({
                attributes: {
                    foo: 'bar',
                    bar: 'baz',
                },
            }),
        }));

        expect(outcome.success)
            .toBeTruthy();
    });

    it('should parse options', async () => {
        const validator = new AttributeNamesPolicyValidator();
        const output = await validator.run({ names: ['foo', 'bar'] } satisfies AttributeNamesPolicyValue);

        expect(output.names).toEqual(['foo', 'bar']);
    });

    it('should allow a field name shorter than an entity name, and refuse an empty one', async () => {
        const outcome = await evaluator.evaluate({ names: ['id', 'ip'] }, definePolicyEvaluationContext({ data: new PolicyData({ attributeNames: ['id'] }) }));

        expect(outcome.success).toBeTruthy();

        await expect(new AttributeNamesPolicyValidator().run({ names: [''] })).rejects.toThrow();
    });

    it('should parse the resource trimmed, and refuse an empty one', async () => {
        const validator = new AttributeNamesPolicyValidator();
        const output = await validator.run({ names: ['name'], resource: ' user ' } satisfies AttributeNamesPolicyValue);

        expect(output.resource).toEqual('user');

        const cleared = await validator.run({ names: ['name'], resource: null } satisfies AttributeNamesPolicyValue);

        expect(cleared.resource).toBeNull();

        await expect(validator.run({ names: ['name'], resource: ' ' })).rejects.toThrow();
    });

    it('should parse options with unknown', async () => {
        const validator = new AttributeNamesPolicyValidator();
        const input : AttributeNamesPolicyValue & { foo?: string } = {
            names: ['foo', 'bar'],
            foo: 'bar',
        };
        const output = await validator.run(input) as Partial<AttributeNamesPolicyValue> & { foo?: string };

        expect(output.names).toBeDefined();
        expect(output.foo).toBeUndefined();
    });

    it('should report pending with missing context', async () => {
        const policy : AttributeNamesPolicyValue = {
            invert: false,
            names: ['foo', 'bar'],
        };

        const outcome = await evaluator.evaluate(policy, definePolicyEvaluationContext());

        expect(outcome.success).toBeFalsy();
        expect(outcome.pending).toBeTruthy();
        expect(outcome.issues![0].code).toEqual(PolicyIssueCode.DATA_MISSING);
    });

    it('should fail with unknown attributes', async () => {
        const policy : AttributeNamesPolicyValue = {
            invert: false,
            names: ['foo', 'bar'],
        };

        const outcome = await evaluator.evaluate(policy, definePolicyEvaluationContext({
            data: new PolicyData({
                attributes: {
                    foo: 'bar',
                    bar: 'baz',
                    baz: 'boz',
                },
            }),
        }));

        expect(outcome.success).toBeFalsy();
    });

    it('should succeed with known nested attributes', async () => {
        const policy: AttributeNamesPolicyValue = {
            names: [
                'user.name',
                'age',
            ],
        };

        const outcome = await evaluator.evaluate(
            policy,
            definePolicyEvaluationContext({ data: new PolicyData({ attributes: { user: { name: 'admin' } } }) }),
        );

        expect(outcome.success)
            .toBeTruthy();
    });

    it('should fail with unknown nested attributes', async () => {
        const policy: AttributeNamesPolicyValue = {
            names: [
                'user.name',
                'age',
            ],
        };

        const outcome = await evaluator.evaluate(
            policy,
            definePolicyEvaluationContext({ data: new PolicyData({ attributes: { user: { displayName: 'admin' } } }) }),
        );

        expect(outcome.success)
            .toBeFalsy();
    });

    it('should fail with partially known nested attributes', async () => {
        const policy: AttributeNamesPolicyValue = {
            names: [
                'user.name',
                'age',
            ],
        };

        const outcome = await evaluator.evaluate(
            policy,
            definePolicyEvaluationContext({
                data: new PolicyData({
                    attributes: {
                        user: {
                            name: 'admin',
                            id: 'xxx',
                        },
                    },
                }),
            }),
        );

        expect(outcome.success).toBeFalsy();
    });

    describe('attributeNames data key (projection mode)', () => {
        it('should succeed with permitted names', async () => {
            const policy : AttributeNamesPolicyValue = { names: ['foo', 'bar'] };

            const outcome = await evaluator.evaluate(
                policy,
                definePolicyEvaluationContext({ data: new PolicyData({ attributeNames: ['foo', 'bar'] }) }),
            );

            expect(outcome.success).toBeTruthy();
        });

        it('should fail with a name outside the allowlist', async () => {
            const policy : AttributeNamesPolicyValue = { names: ['foo', 'bar'] };

            const outcome = await evaluator.evaluate(
                policy,
                definePolicyEvaluationContext({ data: new PolicyData({ attributeNames: ['foo', 'baz'] }) }),
            );

            expect(outcome.success).toBeFalsy();
            expect(outcome.issues).toHaveLength(1);
            expect(outcome.issues![0].code).toEqual(PolicyIssueCode.EVALUATION_DENIED);
            expect(outcome.issues![0].path).toEqual(['baz']);
        });

        it('should apply invert per name (denylist)', async () => {
            const policy : AttributeNamesPolicyValue = {
                invert: true,
                names: ['secret'],
            };

            let outcome = await evaluator.evaluate(
                policy,
                definePolicyEvaluationContext({ data: new PolicyData({ attributeNames: ['secret'] }) }),
            );

            expect(outcome.success).toBeFalsy();

            outcome = await evaluator.evaluate(
                policy,
                definePolicyEvaluationContext({ data: new PolicyData({ attributeNames: ['title'] }) }),
            );
            expect(outcome.success).toBeTruthy();
        });

        it('should succeed with an empty projection', async () => {
            const policy : AttributeNamesPolicyValue = { names: ['foo'] };

            let outcome = await evaluator.evaluate(
                policy,
                definePolicyEvaluationContext({ data: new PolicyData({ attributeNames: [] }) }),
            );

            expect(outcome.success).toBeTruthy();

            outcome = await evaluator.evaluate(
                { ...policy, invert: true },
                definePolicyEvaluationContext({ data: new PolicyData({ attributeNames: [] }) }),
            );
            expect(outcome.success).toBeTruthy();
        });

        it('should fail with malformed projection data', async () => {
            const policy : AttributeNamesPolicyValue = { names: ['foo'] };

            let outcome = await evaluator.evaluate(
                policy,
                definePolicyEvaluationContext({ data: new PolicyData({ attributeNames: { foo: true } }) }),
            );

            expect(outcome.success).toBeFalsy();
            expect(outcome.issues![0].code).toEqual(PolicyIssueCode.DATA_INVALID);

            outcome = await evaluator.evaluate(
                policy,
                definePolicyEvaluationContext({ data: new PolicyData({ attributeNames: ['foo', 42] }) }),
            );
            expect(outcome.success).toBeFalsy();
            expect(outcome.issues![0].code).toEqual(PolicyIssueCode.DATA_INVALID);
        });

        it('should let the names list decide alone (allowlist)', async () => {
            const policy : AttributeNamesPolicyValue = { names: ['realmId', 'name'] };

            let outcome = await evaluator.evaluate(policy, definePolicyEvaluationContext({
                data: new PolicyData({
                    attributeNames: ['realmId'],
                    attributes: {
                        realmId: 1,
                        name: 'admin',
                        email: 'admin@example.com',
                    },
                }),
            }));

            expect(outcome.success).toBeTruthy();

            outcome = await evaluator.evaluate(policy, definePolicyEvaluationContext({
                data: new PolicyData({
                    attributeNames: ['email'],
                    attributes: { realmId: 1 },
                }),
            }));
            expect(outcome.success).toBeFalsy();
            expect(outcome.issues).toHaveLength(1);
            expect(outcome.issues![0].path).toEqual(['email']);
        });

        it('should let the names list decide alone (denylist)', async () => {
            const policy : AttributeNamesPolicyValue = {
                invert: true,
                names: ['email'],
            };

            let outcome = await evaluator.evaluate(policy, definePolicyEvaluationContext({
                data: new PolicyData({
                    attributeNames: ['realmId'],
                    attributes: { realmId: 1, email: 'admin@example.com' },
                }),
            }));

            expect(outcome.success).toBeTruthy();

            outcome = await evaluator.evaluate(policy, definePolicyEvaluationContext({
                data: new PolicyData({
                    attributeNames: ['email'],
                    attributes: { realmId: 1, email: 'admin@example.com' },
                }),
            }));
            expect(outcome.success).toBeFalsy();
            expect(outcome.issues).toHaveLength(1);
        });

        it('should let an empty names list decide alone', async () => {
            const policy : AttributeNamesPolicyValue = { names: ['realmId'] };

            const outcome = await evaluator.evaluate(policy, definePolicyEvaluationContext({
                data: new PolicyData({
                    attributeNames: [],
                    attributes: { email: 'admin@example.com' },
                }),
            }));

            expect(outcome.success).toBeTruthy();
        });

        it('should read the record keys when no names list is given', async () => {
            const allowlist : AttributeNamesPolicyValue = { names: ['realmId', 'name'] };
            const denylist : AttributeNamesPolicyValue = {
                invert: true,
                names: ['email'],
            };

            let outcome = await evaluator.evaluate(allowlist, definePolicyEvaluationContext({
                data: new PolicyData({
                    attributes: {
                        realmId: 1,
                        name: 'admin',
                        email: 'admin@example.com',
                    },
                }),
            }));

            expect(outcome.success).toBeFalsy();
            expect(outcome.issues![0].path).toEqual(['email']);

            outcome = await evaluator.evaluate(denylist, definePolicyEvaluationContext({ data: new PolicyData({ attributes: { realmId: 1, email: 'admin@example.com' } }) }));
            expect(outcome.success).toBeFalsy();

            outcome = await evaluator.evaluate(denylist, definePolicyEvaluationContext({ data: new PolicyData({ attributes: { realmId: 1 } }) }));
            expect(outcome.success).toBeTruthy();
        });

        it('should fail closed on a malformed names list next to a record', async () => {
            const policy : AttributeNamesPolicyValue = {
                invert: true,
                names: ['email'],
            };

            const outcome = await evaluator.evaluate(policy, definePolicyEvaluationContext({
                data: new PolicyData({
                    attributeNames: 'realmId',
                    attributes: { realmId: 1 },
                }),
            }));

            expect(outcome.success).toBeFalsy();
            expect(outcome.issues![0].code).toEqual(PolicyIssueCode.DATA_INVALID);
        });

        it('should answer both questions with the same policy', async () => {
            const policy : AttributeNamesPolicyValue = {
                invert: true,
                names: ['secret'],
            };

            let outcome = await evaluator.evaluate(
                policy,
                definePolicyEvaluationContext({ data: new PolicyData({ attributes: { name: 'admin' } }) }),
            );

            expect(outcome.success).toBeTruthy();

            outcome = await evaluator.evaluate(
                policy,
                definePolicyEvaluationContext({ data: new PolicyData({ attributeNames: ['name'] }) }),
            );
            expect(outcome.success).toBeTruthy();

            outcome = await evaluator.evaluate(
                policy,
                definePolicyEvaluationContext({ data: new PolicyData({ attributeNames: ['secret'] }) }),
            );
            expect(outcome.success).toBeFalsy();
        });

        describe('engine data-availability (tri-state)', () => {
            const engine = new PolicyEngine({ decisionPoints: [new LocalPolicyDecisionPoint(PolicyDefaultEvaluators)] });

            it('should report pending when neither data key is present', async () => {
                const policy = typedPolicy(BuiltInPolicyType.ATTRIBUTE_NAMES, { names: ['foo'] } satisfies AttributeNamesPolicyValue);

                const outcome = await engine.evaluate(policy, definePolicyEvaluationContext());

                expect(outcome.success).toBeFalsy();
                expect(outcome.pending).toBeTruthy();
            });

            it('should settle against the names key', async () => {
                const policy = typedPolicy(BuiltInPolicyType.ATTRIBUTE_NAMES, { names: ['foo'] } satisfies AttributeNamesPolicyValue);

                let outcome = await engine.evaluate(
                    policy,
                    definePolicyEvaluationContext({ data: new PolicyData({ attributeNames: ['foo'] }) }),
                );

                expect(outcome.success).toBeTruthy();
                expect(outcome.pending).toBeFalsy();

                outcome = await engine.evaluate(
                    policy,
                    definePolicyEvaluationContext({ data: new PolicyData({ attributeNames: ['bar'] }) }),
                );
                expect(outcome.success).toBeFalsy();
                expect(outcome.pending).toBeFalsy();
            });

            it('should settle against the attributes key', async () => {
                const policy = typedPolicy(BuiltInPolicyType.ATTRIBUTE_NAMES, { names: ['foo'] } satisfies AttributeNamesPolicyValue);

                const outcome = await engine.evaluate(
                    policy,
                    definePolicyEvaluationContext({ data: new PolicyData({ attributes: { foo: 'bar' } }) }),
                );

                expect(outcome.success).toBeTruthy();
                expect(outcome.pending).toBeFalsy();
            });
        });
    });
});
