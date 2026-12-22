/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

export { default as ARealmCounts } from './RealmCounts.vue';
export { default as ARecordSummaries } from './RecordSummaries.vue';
export { default as ARecordTabPage } from './RecordTabPage.vue';
export { default as ARecordViewNav } from './RecordViewNav.vue';
export { default as ARecordViewPage } from './RecordViewPage.vue';

// What the route named `AdminRouteName.CLIENT_TEST_CALLBACK` hands a sign-in test's result over with.
// Consumed by the admin console's callback page; public only while that page lives outside this package.
export {
    readAttempt as readClientTestAttempt,
    saveResult as saveClientTestResult,
} from './client-test/index.ts';
export type { ClientTestAttempt, ClientTestCallbackResult } from './client-test/index.ts';

export * from './composable.ts';
export * from './constants.ts';
export * from './types.ts';
