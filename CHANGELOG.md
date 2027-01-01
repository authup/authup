# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.0.0-beta.84](https://github.com/authup/authup/compare/v1.0.0-beta.83...v1.0.0-beta.84) (2027-01-01)


### ⚠ BREAKING CHANGES

* **access:** the snapshot API of @authup/access is removed (AuthorizationSnapshot, AuthorizationSnapshotInput, AuthorizationSnapshotEvaluatorInput, buildAuthorizationSnapshot, createAuthorizationSnapshotEvaluator, AuthorizationSnapshotValidator, buildAuthorizationSnapshotGrant, AuthorizationCatalogView). Use buildAuthorizationDefinitions, buildAuthorizationGrants and createAuthorizationEvaluatorFactory. withCatalog hands its callback the catalog and the evaluator options instead of a view.
* **access:** `getMany` answers `{ data, meta }` instead of an array, `IApiTokenRepository` needs `findMany` instead of `findManyBy`, and the option `now` is replaced by `clock`, an `IClock`.
* **client-web-kit:** deny a permission check whose realm is undefined
* **server-core:** `usePermissionCheck` denies while a passed `realm` is `undefined`

### Features

* **access:** keep the definitions of an app apart from the grants of an identity ([#4261](https://github.com/authup/authup/issues/4261)) ([6613cd8](https://github.com/authup/authup/commit/6613cd81184a7c41bcaf9bdd9371453c5a60dd86))
* **access:** state which grants a holder may pass on to a token ([#4256](https://github.com/authup/authup/issues/4256)) ([6c6a631](https://github.com/authup/authup/commit/6c6a631ee77373b2a903442e90d7150158b04bbb))
* adopt upstream features and export the activity boxes ([#4251](https://github.com/authup/authup/issues/4251)) ([ef8dba0](https://github.com/authup/authup/commit/ef8dba0157a6fee9ff7923d17b414b59b7b34079))
* **server-core:** make the time bucket of [@stats](https://github.com/stats) optional ([#4231](https://github.com/authup/authup/issues/4231)) ([6b7ba3d](https://github.com/authup/authup/commit/6b7ba3dd0a1aa9cb9ac07b8cbad3fdbea75554bd))


### Bug Fixes

* **client-web-kit:** deny a permission check whose realm is undefined ([6b7ba3d](https://github.com/authup/authup/commit/6b7ba3dd0a1aa9cb9ac07b8cbad3fdbea75554bd))
* **client-web-kit:** keep useId stable between the server render and the browser ([#4232](https://github.com/authup/authup/issues/4232)) ([6b7ba3d](https://github.com/authup/authup/commit/6b7ba3dd0a1aa9cb9ac07b8cbad3fdbea75554bd))
* **deps-dev:** bump node-forge from 1.4.4 to 1.5.0 ([#4235](https://github.com/authup/authup/issues/4235)) ([08eeb84](https://github.com/authup/authup/commit/08eeb8444ecabe0a6b8b816211807b8b298786c0))
* **deps:** bump @grpc/grpc-js from 1.14.5 to 1.14.7 ([#4243](https://github.com/authup/authup/issues/4243)) ([bafd3b7](https://github.com/authup/authup/commit/bafd3b7f23affb83f20f12e8beca89de799e8fd1))
* **deps:** bump js-yaml ([#4254](https://github.com/authup/authup/issues/4254)) ([7a573d6](https://github.com/authup/authup/commit/7a573d64f4c364501a62e8f508978544fb1b0299))
* **deps:** bump the minorandpatch group across 1 directory with 6 updates ([#4257](https://github.com/authup/authup/issues/4257)) ([0a65027](https://github.com/authup/authup/commit/0a650270a8510054e9a8c893e68dc18081d38d2e))
* **deps:** bump ws, engine.io, socket.io-adapter and engine.io-client ([#4255](https://github.com/authup/authup/issues/4255)) ([18c1f61](https://github.com/authup/authup/commit/18c1f61f03d39d1b35f9e80aa9eb33b4961fff22))
* ensure consistent version for release ([2a0278e](https://github.com/authup/authup/commit/2a0278ea2c8df5f6055b25fdbb9b426b64115a48))
* read role and permission assignments with any of their permissions ([#4246](https://github.com/authup/authup/issues/4246)) ([2d6e00a](https://github.com/authup/authup/commit/2d6e00a1341a2479a1a147281d6885997e4fec70))

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### ⚠ BREAKING CHANGES

* judge an update by its changed fields and fix the release review findings ([#4220](https://github.com/authup/authup/issues/4220))
* **access:** judge each name under an inverted composite policy ([#4218](https://github.com/authup/authup/issues/4218))
* a record read under an attributeNames policy answers the record without the withheld fields instead of a 403. Reads of junction records, user and role attributes, session tokens and client certificate identities still refuse.
* a list read under an attributeNames policy is judged by the requested fields and by its filter and sort keys. A grant whose policy withholds one of them grants no record for that read.
* **server-core:** a password grant naming a client is refused with invalid_grant when the access policy of that client excludes the user.
* a policy on a user or role grant is evaluated against the user or role on /user-attributes and /role-attributes, with the attribute under attributes, instead of against the attribute row.
* an attribute names allowlist must name every key its callers filter or sort by, also when their requests project other fields.
* **server-core:** require the global scope for own-account routes ([#4199](https://github.com/authup/authup/issues/4199))
* `RecordTarget.owner` is now `RecordTarget.client`: the argument of `evaluateRecord`, `evaluateRecordOneOf`, `reachesRecord`, `reachesRecordOneOf`, each target of `evaluateRecordUpdate` and the result of the `recordTarget` callback of `readScoped`. The `owner` resolver of `AbstractEntityService.evaluateUpdate` in `@authup/server-kit` is `client` as well.
* **server-core:** the role relation globalPermissionsExclude of a provisioning file is now globalPermissionsExcluded. A file using the old key is refused at start.
* adopt repoly for the repositories and the attribute store ([#4188](https://github.com/authup/authup/issues/4188))

### Features

* adopt confinity 3.0.0 features ([#4173](https://github.com/authup/authup/issues/4173)) ([b04cbc8](https://github.com/authup/authup/commit/b04cbc81bf21612ce0a19cc014fb3af937320d72)), refs [#4171](https://github.com/authup/authup/issues/4171)
* **client-web-admin:** add the admin package with sections and host context ([#4176](https://github.com/authup/authup/issues/4176)) ([6d79938](https://github.com/authup/authup/commit/6d79938fb30c64e04fdf7d0c148531689c037f8c))
* **client-web-admin:** add the route builder and move five sections' pages ([#4181](https://github.com/authup/authup/issues/4181)) ([9d29860](https://github.com/authup/authup/commit/9d298606fff3fd2380f62165953a09b53c512fd1))
* **client-web-admin:** define the admin area once, with own tabs and plain labels ([#4185](https://github.com/authup/authup/issues/4185)) ([414fe1a](https://github.com/authup/authup/commit/414fe1ad782dcbfd9cf46283e7ad039c084571cd))
* **client-web-components-theme:** style the admin page headings by default ([#4186](https://github.com/authup/authup/issues/4186)) ([dc2b38a](https://github.com/authup/authup/commit/dc2b38abf08ebf16df33d9e8c965a9c19a984013))
* **client-web-kit:** check a permission against a record's realm ([#4161](https://github.com/authup/authup/issues/4161)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))
* **client-web-kit:** pick up a login made in another tab ([#4164](https://github.com/authup/authup/issues/4164)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))
* filter users by email and hold query keys to attribute name policies ([#4208](https://github.com/authup/authup/issues/4208)) ([8ada8da](https://github.com/authup/authup/commit/8ada8da16ec235c97727103e16fe54a06a004c45)), refs [#4206](https://github.com/authup/authup/issues/4206)
* leave a withheld field out of a record read ([#4216](https://github.com/authup/authup/issues/4216)) ([3fc0125](https://github.com/authup/authup/commit/3fc012597fdd1f0b5bd76d2b57a8b92feb656abe))
* **server-core:** adopt repoly 0.4.0 and typeorm-extension 4.9.0 ([#4213](https://github.com/authup/authup/issues/4213)) ([e31f6c9](https://github.com/authup/authup/commit/e31f6c9f30748b85cac02914954c664e3f35ed4f))
* **server-core:** adopt the bulk writes and the atomic removal of repoly 0.2.0 ([#4192](https://github.com/authup/authup/issues/4192)) ([e45d577](https://github.com/authup/authup/commit/e45d577e0970b3a14a4aff2a1d16af2c2f3bd692))
* **server-core:** bind realm_admin only to declared global permissions ([#4195](https://github.com/authup/authup/issues/4195)) ([214dfcf](https://github.com/authup/authup/commit/214dfcfb3c039496f4b716e34f569bb1adb1cb6a))
* **server-core:** keep names and request metadata out of the refresh token ([#4169](https://github.com/authup/authup/issues/4169)) ([414d74b](https://github.com/authup/authup/commit/414d74ba7a98eb35ead39e86a3123c1a2c6902a9))
* **server-core:** name the relation a refused foreign key belongs to ([#4225](https://github.com/authup/authup/issues/4225)) ([8b5d96b](https://github.com/authup/authup/commit/8b5d96b237e51a81c8b51ffa8ddf4e1a51da4d44))
* settle attribute names policies field by field ([#4211](https://github.com/authup/authup/issues/4211)) ([4d3e424](https://github.com/authup/authup/commit/4d3e4246766250ec35e43be1423641e57b77eedd))


### Bug Fixes

* **access:** judge each name under an inverted composite policy ([#4218](https://github.com/authup/authup/issues/4218)) ([b28a719](https://github.com/authup/authup/commit/b28a7190a50d3c5f5046269328d327430efeb85f))
* **client-web-admin:** share the page frames and keep a new session on a late refusal ([#4222](https://github.com/authup/authup/issues/4222)) ([eff4ad7](https://github.com/authup/authup/commit/eff4ad7d00d544db17c651d31adfe9cf4c32dbe1))
* **client-web-admin:** support a Nuxt host ([#4184](https://github.com/authup/authup/issues/4184)) ([6349be6](https://github.com/authup/authup/commit/6349be662e98c74aa13397e83c03bf5e33a9eca7))
* **client-web-kit:** end a session only on a refused refresh grant ([#4165](https://github.com/authup/authup/issues/4165)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))
* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* **deps:** bump the majorprod group across 1 directory with 2 updates ([#4205](https://github.com/authup/authup/issues/4205)) ([a42b6a0](https://github.com/authup/authup/commit/a42b6a03fc12283a3611335f46ed8eb6178bba5d))
* **deps:** bump the minorandpatch group across 1 directory with 14 updates ([#4194](https://github.com/authup/authup/issues/4194)) ([2e995ef](https://github.com/authup/authup/commit/2e995ef644c5248f8748f4c3112423c14e95fed5))
* **deps:** bump the minorandpatch group with 2 updates ([#4170](https://github.com/authup/authup/issues/4170)) ([4ce5bb2](https://github.com/authup/authup/commit/4ce5bb2ba76a0eb252cdc108122c1279ad0ce05f))
* **deps:** bump the minorandpatch group with 2 updates ([#4203](https://github.com/authup/authup/issues/4203)) ([fc1426a](https://github.com/authup/authup/commit/fc1426ae352bd64641953fd36bdd544c49246f29))
* ensure consistent version for release ([eed7d2f](https://github.com/authup/authup/commit/eed7d2f5e2e3ca6cd5cb9e52d40ea956be07c8ed))
* gate collection reads once and rename the record owner to client ([#4196](https://github.com/authup/authup/issues/4196)) ([a38afc6](https://github.com/authup/authup/commit/a38afc6d2bca08bc085d4b9c0f8399a39ad033de))
* harden the userinfo path check, session-token list and password recovery ([#4200](https://github.com/authup/authup/issues/4200)) ([abb2f03](https://github.com/authup/authup/commit/abb2f03812837fa38df7e1691d100b05154eb985))
* judge an update by its changed fields and fix the release review findings ([#4220](https://github.com/authup/authup/issues/4220)) ([7be62c6](https://github.com/authup/authup/commit/7be62c6f2f56982885d6320d804d403015393b27))
* judge custom attributes on their owner and close smaller hardening gaps ([#4209](https://github.com/authup/authup/issues/4209)) ([1acb074](https://github.com/authup/authup/commit/1acb074f939cf582fef14c9f379fa207fbfe3167))
* log failed mails and render the hosted pages in the browser language ([#4226](https://github.com/authup/authup/issues/4226)) ([8500464](https://github.com/authup/authup/commit/850046439cf79a1d2ab1a8b84b656de43c72c8ca))
* **server-core:** apply the client access policy to the password grant ([#4212](https://github.com/authup/authup/issues/4212)) ([6f9a731](https://github.com/authup/authup/commit/6f9a731efa88f4b830642bce591622e000c0d484))
* **server-core:** deliver events after the commit and finish failed session revocations ([#4219](https://github.com/authup/authup/issues/4219)) ([46c46da](https://github.com/authup/authup/commit/46c46da4a62ece25f5f1c6c1f540d1716bb95423))
* **server-core:** end sessions when provisioning rewrites a password ([#4201](https://github.com/authup/authup/issues/4201)) ([844bf3f](https://github.com/authup/authup/commit/844bf3f96782f7bcebf2e352f9ddd58ce139d93f))
* **server-core:** hold the user email filter to the general query key rule ([#4210](https://github.com/authup/authup/issues/4210)) ([b4d589a](https://github.com/authup/authup/commit/b4d589a99d3b7c0f812b373d9109aae7aed2b5a6))
* **server-core:** keep a misbehaving LDAP provider from ending the process ([#4198](https://github.com/authup/authup/issues/4198)) ([2130755](https://github.com/authup/authup/commit/213075594e0859be288b832604d4dea166c37ea7))
* **server-core:** load record check columns for joined user rows and the stored row of a write ([#4175](https://github.com/authup/authup/issues/4175)) ([615e071](https://github.com/authup/authup/commit/615e0713e4c8f52c9d6f22f6a4495704e4fc704a))
* **server-core:** reject a folder write or account unlink the database rolled back ([#4214](https://github.com/authup/authup/issues/4214)) ([d27c9ba](https://github.com/authup/authup/commit/d27c9ba131522413e0e9ba90a4c72df2586f2a88))
* **server-core:** require the global scope for own-account routes ([#4199](https://github.com/authup/authup/issues/4199)) ([83f7775](https://github.com/authup/authup/commit/83f7775b81110e861910f84b8032055539be3ffe))


### Code Refactoring

* adopt repoly for the repositories and the attribute store ([#4188](https://github.com/authup/authup/issues/4188)) ([6d53a1a](https://github.com/authup/authup/commit/6d53a1a51e63f530ba4e991b0dd128366cb389b7))

## [1.0.0-beta.82](https://github.com/authup/authup/compare/v1.0.0-beta.81...v1.0.0-beta.82) (2026-12-21)


### Bug Fixes

* ensure consistent version for release ([c8ee10a](https://github.com/authup/authup/commit/c8ee10a65aa8fd71243482841aaec320312b8102))
* **server-core:** send the user id as a deprecated id claim on /userinfo ([cdc4181](https://github.com/authup/authup/commit/cdc4181061ab8abcd84590c324fbf4995214827d))

## [1.0.0-beta.81](https://github.com/authup/authup/compare/v1.0.0-beta.80...v1.0.0-beta.81) (2026-12-21)


### ⚠ BREAKING CHANGES

* **client-web-components:** AEntityDataView is AEntityCollectionView, useEntityDataView / provideDataViewStore are useEntityCollectionView / provideEntityCollectionViewStore, EventDataViewField is EventViewField. AEntityCollectionView takes a `body` slot instead of `columns` and cell slots. ARealmSwitcher drops `mode`, ARealmPicker drops `recentIds`.
* **client-web-kit:** buildAuthorizeURL sends no prompt unless it is given one. Pass prompt: 'select_account' for the account chooser.
* **access:** a caller comparing policies that carry fields which do not affect evaluation has to name them. See "grantDominates and isSameGrant no longer know the fields of a stored policy" in docs/src/guide/deployment/upgrading.md.
* **access:** the renamed exports are listed under "@authup/access exports fewer names" in docs/src/guide/deployment/upgrading.md.
* **access:** the renamed exports are listed under "@authup/access exports fewer names" in docs/src/guide/deployment/upgrading.md.
* **access:** see "@authup/access exports fewer names" and "The default permissionBinding evaluator checks the identity's grants" in docs/src/guide/deployment/upgrading.md.
* **access:** see "@authup/access exports fewer names" and "The default permissionBinding evaluator checks the identity's grants" in docs/src/guide/deployment/upgrading.md.
* follow openid connect for scopes, claims and endpoints ([#4139](https://github.com/authup/authup/issues/4139))
* show owners and browse definitions by folder in the admin console ([#4134](https://github.com/authup/authup/issues/4134))
* Creating a folder without a realm (`realmId` absent or `null`) creates a global folder instead of one in the realm of the actor. Send `realmId`, or create it through `/realms/:realmId/paths`.
* **server-core:** GET /userinfo answers the standard claims (sub, given_name, email_verified, ...) limited to the token's scopes instead of the user record, and refuses a client's own token with 403.
* system.permission-binding, system.client-owned, system.client-names-self-manage and system.user-names-self-manage are now system.permission_binding, system.client_owned, system.client_names_self_manage and system.user_names_self_manage. Update a provisioning file that names one of them.
* GET / no longer redirects an API client to the status document. Read /.well-known/authup-configuration instead. /authorize refuses the plain code_challenge_method and a code_challenge without a method. OAuth2AuthorizationCodeChallengeMethod.PLAIN is removed from the specs package.

### Features

* add a client_name token claim and regroup the access package ([#4145](https://github.com/authup/authup/issues/4145)) ([acf484c](https://github.com/authup/authup/commit/acf484c642060d72ff2d0eb021c5771dd8dd422e))
* add a forward-auth endpoint for client certificates ([#4120](https://github.com/authup/authup/issues/4120)) ([4f028b7](https://github.com/authup/authup/commit/4f028b724f55324e2954e7027721cf906c960c95))
* add global folders and file roles, permissions and policies ([#4133](https://github.com/authup/authup/issues/4133)) ([216b478](https://github.com/authup/authup/commit/216b47836556a53c56e68814032d51d63d6404f4))
* **client-web-components:** entity collection views with a table/grid switch ([#4159](https://github.com/authup/authup/issues/4159)) ([48d3370](https://github.com/authup/authup/commit/48d3370f5081ef459c8da2ad6edea485713b750c)), refs [#4160](https://github.com/authup/authup/issues/4160)
* **client-web-kit:** session robustness, ssr-aware storage and tree-shakeable login helpers ([#4156](https://github.com/authup/authup/issues/4156)) ([2926b22](https://github.com/authup/authup/commit/2926b226bb3696078fc3cf2cf882a9ab890d1a58))
* recognise a client by certificate authority and subject, dns name or uri ([#4119](https://github.com/authup/authup/issues/4119)) ([ba16f47](https://github.com/authup/authup/commit/ba16f47a10273403f14d1e2d75c1bd5c6ca9da67))
* redirect GET / to the landing page and require S256 for PKCE ([#4127](https://github.com/authup/authup/issues/4127)) ([4acc0c0](https://github.com/authup/authup/commit/4acc0c0f74614056b4acaf86e1eadd514763d777))
* replace @authup/server-config-kit with confinity v3 ([#4157](https://github.com/authup/authup/issues/4157)) ([f466ad7](https://github.com/authup/authup/commit/f466ad73c79c17d51c02047a2d2fc1c5ff37794d))
* show owners and browse definitions by folder in the admin console ([#4134](https://github.com/authup/authup/issues/4134)) ([ea414a5](https://github.com/authup/authup/commit/ea414a5fb33e277ea57b7d16e530d048dbc62c86))


### Bug Fixes

* accept traefik's client certificate header and bind the default policy on creation ([#4121](https://github.com/authup/authup/issues/4121)) ([7d7b1d6](https://github.com/authup/authup/commit/7d7b1d607c90f268619f3dc955491a07b5b5e952))
* **access:** apply invert for custom policy types ([#4151](https://github.com/authup/authup/issues/4151)) ([da09535](https://github.com/authup/authup/commit/da09535801e626da24d58f9fc38d3712f8b8cf54))
* **client-web-components:** keep filtered lists and empty states in sync ([#4136](https://github.com/authup/authup/issues/4136)) ([b802d83](https://github.com/authup/authup/commit/b802d832186a891d83b0f9a300ad337055d1827b))
* **deps:** bump the minorandpatch group across 1 directory with 16 updates ([#4130](https://github.com/authup/authup/issues/4130)) ([32cb038](https://github.com/authup/authup/commit/32cb0386ef8fa28fc1a85bcca659b39a8811412e))
* **deps:** bump the minorandpatch group with 2 updates ([#4137](https://github.com/authup/authup/issues/4137)) ([1ca561e](https://github.com/authup/authup/commit/1ca561e240347a68bd475a3cf7d2814bc6010a46))
* follow openid connect for scopes, claims and endpoints ([#4139](https://github.com/authup/authup/issues/4139)) ([d643855](https://github.com/authup/authup/commit/d6438552401c12204af9886cedaca0f768b2df82))
* prepare v1.0.0-beta.81 (merge unreleased migrations, review follow-ups, versions) ([#4158](https://github.com/authup/authup/issues/4158)) ([d5d5d72](https://github.com/authup/authup/commit/d5d5d7263966a1c0656dca76f388127dcfa077b9))
* **server-core:** answer OpenID Connect claims on /userinfo ([#4132](https://github.com/authup/authup/issues/4132)) ([2add74d](https://github.com/authup/authup/commit/2add74dab87d4b4978b6acd4b2d0db9b387c0098))
* **server-core:** store the password reset code after the mail was sent ([#4155](https://github.com/authup/authup/issues/4155)) ([de6e330](https://github.com/authup/authup/commit/de6e33079434ea45562d7e1f94fd3afa47c78b0c))
* show the server's validation issues on the form fields ([#4131](https://github.com/authup/authup/issues/4131)) ([66010f5](https://github.com/authup/authup/commit/66010f5738b38ff83032bfb8a382fb1e00a9502c))


### Code Refactoring

* **access:** define a policy, not a policy type ([#4152](https://github.com/authup/authup/issues/4152)) ([5c9b87b](https://github.com/authup/authup/commit/5c9b87ba5ad4a9cba0add3164a254676550b04cc))
* **access:** let the caller name the policy fields a compare ignores ([#4154](https://github.com/authup/authup/issues/4154)) ([62913a3](https://github.com/authup/authup/commit/62913a35dc64f80e8fcbad68aa5db00c7a85f7d1))
* **access:** name a permission with its policies and reach a grant ([#4147](https://github.com/authup/authup/issues/4147)) ([f4b9867](https://github.com/authup/authup/commit/f4b9867a5a9379426e8b14ca7d818319478b06b3))
* **access:** split the policy type into BasePolicy and AnyPolicy ([#4153](https://github.com/authup/authup/issues/4153)) ([3e859c4](https://github.com/authup/authup/commit/3e859c4566a74ac3976292014e5b749d2fec5167))
* **access:** trim the public api and check grants by default ([#4146](https://github.com/authup/authup/issues/4146)) ([30b5bfd](https://github.com/authup/authup/commit/30b5bfda801e6e9a6f3398e18060423a2a2bb891))
* use snake_case names for the built-in policies ([#4129](https://github.com/authup/authup/issues/4129)) ([5c20cde](https://github.com/authup/authup/commit/5c20cdef0f2b4f07fc079a6fc34a1b8b00b702e4))

## [1.0.0-beta.80](https://github.com/authup/authup/compare/v1.0.0-beta.79...v1.0.0-beta.80) (2026-12-17)


### Features

* **client-web-components:** export the record summary card ([fe51395](https://github.com/authup/authup/commit/fe5139589b2828e0f3e73885c7ddd9e11ff7ebef))
* **client-web-components:** list the recently used realms first in the realm switcher ([fe51395](https://github.com/authup/authup/commit/fe5139589b2828e0f3e73885c7ddd9e11ff7ebef))
* **server-console-kit:** let a console restrict form, style, image and font sources ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))
* translate the sort toolbar and button loading labels and describe client secret modes ([0096b4e](https://github.com/authup/authup/commit/0096b4ee9ae3a264c9404569289977855a89006a))


### Bug Fixes

* **access:** allow a field name of fewer than three characters in an attribute names policy ([fe51395](https://github.com/authup/authup/commit/fe5139589b2828e0f3e73885c7ddd9e11ff7ebef))
* **access:** ask an unreachable decision point once per subject and withhold credential fields ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))
* **authup:** refuse page bounds the query codec does not transport ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))
* **client-web-components:** create clients and identity providers in the managed realm ([fe51395](https://github.com/authup/authup/commit/fe5139589b2828e0f3e73885c7ddd9e11ff7ebef))
* **client-web-components:** edit every options schema of a custom policy type and hold its bounds ([fe51395](https://github.com/authup/authup/commit/fe5139589b2828e0f3e73885c7ddd9e11ff7ebef))
* **client-web-components:** label the policy rule builder and give its inputs no shared id ([fe51395](https://github.com/authup/authup/commit/fe5139589b2828e0f3e73885c7ddd9e11ff7ebef))
* **client-web-components:** read whole numbers strictly in the url generator and the rule builder ([fe51395](https://github.com/authup/authup/commit/fe5139589b2828e0f3e73885c7ddd9e11ff7ebef))
* **client-web-kit:** send the access token with the account preference write ([#4125](https://github.com/authup/authup/issues/4125)) ([ccc6fae](https://github.com/authup/authup/commit/ccc6fae57c8729d69759aee68fa9621ff0a91597))
* **deps:** bump the minorandpatch group with 3 updates ([#4107](https://github.com/authup/authup/issues/4107)) ([23afa5f](https://github.com/authup/authup/commit/23afa5f505397011c20b2b391ad46ba2cb9de8fe))
* ensure consistent version for release ([60d30b5](https://github.com/authup/authup/commit/60d30b5789ae2c1aeea900a4a542dba1cc3df089))
* **server-adapter-web:** answer a failed catalog read with an upstream error ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))
* **server-core:** deny an authorization check about a deactivated subject ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))
* **server-core:** find a text attribute value that reads as a number ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))
* **server-core:** print every issue of a refused provisioning file ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))
* show the loading state on the login, mfa and secret rotation buttons ([165c59b](https://github.com/authup/authup/commit/165c59bc6194e0740d1232c2bb704bccc46b30c8))
* use the default radio description layout in the secret rotation dialog ([d7d948d](https://github.com/authup/authup/commit/d7d948d4be9209ae6a0496c163f3bd61299aeee1))

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Features

* **access:** ask a remote policy endpoint over hapic, through the environment's proxy ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **access:** ask an AuthZEN policy decision point through a remote policy ([#4073](https://github.com/authup/authup/issues/4073)) ([093c561](https://github.com/authup/authup/commit/093c56129e5bc4b9213b87deffc5013d88bb6b3e))
* **access:** define policy types with descriptors ([5235812](https://github.com/authup/authup/commit/52358125f4e76d4cfea629d1a7e2940df98958cd))
* **access:** host the actor context and catalog cache and export isSameGrant ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))
* **access:** let a policy engine ask decision points beyond the local one ([#4075](https://github.com/authup/authup/issues/4075)) ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **access:** name the resource an attributes policy reads and check its query keys ([#4071](https://github.com/authup/authup/issues/4071)) ([f3ca875](https://github.com/authup/authup/commit/f3ca8757a41668c3a2354402afee94558c88b503))
* **authup:** print the JSON Schema of a theme manifest with authup theme schema ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **client-web-components:** add a sort chip bar to multi-sort data views ([#4070](https://github.com/authup/authup/issues/4070)) ([229bd09](https://github.com/authup/authup/commit/229bd09f3b6329f13bb3599fab75d042b3532d44))
* **client-web-components:** build the attributes policy query from rules ([#4080](https://github.com/authup/authup/issues/4080)) ([212e390](https://github.com/authup/authup/commit/212e390d2ca5f6bcef5484cea844b472b6a29ac3))
* **client-web-components:** generate the policy data fields of the permission check ([#4066](https://github.com/authup/authup/issues/4066)) ([9da6d23](https://github.com/authup/authup/commit/9da6d23ad134ca1efcbdb702558119012041aae8))
* **client-web-components:** generated options form for custom policy types ([#2600](https://github.com/authup/authup/issues/2600)) ([4f53790](https://github.com/authup/authup/commit/4f53790f965b894f851ca9997d994b074ab6a322))
* **core-http-kit:** name the owning client on a permission, role or policy read and check ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **core-realtime-kit:** let the client manager send a handshake auth object of the caller's choice ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* declare rapiq field types on the entity schemas ([#4079](https://github.com/authup/authup/issues/4079)) ([d205e71](https://github.com/authup/authup/commit/d205e7181bc469b13b03cedf3fcf8796ede10c5b))
* keep filter values as text for the typed receiver and check policy values with rapiq 2.12 ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* name the resource of an attribute names policy and pick names from its fields ([#4098](https://github.com/authup/authup/issues/4098)) ([21dcff3](https://github.com/authup/authup/commit/21dcff358ee3d664a8f27849643c1429c9d7072c))
* serve an AuthZEN evaluation endpoint for resource servers ([#4074](https://github.com/authup/authup/issues/4074)) ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **server-adapter-web:** build an actor from the token's grants and assert an identity ([#4050](https://github.com/authup/authup/issues/4050)) ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))
* **server-config-kit:** mark entries required and reject set but blank variables ([#4056](https://github.com/authup/authup/issues/4056)) ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **server-config:** read the policy endpoints from POLICY_ENDPOINTS as a JSON document ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **server-console-kit:** describe the theme manifest as a JSON Schema ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** add a policy type registry and describe policy types ([#3676](https://github.com/authup/authup/issues/3676)) ([5235812](https://github.com/authup/authup/commit/52358125f4e76d4cfea629d1a7e2940df98958cd))
* **server-core:** address the owning client of a permission, role or policy by name ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **server-core:** declare the field types of the user locale and color mode ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** let clients own policies ([#4058](https://github.com/authup/authup/issues/4058)) ([03222b6](https://github.com/authup/authup/commit/03222b65539394eba6d13f62f87afababd079ac6))
* **server-core:** refuse an attributes policy value its resource field type does not hold ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** register custom policy types from configured modules ([#3676](https://github.com/authup/authup/issues/3676)) ([4f53790](https://github.com/authup/authup/commit/4f53790f965b894f851ca9997d994b074ab6a322))


### Bug Fixes

* **access:** drop a grant a refetched catalog still lacks instead of refetching per request ([#4062](https://github.com/authup/authup/issues/4062)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **client-web-components:** hold back premature policy option issues ([#4077](https://github.com/authup/authup/issues/4077)) ([229bd09](https://github.com/authup/authup/commit/229bd09f3b6329f13bb3599fab75d042b3532d44))
* **client-web-components:** keep a stored attributes policy query the rules cannot show unchanged ([41962ad](https://github.com/authup/authup/commit/41962ad2f496823fd3fc141d268e695f1a0b9e65))
* **client-web-components:** validate a list entry against its current bounds ([#4093](https://github.com/authup/authup/issues/4093)) ([001099e](https://github.com/authup/authup/commit/001099e4e1d7611dec1b2bf22a4b12cfd14a3206))
* **deps:** bump the minorandpatch group and allow mysql RSA key retrieval ([#4049](https://github.com/authup/authup/issues/4049)) ([ced9ab0](https://github.com/authup/authup/commit/ced9ab0c76e76ed7202661e932c65b619b4a64db))
* **deps:** bump the minorandpatch group with 3 updates ([#4083](https://github.com/authup/authup/issues/4083)) ([fb67f68](https://github.com/authup/authup/commit/fb67f68347a9f2a8d2f66fcb2dc63b96caf42230))
* ensure consistent version for release ([9cc084b](https://github.com/authup/authup/commit/9cc084b97606c93b9c56c3aeffe946a49063b742))
* **errors:** answer the fallback status for a code that names an inherited object member ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* make Result type more flexible ([cd5ba7d](https://github.com/authup/authup/commit/cd5ba7d19106f9945ee3b97c2978ad1441e1717e))
* **server-adapter-kit:** refuse a bearer value that is not one token ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** address a bare policy, permission or role name to the clientless row ([#4059](https://github.com/authup/authup/issues/4059)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **server-core:** compare client ids case-insensitively in the policy tree owner check ([#4060](https://github.com/authup/authup/issues/4060)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **server-core:** count a webauthn registration the library refuses as a failed attempt ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** decide user self writes in one place and fall back to user_self_manage ([#4063](https://github.com/authup/authup/issues/4063)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **server-core:** evaluate a checked policy with its options and children ([5235812](https://github.com/authup/authup/commit/52358125f4e76d4cfea629d1a7e2940df98958cd))
* **server-core:** hold the custom attribute bound under concurrent writes ([#4031](https://github.com/authup/authup/issues/4031)) ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))
* **server-core:** keep an error no handler answered in the production access log ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** lock a deleted policy and its subtree FOR UPDATE again ([41962ad](https://github.com/authup/authup/commit/41962ad2f496823fd3fc141d268e695f1a0b9e65))
* **server-core:** log only the code of a refused webauthn registration ([41962ad](https://github.com/authup/authup/commit/41962ad2f496823fd3fc141d268e695f1a0b9e65))
* **server-core:** refuse custom attributes on a user self write ([#4038](https://github.com/authup/authup/issues/4038)) ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))
* **server-core:** serialize a policy update against concurrent writes ([#4047](https://github.com/authup/authup/issues/4047)) ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))


### Performance Improvements

* **server-core:** lock rows FOR NO KEY UPDATE on postgres ([#4064](https://github.com/authup/authup/issues/4064)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### ⚠ BREAKING CHANGES

* custom user attributes are no longer merged into the user record; read them with fields=+attributes. locale and colorMode are written through the user, not as /user-attributes rows.
* custom user attributes are no longer merged into the user record; read them with fields=+attributes. locale and colorMode are written through the user, not as /user-attributes rows.
* **client-web-kit:** @authup/client-web-kit no longer exports useTranslator. Import useTranslate from @ilingo/vue instead. It honors ctx.locale instead of always forcing the active locale, and a missing key or an empty-string translation resolves to the namespaced key (namespace.key) instead of ctx.key or an empty string.
* **client-web-components:** AJunctionAssignDialog is no longer exported; the assign dialog of AJunctionAssignments comes from @vuecs/assignments, which is a new peer dependency together with @vuecs/table-card. A host translates its labels by spreading buildAssignmentDefaults() into the defaults of app.use(vuecs, ...).
* **client-web-components:** the per-junction assignment components are gone from @authup/client-web-components and are not restored. Replace them as follows (`entity` is the owner record `{ id, realmId }`):
* **client-admin-console:** @authup/i18n drops the unused TranslatorTranslationCommonKey members LOCKED, NOT_LOCKED and EMAIL_NOT_VERIFIED.
* **client-admin-console:** the per-junction assignment components (AClientPermissionAssignments, AUserRoleAssignment and the rest of both families for client-permission, client-role, client-scope, permission-client, permission-policy, permission-role, permission-user, role-client, role-permission, role-user, scope-client, user-permission and user-role) are removed. Use the entity data views with a junction filter instead. AIdentityProviderRoleAssignments stays: a role mapping carries a claim condition the data views cannot edit.
* components, buildVuecsInstallOptions, the form defaults and the components option of install() are no longer exported by @authup/client-web-kit. Import them from @authup/client-web-components and register global components with its install(app, { components }). Replace @authup/client-web-kit-theme with @authup/client-web-components-theme (clientWebKitTheme is now clientWebComponentsTheme).
* **client-web-kit:** syncTranslatorLocaleFromManager is removed from @authup/client-web-kit. Call syncLocale(app, { match: matchLocale }) from @ilingo/vuecs instead.
* the image no longer strips a leading server/core from the container command, and the worker answers GET / with 404.

### Features

* add a filter rail and sortable columns to the admin console ([#3939](https://github.com/authup/authup/issues/3939)) ([cbb9f23](https://github.com/authup/authup/commit/cbb9f23ea63ecc4beb163d6eb4729a4f53c104a7))
* adopt routup body media types, upsert responses and route coverage ([#3920](https://github.com/authup/authup/issues/3920)) ([64cc972](https://github.com/authup/authup/commit/64cc972fd306a55effbf2b17051fdf981d27fc3b))
* adopt routup, hapic, nuxt and vuecs features ([#3933](https://github.com/authup/authup/issues/3933)) ([35bfa2e](https://github.com/authup/authup/commit/35bfa2e5d4493ecfb74d32e1b84e84c0e349cb27))
* bump dependencies and adopt their new features ([#3914](https://github.com/authup/authup/issues/3914)) ([aaf787b](https://github.com/authup/authup/commit/aaf787b98e6409c8f3e68e54a051d37f3093f551))
* **client-admin-console:** adopt vuecs features and rework header and navigation ([#3995](https://github.com/authup/authup/issues/3995)) ([1b530ef](https://github.com/authup/authup/commit/1b530ef0c2c6e1d301a5c8f208af5f957a6f2693))
* **client-admin-console:** check permissions and section the record overviews ([#3962](https://github.com/authup/authup/issues/3962)) ([33448df](https://github.com/authup/authup/commit/33448dfc3fc199954a538a08428db6f5981d1580))
* **client-admin-console:** give every record view its own route ([#3961](https://github.com/authup/authup/issues/3961)) ([9c087d8](https://github.com/authup/authup/commit/9c087d882f8a8eef44371c4982528550e03aeaf3))
* **client-admin-console:** group record pages into overview, access, security and activity ([#3945](https://github.com/authup/authup/issues/3945)) ([489eac4](https://github.com/authup/authup/commit/489eac42217fdc7bc19a598a02f678a25d411fff))
* **client-admin-console:** live URL generator, cross-realm performer filter, permission check data ([#3971](https://github.com/authup/authup/issues/3971)) ([9cb5081](https://github.com/authup/authup/commit/9cb50818440bb182fc50a79a9fe60d6b1c2490a5))
* **client-admin-console:** record pages for sessions and events, one activity view ([#3969](https://github.com/authup/authup/issues/3969)) ([8c7522e](https://github.com/authup/authup/commit/8c7522e3bac436abb25bf9334f4ca7ceffb0f899))
* **client-admin-console:** remove the sign-ins count from the realm overview ([#4009](https://github.com/authup/authup/issues/4009)) ([8464426](https://github.com/authup/authup/commit/84644261de9301dab6bbf770f565dacec705dff2))
* **client-admin-console:** test a client's sign-in flow from its authorization view ([#3977](https://github.com/authup/authup/issues/3977)) ([84d4a9f](https://github.com/authup/authup/commit/84d4a9f02c7f88d874ea73a71f9060729ed68b81))
* **client-web-admin-kit:** add the admin kit with the filter rail blocks ([#3943](https://github.com/authup/authup/issues/3943)) ([a4b902d](https://github.com/authup/authup/commit/a4b902d84cb4be814d49cb22ee0efbb5be322650)), closes [#3942](https://github.com/authup/authup/issues/3942)
* **client-web-admin-kit:** embeddable entity data views on @vuecs/filters ([#3951](https://github.com/authup/authup/issues/3951)) ([34ad662](https://github.com/authup/authup/commit/34ad6629e40f5109bce8c85904a59fdd9e9d8f03))
* **client-web-components:** host-defined form section layout and order ([#3984](https://github.com/authup/authup/issues/3984)) ([affef3d](https://github.com/authup/authup/commit/affef3dece17fdfe16ffeaf2a010c618f0bacab2))
* **client-web-components:** realm switcher at the top of the admin sidebar ([#3998](https://github.com/authup/authup/issues/3998)) ([0d1893a](https://github.com/authup/authup/commit/0d1893a1531fa02404b605f8eb2fa1db37010cb7))
* **client-web-components:** reusable junction assignment views ([#3978](https://github.com/authup/authup/issues/3978)) ([1c5312b](https://github.com/authup/authup/commit/1c5312b3e643c78e2a14b33c33e41ee9c1303022))
* **client-web-components:** reusable record views with a link resolver ([#3981](https://github.com/authup/authup/issues/3981)) ([82245d3](https://github.com/authup/authup/commit/82245d3500e3f4d0485a3ff56a344bb6849ca454))
* **client-web-components:** show the account prompt as account rows ([#3992](https://github.com/authup/authup/issues/3992)) ([af0f510](https://github.com/authup/authup/commit/af0f5106c30913f683d43015c0f7d26b384193da))
* **client-web-kit:** adopt @vuecs/data 1.0, translated toast labels and a pagination landmark ([#3953](https://github.com/authup/authup/issues/3953)) ([f4b9895](https://github.com/authup/authup/commit/f4b9895f2358342fe32fb649db4d3eed2f93caae)), closes [#3955](https://github.com/authup/authup/issues/3955)
* **client-web-kit:** adopt new vuecs and ilingo locale and pagination features ([#3938](https://github.com/authup/authup/issues/3938)) ([58990a5](https://github.com/authup/authup/commit/58990a563be0a0a8c3859b7e6ede82019f42ab4c))
* clientMatch policy and client_admin role ([#3913](https://github.com/authup/authup/issues/3913)) ([29b08be](https://github.com/authup/authup/commit/29b08be9bfc970248dab41ae6f376bd3f13a689f))
* **core-http-kit:** realm for createClientTokenCreator ([#3912](https://github.com/authup/authup/issues/3912)) ([cafe55f](https://github.com/authup/authup/commit/cafe55ffd380df90f91ac1234d9a96a60f9b1d72)), closes [#3908](https://github.com/authup/authup/issues/3908)
* **core-kit:** give client and identity-provider validation failures their own codes ([#3994](https://github.com/authup/authup/issues/3994)) ([0ec9ee5](https://github.com/authup/authup/commit/0ec9ee5f83b3ea1695fcaa9c86d8e9f6a1b5cbbe)), closes [#3948](https://github.com/authup/authup/issues/3948)
* custom user and role attributes under attributes ([#4016](https://github.com/authup/authup/issues/4016)) ([739c6f0](https://github.com/authup/authup/commit/739c6f0c45dd076c2fe706ee0b912118c0f754fa))
* entity change feed for durable delivery of domain events ([#3919](https://github.com/authup/authup/issues/3919)) ([287ec70](https://github.com/authup/authup/commit/287ec70c3757e99a9d061f0ab10fb8a889ba4ba0))
* per-realm workflow settings ([#4020](https://github.com/authup/authup/issues/4020)) ([4f0bf16](https://github.com/authup/authup/commit/4f0bf160c5ca3a5a7c97bb5aa70753972c8087a4))
* rapiq filter syntax and url page state in data views, bump vuecs ([#4010](https://github.com/authup/authup/issues/4010)) ([e74e0bb](https://github.com/authup/authup/commit/e74e0bbaeb5d3178de495b486a87d9f7100e14cb))
* realm-aware device page and attribute and preference forms ([#4036](https://github.com/authup/authup/issues/4036)) ([14f7c8e](https://github.com/authup/authup/commit/14f7c8e3f00e63eb98e412106fc8e6cf64b80384))
* remove the image's server/core prefix and the worker's GET / ([#3936](https://github.com/authup/authup/issues/3936)) ([94405b8](https://github.com/authup/authup/commit/94405b8ee1ae9b5901bd34cf2b2ef9ad12e7b371))
* serve a landing page to browsers at GET / ([#4006](https://github.com/authup/authup/issues/4006)) ([57a86b9](https://github.com/authup/authup/commit/57a86b95eae89efe7cb61cdad24fd8598d841744))
* serve the deployment status at /.well-known/authup-configuration ([#4007](https://github.com/authup/authup/issues/4007)) ([41c5997](https://github.com/authup/authup/commit/41c5997d19ba0bf5d8d11dd367344cf557f33c8e))
* **server-core:** find audit events by every entity they touch ([#3944](https://github.com/authup/authup/issues/3944)) ([ff03149](https://github.com/authup/authup/commit/ff031497ddf7aa8d35c1fcd8f183bbf0189cc080))
* **server-core:** identity-provider and policy settings on the attribute store ([#4035](https://github.com/authup/authup/issues/4035)) ([98ee28d](https://github.com/authup/authup/commit/98ee28d2150636d3447d913eaf597651d9b71934))
* **server-core:** mint entity ids as UUIDv7 ([#3923](https://github.com/authup/authup/issues/3923)) ([2ffe117](https://github.com/authup/authup/commit/2ffe11725bde51fc8764d0c9a9eee3c428ea106c)), closes [#3918](https://github.com/authup/authup/issues/3918)
* split the components out of client-web-kit into client-web-components ([#3960](https://github.com/authup/authup/issues/3960)) ([2d439d3](https://github.com/authup/authup/commit/2d439d394c2afcc3497694fe17114d93e3f1c372))
* store attribute values as text and filter them through a value hash ([#4039](https://github.com/authup/authup/issues/4039)) ([281ff9b](https://github.com/authup/authup/commit/281ff9ba98aa2e8015e7e28208442b894fa46466))
* store attribute values with their type ([#4015](https://github.com/authup/authup/issues/4015)) ([f8bd0f9](https://github.com/authup/authup/commit/f8bd0f9ab62219eda04a36818a1ed2e8a3672f2e))


### Bug Fixes

* adopt envix 2 and typeorm-extension 4.7 ([#3959](https://github.com/authup/authup/issues/3959)) ([6c43e73](https://github.com/authup/authup/commit/6c43e737759bf52c546a4fbdab13773fa3444a04))
* adopt vuecs, vite and hapic features ([#4043](https://github.com/authup/authup/issues/4043)) ([e73c5f5](https://github.com/authup/authup/commit/e73c5f5460caeca8761262ab4e636e9466e46e33)), closes [#4001](https://github.com/authup/authup/issues/4001)
* beta.77 review follow-ups (delegation spec, upgrade notes, release config) ([#3901](https://github.com/authup/authup/issues/3901)) ([091464b](https://github.com/authup/authup/commit/091464be7f1202c6766bffbaff6e0a31d2620fc9))
* beta.78 review follow-ups (policy options, legacy attributes, refresh queue, versions) ([#4046](https://github.com/authup/authup/issues/4046)) ([01c08b9](https://github.com/authup/authup/commit/01c08b927d86925e7e84dad56a785423ec28a092))
* **client-admin-console:** give a record opened by its name the URL of its id ([#3990](https://github.com/authup/authup/issues/3990)) ([24b5693](https://github.com/authup/authup/commit/24b5693cc22838df0b05620fcf798c0461243a02))
* **client-admin-console:** space the record view switch buttons ([43af820](https://github.com/authup/authup/commit/43af82089a998d48cb1e3f8f35970b603c0e94f8))
* **client-web-admin-kit:** never compose an empty and() filter ([#3958](https://github.com/authup/authup/issues/3958)) ([a232dd9](https://github.com/authup/authup/commit/a232dd98f06c1cbe845c3f54842371c0798964e8))
* **client-web-kit:** never refresh from the authentication hook during a server render ([#3926](https://github.com/authup/authup/issues/3926)) ([92966c4](https://github.com/authup/authup/commit/92966c4755cbb6cba1277136c3fd6e047e566d5e))
* **client-web-theme:** paint stat cards on the elevated surface ([#3997](https://github.com/authup/authup/issues/3997)) ([88cfaee](https://github.com/authup/authup/commit/88cfaee6e4175f1726f926dc49cf744ba6c2bad1))
* **deps-dev:** bump cross-spawn from 7.0.6 to 7.1.2 ([#3954](https://github.com/authup/authup/issues/3954)) ([c62ff83](https://github.com/authup/authup/commit/c62ff830a2111a86e5df01c3be9d9a390da3dd81))
* **deps-dev:** bump node-forge from 1.4.3 to 1.4.4 ([#3985](https://github.com/authup/authup/issues/3985)) ([3a9feec](https://github.com/authup/authup/commit/3a9feec72683e388a5deebb4236d857f7a368ad2))
* **deps:** bump tada5hi/monoship from 2.2.1 to 2.3.0 ([#4021](https://github.com/authup/authup/issues/4021)) ([51b9910](https://github.com/authup/authup/commit/51b9910c94cfadd0b29b7914e60c1a618366882e))
* **deps:** bump tada5hi/monoship from 2.3.0 to 2.4.0 ([#4037](https://github.com/authup/authup/issues/4037)) ([5f3528b](https://github.com/authup/authup/commit/5f3528b86f9fa0ea80089ca73e47d01fcac18372))
* **deps:** bump the minorandpatch group across 1 directory with 15 updates ([#3972](https://github.com/authup/authup/issues/3972)) ([47966fc](https://github.com/authup/authup/commit/47966fc1501d606164beb1e5f28d69946506fb77))
* never refresh a token twice across server renders and tabs ([#3927](https://github.com/authup/authup/issues/3927)) ([589ac82](https://github.com/authup/authup/commit/589ac82096e333580478aef977f70f6fde47cb1a))
* run dev from source and follow the color mode in native controls ([#3952](https://github.com/authup/authup/issues/3952)) ([8af549b](https://github.com/authup/authup/commit/8af549b606f23a54b3f22964343af72baf6c6bc3))
* **server-core:** answer a server error with its status text ([#4005](https://github.com/authup/authup/issues/4005)) ([4eab9d4](https://github.com/authup/authup/commit/4eab9d466af09c1d96706dbb5b8fa9041cfb3381))
* **server-core:** complete event references and audit cascaded deletes ([#4014](https://github.com/authup/authup/issues/4014)) ([c6856d2](https://github.com/authup/authup/commit/c6856d2c1aff41fdea5a0fe777de5812e3afcc3c))
* **server-core:** give event references an id primary key ([#3950](https://github.com/authup/authup/issues/3950)) ([9220496](https://github.com/authup/authup/commit/9220496ab5b36d07ad4756df2470dd7a9e71a2f8))
* **server-core:** stamp iat and exp of an exchanged token from one clock read ([3722b67](https://github.com/authup/authup/commit/3722b67671624c5daab2fbe29fc9bedf3584077d))
* **server-core:** validate partial identity-provider updates and adopt rapiq 2.8.1 features ([#4042](https://github.com/authup/authup/issues/4042)) ([05e8a01](https://github.com/authup/authup/commit/05e8a01e837cddd55c44a0a0a0a25d1622befc86))
* **specs:** make OAuth2TokenGrantResponse.expires_in optional ([#3993](https://github.com/authup/authup/issues/3993)) ([13fbff3](https://github.com/authup/authup/commit/13fbff37ff5c8fbb9a648855980f262f32ec420c)), closes [#3988](https://github.com/authup/authup/issues/3988)


### Code Refactoring

* **client-web-components:** adopt the released vuecs components ([#3987](https://github.com/authup/authup/issues/3987)) ([2a31cd6](https://github.com/authup/authup/commit/2a31cd633929a7187108f5f090d629c3cc2fa4c2))
* **client-web-kit:** replace useTranslator with @ilingo/vue useTranslate ([#3991](https://github.com/authup/authup/issues/3991)) ([db81b61](https://github.com/authup/authup/commit/db81b61f4c1fbc76f775eb9c2294493ce2da3db2))

## [1.0.0-beta.77](https://github.com/authup/authup/compare/v1.0.0-beta.76...v1.0.0-beta.77) (2026-11-23)


### ⚠ BREAKING CHANGES

* APathPicker, APolicyPicker, AClientPicker and ARealmPicker (the form picker) are renamed to AForm<Entity>Picker; ARealmGrid is renamed to ARealmPicker.
* JunctionEntityService subclasses declare `ownerRealm = { key: '<column>' }` instead of `ownerRealmKey = '<column>'`, and read the column as `this.ownerRealm.key`.
* **server-adapter-kit:** RedisTokenCache is no longer exported by @authup/server-adapter-kit; import it from @authup/server-adapter-redis.

### Features

* bump rapiq and vuecs, adopt their new features ([#3898](https://github.com/authup/authup/issues/3898)) ([83d9bcb](https://github.com/authup/authup/commit/83d9bcba1c05d12a0126b1b557082a89f20d2774))
* encode kit path ids, realm picker layouts, error and cache fixes ([#3900](https://github.com/authup/authup/issues/3900)) ([4245ac2](https://github.com/authup/authup/commit/4245ac22ef95120853b38a00c40391546ac2d4e0))
* publish the resource-server surface from access and server-kit ([#3895](https://github.com/authup/authup/issues/3895)) ([f2b31f3](https://github.com/authup/authup/commit/f2b31f37b4c7c23b3c9744c706267f78e0381206))
* **server-core:** client-owned provisioning relations, owned delegation ([#3892](https://github.com/authup/authup/issues/3892)) ([55687bc](https://github.com/authup/authup/commit/55687bca714722d700714396cb851eacfaa9fdf5))


### Bug Fixes

* console shell csp and config global, web-kit form and scope fixes ([#3893](https://github.com/authup/authup/issues/3893)) ([50e1b0d](https://github.com/authup/authup/commit/50e1b0d9653a5a7f05bce65a32a426c91b8ba777))
* **deps:** bump all dependencies except typescript and envix ([#3880](https://github.com/authup/authup/issues/3880)) ([7e85d52](https://github.com/authup/authup/commit/7e85d52b0e89e63f715aa80ab5469e3e0047c0f4))
* **deps:** bump routup to 6.5 and the routup plugins ([#3883](https://github.com/authup/authup/issues/3883)) ([6412493](https://github.com/authup/authup/commit/6412493b07c253592837d00fadc595c444dff43b))
* resolve uuid-shaped names after an id miss, token subjects by id only ([#3896](https://github.com/authup/authup/issues/3896)) ([f7a2438](https://github.com/authup/authup/commit/f7a2438476571126148827a0c9ee92dd6c053bf8)), closes [#3848](https://github.com/authup/authup/issues/3848)
* **server-adapter-kit:** upstream errors, redis cache package ([#3894](https://github.com/authup/authup/issues/3894)) ([8354fff](https://github.com/authup/authup/commit/8354fff1955b0bbfa6d6e40fab47b66269e4c086))
* **server-core:** lock CLI migrations, drop the public qualifier ([#3891](https://github.com/authup/authup/issues/3891)) ([5d87eba](https://github.com/authup/authup/commit/5d87ebaa6a82cfcd349624e1f93a37aa14c04d00))
* write explicit extensions on relative imports ([f08d954](https://github.com/authup/authup/commit/f08d954210d0da91b9513f416e863c2e230a61c0)), closes [#3843](https://github.com/authup/authup/issues/3843)

## [1.0.0-beta.76](https://github.com/authup/authup/compare/v1.0.0-beta.75...v1.0.0-beta.76) (2026-11-13)


### Features

* answer /livez and /readyz on every listener ([#3842](https://github.com/authup/authup/issues/3842)) ([5f0f568](https://github.com/authup/authup/commit/5f0f56807809ce3a8dad16c211838b982dbec1f8))
* bound and abort client calls and token verification ([#3834](https://github.com/authup/authup/issues/3834)) ([9a6efdc](https://github.com/authup/authup/commit/9a6efdc02895c14c9a8994d3da71fec7cc6fd3b4))
* **core-http-kit:** accept a signal and a timeout on every api method ([#3835](https://github.com/authup/authup/issues/3835)) ([9d9eb5b](https://github.com/authup/authup/commit/9d9eb5bfb0a4e66f6869130e0f0b0a69543ee530))


### Bug Fixes

* **deps:** bump routup and typeorm, adopt nodemailer send signal ([#3839](https://github.com/authup/authup/issues/3839)) ([cb7981b](https://github.com/authup/authup/commit/cb7981bf67beddca12f836c44fed44201388cf1a))
* **deps:** bump the minorandpatch group across 1 directory with 38 updates ([#3837](https://github.com/authup/authup/issues/3837)) ([ec11818](https://github.com/authup/authup/commit/ec11818f5d5cd6aa35bc3a1948e8173fce4027e4))
* ensure consistent version for release ([bea871f](https://github.com/authup/authup/commit/bea871f21bd2c5ec6517e1e15171a9bf7b9d425a))
* **server-core:** evaluate record policies on the full row and keep the candidate total ([#3832](https://github.com/authup/authup/issues/3832)) ([18043b7](https://github.com/authup/authup/commit/18043b725b82d78be4d55cedb73634cab7bad8a2))

## [1.0.0-beta.75](https://github.com/authup/authup/compare/v1.0.0-beta.74...v1.0.0-beta.75) (2026-11-12)


### Features

* **access:** helpers to evaluate permission bindings without a catalog ([#3822](https://github.com/authup/authup/issues/3822)) ([b792a7b](https://github.com/authup/authup/commit/b792a7b9468f4209b7a6040827d17348c97b8962))
* **access:** lower a pending policy to a pass and a fail condition ([#3826](https://github.com/authup/authup/issues/3826)) ([1255d9f](https://github.com/authup/authup/commit/1255d9fb785d47fd93d2f7a2a7d7f1e857a96034))
* **core-kit:** allow camelCase token exchange capability types ([#3810](https://github.com/authup/authup/issues/3810)) ([3b8b5da](https://github.com/authup/authup/commit/3b8b5da17d8239d6a7e7007e61e1dcb6d6543542))
* localized event names and scope labels on the device and consent pages ([#3814](https://github.com/authup/authup/issues/3814)) ([48d66df](https://github.com/authup/authup/commit/48d66df3423e9668a3b395c012e034ede83f4152))
* **server-core:** register a tag-invalidated read cache ([#3815](https://github.com/authup/authup/issues/3815)) ([2979752](https://github.com/authup/authup/commit/2979752178de23d057bd761747b8fc6db2d53542))


### Bug Fixes

* **deps-dev:** bump node-forge from 1.4.2 to 1.4.3 ([#3812](https://github.com/authup/authup/issues/3812)) ([2a8a3d3](https://github.com/authup/authup/commit/2a8a3d387218549d478fbfe41be1079f4ea8d8d8))
* **deps:** bump nodemailer ([#3809](https://github.com/authup/authup/issues/3809)) ([18b0fa6](https://github.com/authup/authup/commit/18b0fa6b9665710715c1bb5fe5fba5527bf5e36d))
* **deps:** bump redis-extension to v3 and ioredis to v6 ([#3820](https://github.com/authup/authup/issues/3820)) ([838cebe](https://github.com/authup/authup/commit/838cebe0cccddcc77c3865856e6aeeeeb702d260))
* **deps:** bump the minorandpatch group with 4 updates ([#3807](https://github.com/authup/authup/issues/3807)) ([2a2567f](https://github.com/authup/authup/commit/2a2567fbdc1ac26483d9aa37c6022f44fce4c8f7))
* **deps:** bump the minorandpatch group with 9 updates ([#3819](https://github.com/authup/authup/issues/3819)) ([0082ac6](https://github.com/authup/authup/commit/0082ac6593923b3744d8635f7d2747409e1583b9))
* ensure consistent version for release ([aedbeca](https://github.com/authup/authup/commit/aedbeca2d6a4ac565e0af465752405204d783845))
* policy pre-gate, inline policy children and cache-outage reads ([#3827](https://github.com/authup/authup/issues/3827)) ([d40eb8b](https://github.com/authup/authup/commit/d40eb8be0044d81600f7e43dfbf9428435e2210f))
* **server-core:** authorize path creates on the locked parent and fence cached grants ([#3813](https://github.com/authup/authup/issues/3813)) ([f4bcf52](https://github.com/authup/authup/commit/f4bcf52a480e9a693ea92835dcc5484e15463337))
* **server-core:** invalidate cached reads through derived tags ([#3816](https://github.com/authup/authup/issues/3816)) ([e55fd7f](https://github.com/authup/authup/commit/e55fd7fe16f33b82ee2d9e22307701a57165c692))
* **server-core:** report a grant whose policy cannot be projected instead of dropping it ([#3824](https://github.com/authup/authup/issues/3824)) ([8491e5b](https://github.com/authup/authup/commit/8491e5bb70bd2ea580b175fa0bb337b30abba145)), closes [#3823](https://github.com/authup/authup/issues/3823)

## [1.0.0-beta.74](https://github.com/authup/authup/compare/v1.0.0-beta.73...v1.0.0-beta.74) (2026-11-09)


### ⚠ BREAKING CHANGES

* **client-web-kit:** cookiePath is written and cleared in normalized form ('/ui/' becomes '/ui'), and host-supplied cookie functions no longer receive the install-time shadow unsets unless cookieShadowCleanup is set.

### Features

* add rfc 8693 token exchange for delegated capability tokens ([#3802](https://github.com/authup/authup/issues/3802)) ([aa1fe5e](https://github.com/authup/authup/commit/aa1fe5eeb243b9bab0e3871596ea4518c89c4b4c))
* provision token exchange capabilities and guard exchange client authentication ([#3806](https://github.com/authup/authup/issues/3806)) ([d685bce](https://github.com/authup/authup/commit/d685bceddd5d2ebb1f9a56f2285fb4e9b65f1f4c))


### Bug Fixes

* **client-web-kit:** keep host cookie stores intact on install ([#3799](https://github.com/authup/authup/issues/3799)) ([7ffe960](https://github.com/authup/authup/commit/7ffe960afe05912e3aeca43b973987ca5638e814))
* **deps:** bump tada5hi/monoship from 2.2.0 to 2.2.1 ([#3795](https://github.com/authup/authup/issues/3795)) ([c1b79fd](https://github.com/authup/authup/commit/c1b79fd59f6c49bf2916b68a4ad867f68cf35bb8))
* **deps:** bump the minorandpatch group with 4 updates ([#3796](https://github.com/authup/authup/issues/3796)) ([6ec1932](https://github.com/authup/authup/commit/6ec19323d78af57cec99ade21a6c959d5176190c))
* **deps:** bump the minorandpatch group with 4 updates ([#3800](https://github.com/authup/authup/issues/3800)) ([de6f7d8](https://github.com/authup/authup/commit/de6f7d84cdb9bcb03cb809866a206de98fb92254))
* ensure consistent version for release ([8fed879](https://github.com/authup/authup/commit/8fed8790f6079a83f552d5859d60642cc38cf383))
* **server-core:** accept long issued JWTs in token introspection and revocation ([#3805](https://github.com/authup/authup/issues/3805)) ([e92e057](https://github.com/authup/authup/commit/e92e057df004c1550f9ed50620623f01753a9ebc))
* **server-core:** stop serving expired tokens from the verifier cache ([#3804](https://github.com/authup/authup/issues/3804)) ([cfc4e9c](https://github.com/authup/authup/commit/cfc4e9c1cf8a7cbc87980f02a59bbebb1d00140c)), closes [#3803](https://github.com/authup/authup/issues/3803)

## [1.0.0-beta.73](https://github.com/authup/authup/compare/v1.0.0-beta.72...v1.0.0-beta.73) (2026-11-01)


### ⚠ BREAKING CHANGES

* All Authup packages now require Node.js >=26.0.0.

### Features

* allow colons in permission names ([#3780](https://github.com/authup/authup/issues/3780)) ([fc9b729](https://github.com/authup/authup/commit/fc9b72974e2d6db03e328281e31448b4dee8a61f))


### Bug Fixes

* **access:** enforce Sunday time policy restrictions ([#3787](https://github.com/authup/authup/issues/3787)) ([175546d](https://github.com/authup/authup/commit/175546d56b98fd87a579a99acb7574f5c9331509))
* **deps-dev:** bump happy-dom from 20.14.6 to 21.0.4 ([#3766](https://github.com/authup/authup/issues/3766)) ([e379de7](https://github.com/authup/authup/commit/e379de751d653557652b907d0a7a0a20b2a3584e))
* **deps-dev:** bump node-forge from 1.4.0 to 1.4.2 ([#3784](https://github.com/authup/authup/issues/3784)) ([313dc18](https://github.com/authup/authup/commit/313dc18fe622287762b02235123ae570df4b8d34))
* **deps-dev:** bump postcss-selector-parser from 7.1.5 to 7.1.6 ([#3710](https://github.com/authup/authup/issues/3710)) ([3f1645f](https://github.com/authup/authup/commit/3f1645ff3d462ce99a3fca7c1a40ae133d5f43d0))
* **deps-dev:** bump serialize-javascript from 7.1.2 to 7.1.4 ([#3767](https://github.com/authup/authup/issues/3767)) ([40e159c](https://github.com/authup/authup/commit/40e159c89298391e5da772d25d7945e62c689108))
* **deps-dev:** bump seroval from 1.6.9 to 1.7.5 ([#3781](https://github.com/authup/authup/issues/3781)) ([d2ab325](https://github.com/authup/authup/commit/d2ab325840f377aa3efdaa7364de8b36e92727cc))
* **deps-dev:** bump svgo from 4.0.2 to 4.1.0 ([#3578](https://github.com/authup/authup/issues/3578)) ([ad418f7](https://github.com/authup/authup/commit/ad418f7af9957b77648f074fcd597bebc8b6f67d))
* **deps:** bump @grpc/grpc-js from 1.14.4 to 1.14.5 ([#3700](https://github.com/authup/authup/issues/3700)) ([d66de93](https://github.com/authup/authup/commit/d66de9386cd553d7b4ad89dd0243d0b69406274b))
* **deps:** bump @nuxt/nitro-server and nuxt ([#3786](https://github.com/authup/authup/issues/3786)) ([2015c31](https://github.com/authup/authup/commit/2015c31daaacf1217311be8a817aeff8072ef696))
* **deps:** bump @peculiar/x509 ([#3782](https://github.com/authup/authup/issues/3782)) ([1317de3](https://github.com/authup/authup/commit/1317de3f50aa2f6080daf8df89aa9a9d608c88ec))
* **deps:** bump fast-uri from 3.1.8 to 3.1.9 ([#3765](https://github.com/authup/authup/issues/3765)) ([23f82b9](https://github.com/authup/authup/commit/23f82b91405ba7c4f2be1f887bb3281359f5fe64))
* **deps:** bump proxy-addr from 2.0.7 to 2.0.8 ([#3707](https://github.com/authup/authup/issues/3707)) ([9540e2f](https://github.com/authup/authup/commit/9540e2f0e7e4e62e0aa6261f59f4e30ba4999c00))
* **deps:** bump qs from 6.16.0 to 6.17.0 ([#3778](https://github.com/authup/authup/issues/3778)) ([d2a95ad](https://github.com/authup/authup/commit/d2a95ad628def5081aa43c26c8971a266c562784))
* **deps:** bump the minorandpatch group across 1 directory with 8 updates ([#3776](https://github.com/authup/authup/issues/3776)) ([f527380](https://github.com/authup/authup/commit/f527380156bcc4934b415a77a5f860799de7694e))
* **deps:** bump the minorandpatch group with 4 updates ([#3783](https://github.com/authup/authup/issues/3783)) ([3194b6d](https://github.com/authup/authup/commit/3194b6da88b8552c9d4b66eec8c782197021f832))
* ensure consistent version for release ([7ea4da9](https://github.com/authup/authup/commit/7ea4da9f30215fc8325374100c0d75675a14d57c))
* harden record reach, concurrent updates and factor management ([#3793](https://github.com/authup/authup/issues/3793)) ([a3886da](https://github.com/authup/authup/commit/a3886da794c9ffc93027d6968f341fa30ed02241))
* **server-core:** harden attribute, policy, stats and MFA authorization ([#3792](https://github.com/authup/authup/issues/3792)) ([3e93fe7](https://github.com/authup/authup/commit/3e93fe76c277b0e7ae107a8c0caad33c2cdfcd3e))
* **server-core:** reject disabled LDAP identity providers ([#3788](https://github.com/authup/authup/issues/3788)) ([3814878](https://github.com/authup/authup/commit/38148782bb8615eeb255a907bc1a4a936a5ebcef))
* **server-core:** reject expired sessions during token introspection ([#3789](https://github.com/authup/authup/issues/3789)) ([4eb1136](https://github.com/authup/authup/commit/4eb1136ef3f17676dafe26264df9f9aa2338c2db))


### Build System

* require Node.js 26 and upgrade eslint config ([af74365](https://github.com/authup/authup/commit/af74365e779dfac0bdda276bfb77b822f47730fa))

## [1.0.0-beta.72](https://github.com/authup/authup/compare/v1.0.0-beta.71...v1.0.0-beta.72) (2026-10-27)


### ⚠ BREAKING CHANGES

* **server-core:** a permission, role, scope or policy created without a realmId is now global instead of landing in the caller's realm; a realm admin must send its realm id or receives 403. A name-keyed PUT or update without realmId addresses the global row (users, clients and identity providers: the caller's realm). An unknown realmId in the body answers 400. clientId can no longer be changed on update. Existing rows are not migrated; see the upgrade notes.
* `realms` on POST /authorization/check now selects the definition realms; the former meaning is `targetRealms`, in the request and on each entry. GET /authorization answers realmId, clientId and decisionStrategy. Upgrade the server and @authup/client-web-kit together.

### Features

* check realm- and client-owned permissions in the batch authorization check ([#3770](https://github.com/authup/authup/issues/3770)) ([bff9f21](https://github.com/authup/authup/commit/bff9f21fce84cd6756578a55e203a784299fb53a)), closes [#3769](https://github.com/authup/authup/issues/3769)
* **server-config:** raise the default per-user rate limit to 15000 requests a minute ([68c0f11](https://github.com/authup/authup/commit/68c0f1110a0191574c89da2e5077afa6739258cb))
* **server-core:** treat an absent and a null realmId alike on create ([#3771](https://github.com/authup/authup/issues/3771)) ([e72bfc5](https://github.com/authup/authup/commit/e72bfc535932f4a9becc66c9e1158d3a28b557d9))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 6 updates ([#3762](https://github.com/authup/authup/issues/3762)) ([355fb17](https://github.com/authup/authup/commit/355fb17ffe76ecf53d3d4c352138a20bd1410fda))
* ensure consistent version for release ([93c44a5](https://github.com/authup/authup/commit/93c44a5a3d5b6f53b008ae64c4da4364ba1f7d25))
* **server-core:** report no grants for an introspected token without the global scope ([#3773](https://github.com/authup/authup/issues/3773)) ([1a6aecc](https://github.com/authup/authup/commit/1a6aeccfb8c05c1322b0f9c6a4f481e1f967bf8b)), closes [#3749](https://github.com/authup/authup/issues/3749)

## [1.0.0-beta.71](https://github.com/authup/authup/compare/v1.0.0-beta.70...v1.0.0-beta.71) (2026-10-20)


### Features

* **client-web-kit:** accept a client function as httpClient ([#3758](https://github.com/authup/authup/issues/3758)) ([2f004f6](https://github.com/authup/authup/commit/2f004f602fb32057f8262a63b9a7a626b39f69f7))


### Bug Fixes

* **client-web-nuxt:** keep user-facing urls public when serverApiURL is set ([#3756](https://github.com/authup/authup/issues/3756)) ([a1699d2](https://github.com/authup/authup/commit/a1699d27389bd6b65477c3a62b0d615a409ad94d)), closes [#3754](https://github.com/authup/authup/issues/3754)
* **core-http-kit:** reject token endpoint errors instead of refreshing ([#3759](https://github.com/authup/authup/issues/3759)) ([b54b8ef](https://github.com/authup/authup/commit/b54b8ef3be29b56fa5822b1512c7ddf353a6bcb2))
* **deps:** bump @node-rs/bcrypt from 1.10.9 to 2.0.0 in the majorprod group across 1 directory ([#3727](https://github.com/authup/authup/issues/3727)) ([4f69422](https://github.com/authup/authup/commit/4f6942258d0037320f07ffc55ecdfdb1d106e92b))
* ensure consistent version for release ([fef42da](https://github.com/authup/authup/commit/fef42da2ee5197d92d1196409b321826f36e7cc3))
* **server-auth-console:** render identity provider links with the public url ([#3753](https://github.com/authup/authup/issues/3753)) ([b2cd648](https://github.com/authup/authup/commit/b2cd64871620a27e589d963f311f6dbdcbc3b1c0))

## [1.0.0-beta.70](https://github.com/authup/authup/compare/v1.0.0-beta.69...v1.0.0-beta.70) (2026-10-19)


### ⚠ BREAKING CHANGES

* **server-adapter-kit:** verify tokens through vouchly ([#3745](https://github.com/authup/authup/issues/3745))
* **server-adapter-kit:** ITokenVerifierCache is renamed to IVerifierCache and its get/set methods to getToken/setToken; implementations must also provide getJwk/setJwk. MemoryTokenVerifierCache and RedisTokenVerifierCache are renamed to MemoryVerifierCache and RedisVerifierCache.
* **server-core:** evaluate single-record checks through the access record helpers ([#3735](https://github.com/authup/authup/issues/3735))
* **access:** a REALM_UPDATE grant at own (or ownOrNull) reach updates the actor's own realm only; before, the reach factor neutral-passed and such a grant updated every realm. resourceRealmMatch is deprecated.
* **server-core:** a permission or policy whose tree only reads the identity (no permission-binding policy) now evaluates for a token without `global` instead of denying. Grant-bound permissions still deny, and naming another subject on the check routes still requires permission_check.

### Features

* **access:** record-reach helpers and a required realm on entity updates ([#3732](https://github.com/authup/authup/issues/3732)) ([9a46f98](https://github.com/authup/authup/commit/9a46f987d4d134f46862ecba7b633aa853b77928))
* **server-adapter-kit:** cache signing keys in TokenVerifier ([#3739](https://github.com/authup/authup/issues/3739)) ([cf30274](https://github.com/authup/authup/commit/cf3027447aa2e1b8f46cd66aa7100a3c4a564c74))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 8 updates ([#3747](https://github.com/authup/authup/issues/3747)) ([072e407](https://github.com/authup/authup/commit/072e40743474056fd6cb5c4bdf2ff912d172b2f0))
* **deps:** patch vulnerable transitive dependencies ([#3721](https://github.com/authup/authup/issues/3721)) ([4e2003a](https://github.com/authup/authup/commit/4e2003acb86a5061f702a0f0913ee99257166ba5))
* ensure consistent version for release ([b483f08](https://github.com/authup/authup/commit/b483f08b23183dbfbe72f97c9f664a02a0cf7726))
* follow-ups from the README rewrite ([#3744](https://github.com/authup/authup/issues/3744)) ([#3750](https://github.com/authup/authup/issues/3750)) ([e79a2c6](https://github.com/authup/authup/commit/e79a2c6aeaa426c1d291cdaf7fb25770f4d2ebc5))
* **server-adapter-kit:** reject altered token strings and short RSA keys ([#3743](https://github.com/authup/authup/issues/3743)) ([ec15ef2](https://github.com/authup/authup/commit/ec15ef2a5f22926245870da213d2e0f93f68175e))
* **server-core:** let a token's scope restrict its grants, never its identity ([#3723](https://github.com/authup/authup/issues/3723)) ([37c8609](https://github.com/authup/authup/commit/37c8609954a0d348d5eadc5bf8b3752fcdbd2200))
* **server-core:** never substitute the caller's bearer for a supplied token ([#3724](https://github.com/authup/authup/issues/3724)) ([ff650b6](https://github.com/authup/authup/commit/ff650b60082282e271617b8fd6fc59ca13bc2a01))
* **server-core:** take a role attribute's realm from the stored role ([#3748](https://github.com/authup/authup/issues/3748)) ([2e2a826](https://github.com/authup/authup/commit/2e2a826328f30a20693e80226eeb73194d2e2e35))


### Code Refactoring

* **server-adapter-kit:** verify tokens through vouchly ([#3745](https://github.com/authup/authup/issues/3745)) ([2b23de4](https://github.com/authup/authup/commit/2b23de4bda0329d455bc23b5273b5b5cd3dc5a64))
* **server-core:** evaluate single-record checks through the access record helpers ([#3735](https://github.com/authup/authup/issues/3735)) ([ad33d06](https://github.com/authup/authup/commit/ad33d068f58184aaeb85e9a45f9a8a885f1eb414))

## [1.0.0-beta.69](https://github.com/authup/authup/compare/v1.0.0-beta.68...v1.0.0-beta.69) (2026-10-14)


### ⚠ BREAKING CHANGES

* **server-core:** a script authenticating over HTTP Basic by name as a user or client outside the master realm must use its own realm's nested routes or the identity's id.
* `IdentityPermissionBindingPolicyEvaluator` takes no constructor argument and reads the identity's grants from `identity.grants`; an evaluation without them denies with `DATA_MISSING`. server-core's `PolicyEngine` and `OAuth2AccessPolicyEvaluator` no longer take an identity permission provider.
* harden the HTTP layer, domain events and client cookies (security hardening 3/3) ([#3692](https://github.com/authup/authup/issues/3692))
* harden login workflows, authorization reads and provisioning (security hardening 2/3) ([#3691](https://github.com/authup/authup/issues/3691))
* bind tokens, keys and sessions to their realm (security hardening 1/3) ([#3690](https://github.com/authup/authup/issues/3690))

### Features

* **server-core:** realm-scoped token endpoint ([#3686](https://github.com/authup/authup/issues/3686)) ([9c43a11](https://github.com/authup/authup/commit/9c43a11e51e3aa4466dc6dc56041c1b5fcec8ab6))


### Bug Fixes

* beta.69 release blockers (rate limit, login throttle, helm worker, release-as) ([#3718](https://github.com/authup/authup/issues/3718)) ([240ddac](https://github.com/authup/authup/commit/240ddac038a39f731d31778a355bc62e4b17923d))
* bind tokens, keys and sessions to their realm (security hardening 1/3) ([#3690](https://github.com/authup/authup/issues/3690)) ([3d031be](https://github.com/authup/authup/commit/3d031be98f5a0848c663c30521e83d0bf18dedac))
* **deps:** bump source-map-js from 1.2.1 to 1.2.2 in /docs ([#3712](https://github.com/authup/authup/issues/3712)) ([1af4a68](https://github.com/authup/authup/commit/1af4a689b38b6b8b9df41b94626d43988f7cbb47))
* **deps:** bump the minorandpatch group with 30 updates ([#3716](https://github.com/authup/authup/issues/3716)) ([a615381](https://github.com/authup/authup/commit/a6153819c733522f4e556df96028d54c8578322a))
* harden login workflows, authorization reads and provisioning (security hardening 2/3) ([#3691](https://github.com/authup/authup/issues/3691)) ([ea60877](https://github.com/authup/authup/commit/ea60877881679eea9c0ac562281c6897a55b8707))
* harden the HTTP layer, domain events and client cookies (security hardening 3/3) ([#3692](https://github.com/authup/authup/issues/3692)) ([6f33cd6](https://github.com/authup/authup/commit/6f33cd63e89fbf18ea899cb3fe4bab16c11a45d8))
* remove some unnecessary sidebar items ([802ecd2](https://github.com/authup/authup/commit/802ecd2a00f9388e417ec045baefa20d9924b6eb))
* **server-core:** resolve Basic names in the route realm or master ([#3715](https://github.com/authup/authup/issues/3715)) ([da615bd](https://github.com/authup/authup/commit/da615bdd48b634631c13c20ecbd6db0137cb60a7))


### Code Refactoring

* read the identity's grants from policy data ([#3702](https://github.com/authup/authup/issues/3702)) ([231bd6b](https://github.com/authup/authup/commit/231bd6b5982cd2ce3d677fc278bcadcf2e5e244c))

## [1.0.0-beta.68](https://github.com/authup/authup/compare/v1.0.0-beta.67...v1.0.0-beta.68) (2026-09-25)


### ⚠ BREAKING CHANGES

* **client-web-kit:** `loggedIn`, `setAccessToken`, `setRefreshToken`, `setAccessTokenExpireDate`, `setIdToken`, `setRealm`, `setCookiesRead`, the LOGGING_IN/LOGGED_IN/LOGGING_OUT/LOGGED_OUT/RESOLVING/RESOLVED and REALM_UPDATED dispatcher events, `ALogin`, `LanguageSwitcherDropdown`, `registerIconCollections()` and `CookieName.USER` are removed. See the "Removed kit APIs" upgrading note for the replacements.

### Features

* **client-web-kit:** remove deprecated store API ([#3666](https://github.com/authup/authup/issues/3666)) ([50b27a0](https://github.com/authup/authup/commit/50b27a00c85cf83d6206e9fe4d1dae1f547957b1))
* identity-provider enrollment gating ([#3675](https://github.com/authup/authup/issues/3675)) ([8ce62e2](https://github.com/authup/authup/commit/8ce62e2f66bff7cd1c3992d50aeefb65e21a2cbd))
* localized built-in names, shared console config, admin page harness, provisioning backfill batch ([#3661](https://github.com/authup/authup/issues/3661)) ([34d963f](https://github.com/authup/authup/commit/34d963f12c65c51dabee8316fc5c80ee1c0f3570))
* **server-auth-console:** render the visitor's session on /authorize ([#3662](https://github.com/authup/authup/issues/3662)) ([0f7f50a](https://github.com/authup/authup/commit/0f7f50a55e03baeb9019627aa48cc15cd2987e7a))
* **server-core:** health endpoint for the worker role ([#3682](https://github.com/authup/authup/issues/3682)) ([e0f3462](https://github.com/authup/authup/commit/e0f3462731d5b49027bb7b37f06fd722505e9be4))


### Bug Fixes

* **authup:** inline dev stylesheets; ship a default console favicon ([#3677](https://github.com/authup/authup/issues/3677)) ([929b008](https://github.com/authup/authup/commit/929b008b33699aafcbfe0cb0f27e3ced794349ca))
* ensure consistent version for release ([45e6080](https://github.com/authup/authup/commit/45e6080bacdf9bc65874a0b65e420dd22bf1a5fd))
* **kit:** keep the type of a serialized string ([#3673](https://github.com/authup/authup/issues/3673)) ([e4fc61a](https://github.com/authup/authup/commit/e4fc61a73c37bc237545e49103cca378beaaa34c)), closes [#3671](https://github.com/authup/authup/issues/3671)
* **server-core:** feed identity-provider mappers the merged claims ([#3680](https://github.com/authup/authup/issues/3680)) ([688f87f](https://github.com/authup/authup/commit/688f87fda40a3cc98852f63faf883ff69f9607c2)), closes [#3674](https://github.com/authup/authup/issues/3674)
* **server-core:** harden the extra-attribute writer ([#3672](https://github.com/authup/authup/issues/3672)) ([4a200c2](https://github.com/authup/authup/commit/4a200c25011ec931b025a17c45a10028e193a443)), closes [#3670](https://github.com/authup/authup/issues/3670)

## [1.0.0-beta.67](https://github.com/authup/authup/compare/v1.0.0-beta.66...v1.0.0-beta.67) (2026-09-24)


### ⚠ BREAKING CHANGES

* EntityStatsQuery drops granularity/days in favour of rapiq groups/aggregates, StatsGranularity and EntityStatsBucket are removed (EntityStatsRow, EventStatsRow), and EntityStatsMeta carries bucket instead of granularity/days.
* GET /schemas/:name is removed in favour of GET /<collection>/@schema, and client.schema.getOne(name) in favour of client.<entity>.getSchema(). The unreleased GET /events/stats moved to GET /events/@stats.

### Features

* **docs:** redesign the documentation site with Tailwind and Authup's brand palette ([#3627](https://github.com/authup/authup/issues/3627)) ([76c2295](https://github.com/authup/authup/commit/76c2295294949a0f6731ad90e0bce31a4b2f261e))
* grouped event counts behind GET /events/stats and the admin console dashboard ([#3638](https://github.com/authup/authup/issues/3638)) ([2ef361b](https://github.com/authup/authup/commit/2ef361bbfbcc73ef38f0c3c919e6ac84b970d383))
* grouped statistics on rapiq 2.4.0 and daily event rollups ([#3657](https://github.com/authup/authup/issues/3657)) ([c581906](https://github.com/authup/authup/commit/c581906c80e8c89440eb05f24d991aa38468cca7))
* open policy type registry for the authorization catalog, align realmMatch validation ([#3644](https://github.com/authup/authup/issues/3644)) ([d0096f5](https://github.com/authup/authup/commit/d0096f5d3c6d19b870783edc9395b7396d3080fd))
* organize users and clients in per-realm folders (paths) ([#3615](https://github.com/authup/authup/issues/3615)) ([672a92a](https://github.com/authup/authup/commit/672a92a574340b31b7558d8d8f17a9c89d018647))
* per-entity statistics and schema facets (/&lt;collection&gt;/[@stats](https://github.com/stats), /&lt;collection&gt;/[@schema](https://github.com/schema)) ([#3649](https://github.com/authup/authup/issues/3649)) ([7ab1869](https://github.com/authup/authup/commit/7ab1869cb69ceba77167f5b6d2dbe61ab19cf764))
* **server-core:** adopt typeorm-extension 4.2.0 (UTC timestamps, database locks) ([#3652](https://github.com/authup/authup/issues/3652)) ([8f00082](https://github.com/authup/authup/commit/8f00082ca68fcb712b84810db402db70923492b1))
* **server-core:** filter createdAt/updatedAt by range on every collection ([#3643](https://github.com/authup/authup/issues/3643)) ([efc3b1a](https://github.com/authup/authup/commit/efc3b1a2ad46f1e2e74e962b95124ad9200c0a37)), closes [#3639](https://github.com/authup/authup/issues/3639)


### Bug Fixes

* bound authorization-check verdicts by a server-computed policy expiry ([#3653](https://github.com/authup/authup/issues/3653)) ([48f820b](https://github.com/authup/authup/commit/48f820bff9247b05f2a2474d5a1a4464c54c5496))
* **deps:** bump the majorprod group with 6 updates ([#3658](https://github.com/authup/authup/issues/3658)) ([74531c4](https://github.com/authup/authup/commit/74531c46d741a23cf7e3ea4f89dfead1778adfca))
* **docs:** address review feedback on hero CTA, flyout tokens and copy failures ([#3660](https://github.com/authup/authup/issues/3660)) ([9c98eca](https://github.com/authup/authup/commit/9c98eca98d2a835329781696c7673fb2ee6b89b2))
* ensure consistent version for release ([101db34](https://github.com/authup/authup/commit/101db3427f1ab362bd0b4b4aad6c2b7e81f4e993))
* evaluate UPDATE permissions against the stored row as well as the updated one ([#3655](https://github.com/authup/authup/issues/3655)) ([bbace32](https://github.com/authup/authup/commit/bbace32ad4f94607804eb1a1c974eb60188bae59))
* follow-ups of the per-realm folders feature ([#3645](https://github.com/authup/authup/issues/3645)) ([bb3a117](https://github.com/authup/authup/commit/bb3a117b965087204d6e7f1dd581bf50bf16d96f))
* **server-core:** answer the same status for a malformed uuid on every dialect ([#3651](https://github.com/authup/authup/issues/3651)) ([34c22d3](https://github.com/authup/authup/commit/34c22d3e1900a076f40f149a733c3839110a8efe)), closes [#3650](https://github.com/authup/authup/issues/3650)
* **server-core:** cache the authorization catalog reads with subscriber invalidation ([#3656](https://github.com/authup/authup/issues/3656)) ([2604842](https://github.com/authup/authup/commit/2604842ee36d5b0394624258dc12484aa3de6bd4))
* **server-core:** delete folder trees without mysql cascade chains ([#3659](https://github.com/authup/authup/issues/3659)) ([035d8c5](https://github.com/authup/authup/commit/035d8c50b6f75e05100af629a221177bd6e5f3ba))
* **server-core:** narrow the self-service session revoke by its filter ([#3648](https://github.com/authup/authup/issues/3648)) ([ee843c8](https://github.com/authup/authup/commit/ee843c8562ae809da41d5a856f60362f2f503001)), closes [#3642](https://github.com/authup/authup/issues/3642)
* settle a binding-node grant policy false and refuse an unloadable definition tree ([#3637](https://github.com/authup/authup/issues/3637)) ([771e33b](https://github.com/authup/authup/commit/771e33bcc7df1b479bdd5dbd196da11567568ddb)), closes [#3633](https://github.com/authup/authup/issues/3633) [#3634](https://github.com/authup/authup/issues/3634)

## [1.0.0-beta.66](https://github.com/authup/authup/compare/v1.0.0-beta.65...v1.0.0-beta.66) (2026-09-21)


### Features

* account-level locale and color mode preference ([#3622](https://github.com/authup/authup/issues/3622)) ([66b147c](https://github.com/authup/authup/commit/66b147ca95dd362b232a5806b5f7f181b576b02b))
* **authup:** sign the CLI in through the device grant and manage entities over the typed client ([#3614](https://github.com/authup/authup/issues/3614)) ([9647056](https://github.com/authup/authup/commit/9647056f44ad48388891726138c32e6c4d7ea405))
* batch permission check at POST /authorization/check ([#3603](https://github.com/authup/authup/issues/3603)) ([57eb8d4](https://github.com/authup/authup/commit/57eb8d4dde731098ce76f88e794c0caead6618b3))
* carry the RP's language and color mode into the hosted pages ([#3620](https://github.com/authup/authup/issues/3620)) ([31817c5](https://github.com/authup/authup/commit/31817c5abd9c7b13b2933f03d19625712d746a6c))
* **client-web-kit:** default the UI hints from the preference cookies ([#3621](https://github.com/authup/authup/issues/3621)) ([d734681](https://github.com/authup/authup/commit/d734681829229c8562aff964ad9b8055fd8fc5e1))
* device authorization grant (RFC 8628) ([#3587](https://github.com/authup/authup/issues/3587)) ([3ce3fd4](https://github.com/authup/authup/commit/3ce3fd42f4b506fc11087a41bfc2ebb1441cf238))
* expose complete authorization through introspection ([#3584](https://github.com/authup/authup/issues/3584)) ([3240951](https://github.com/authup/authup/commit/32409512c342f7e0cfd9a70eb638b5c9023da571))
* gate consoles on POST /authorization/check ([#3617](https://github.com/authup/authup/issues/3617)) ([146bb23](https://github.com/authup/authup/commit/146bb2316143924465a88a14e0a4748700486bbf))
* identity-provider login on the device page, bounded lookup forgiveness, access-policy deny rows ([#3610](https://github.com/authup/authup/issues/3610)) ([045583a](https://github.com/authup/authup/commit/045583aeecd295e79a27c18cbaef89ed906998e6))
* serve the authorization catalog at GET /authorization and the identity's grants on introspection ([#3588](https://github.com/authup/authup/issues/3588)) ([bd9b7d0](https://github.com/authup/authup/commit/bd9b7d03cf16de5fb4fbb3b866970e53de0a2416))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 19 updates ([#3625](https://github.com/authup/authup/issues/3625)) ([99f4ad5](https://github.com/authup/authup/commit/99f4ad52db40a979fde073f37b08e02172fe945a))
* ensure consistent version for release ([6c4868d](https://github.com/authup/authup/commit/6c4868d7fc634c4b39710965cc536f80a1be1f1a))
* narrow a user's client-owned grants to the token's client ([#3606](https://github.com/authup/authup/issues/3606)) ([5efbd46](https://github.com/authup/authup/commit/5efbd464f638bf23d441fd7ebece74a0342d69da))
* reorganize device http controllers ([fdfc3ba](https://github.com/authup/authup/commit/fdfc3badce6a3069a5cade8a670aa4e598aa6a57))
* **server-core:** check all permissions of client-owned roles ([#3612](https://github.com/authup/authup/issues/3612)) ([0782658](https://github.com/authup/authup/commit/078265854239e97581d00a843e34b17a9f48301d))
* **server-core:** gate the global-capable entity reads by realm reach ([#3593](https://github.com/authup/authup/issues/3593)) ([3dcd690](https://github.com/authup/authup/commit/3dcd69037e096a64d176cf8c255d6a636cdccabc))
* **server-core:** gate the identity-provider-account read with the compiled WHERE ([#3602](https://github.com/authup/authup/issues/3602)) ([2f12476](https://github.com/authup/authup/commit/2f124762f69f7d75608a5ca08cc7539d9f6cd971))
* **server-core:** raise a failed grant load and take the attribute owner from the relation id ([#3628](https://github.com/authup/authup/issues/3628)) ([9fd027b](https://github.com/authup/authup/commit/9fd027b7176ac11b7b18337d872da0cb3d6eb01f))
* **server-core:** realm-gate the junction reads, count the device deny, state the post contract ([#3598](https://github.com/authup/authup/issues/3598)) ([32a4fbf](https://github.com/authup/authup/commit/32a4fbfd99471be43d0e03df7205f13838f4aea0))
* **server-core:** refuse a bearer issued to a client on POST /authorize and device approve ([#3611](https://github.com/authup/authup/issues/3611)) ([3755fac](https://github.com/authup/authup/commit/3755fac54fab80cf48c1cd8ce6e423ce3c12c423))
* **server-core:** scope the check routes to the caller, and gate checks for other subjects behind permission_check ([#3605](https://github.com/authup/authup/issues/3605)) ([7e1d06d](https://github.com/authup/authup/commit/7e1d06dae16c8f6b1a237f39fdab6a46a2c1ff06))

## [1.0.0-beta.65](https://github.com/authup/authup/compare/v1.0.0-beta.64...v1.0.0-beta.65) (2026-09-08)


### ⚠ BREAKING CHANGES

* `secretHashed` / `secretEncrypted` sent on a client update are ignored; rotate the secret through `POST /clients/:id/secret` to change the storage mode.
* resolveConfig and readConfigFromEnv of the three console services return a Promise; an embedder calling either directly needs an await.

### Features

* **core-http-kit,server-core,client-admin-console,i18n:** expose realm endpoints and deployment urls ([#3570](https://github.com/authup/authup/issues/3570)) ([cd18972](https://github.com/authup/authup/commit/cd1897203c61ff381adbe0a69bdcc11a8dfcbce1))
* **create-authup:** add the install wizard package ([#3556](https://github.com/authup/authup/issues/3556)) ([5ae55bb](https://github.com/authup/authup/commit/5ae55bba7de988e258f13d81fd562d93b4c694b3))
* record an audit event per back-channel logout delivery ([#3560](https://github.com/authup/authup/issues/3560)) ([4fbcd57](https://github.com/authup/authup/commit/4fbcd577bb91078bf8efdbe453685741224bb32c))
* rotate client secrets through a dedicated endpoint and encrypt them at rest ([#3562](https://github.com/authup/authup/issues/3562)) ([440f964](https://github.com/authup/authup/commit/440f9641996a816bbc60e81b71cb50f52dbc31b2))
* **server-core:** encrypt identity-provider secrets at rest ([#3569](https://github.com/authup/authup/issues/3569)) ([73e8a4e](https://github.com/authup/authup/commit/73e8a4ecfb9c1bec13b6c64321a5a8e72c08a034))
* **server-core:** project the query schema registry into the OpenAPI document ([#3561](https://github.com/authup/authup/issues/3561)) ([f04f631](https://github.com/authup/authup/commit/f04f6313f0af4a83c675745b7497a729ca176cdf))


### Bug Fixes

* **authup,client-web-kit,server-config-kit:** declare missing internal dependencies ([6bc436f](https://github.com/authup/authup/commit/6bc436f17e48016dc27308b4a54005570a6eb9e0))
* **deps:** bump azure/setup-helm from 4 to 5 ([#3571](https://github.com/authup/authup/issues/3571)) ([5b27ff2](https://github.com/authup/authup/commit/5b27ff29924f28e43d4099969b1229cf505d8697))
* **deps:** bump the minorandpatch group across 1 directory with 14 updates ([#3573](https://github.com/authup/authup/issues/3573)) ([867a3a2](https://github.com/authup/authup/commit/867a3a230c825649213194be824b69ab6fd6aac4))
* **deps:** drop the root overrides and dedupe typeorm, vue-router and pinia ([2ccd9e1](https://github.com/authup/authup/commit/2ccd9e16e0ec19d73b7ae2ed54277694e39b4ca7))
* ensure consistent version for release ([c1532f7](https://github.com/authup/authup/commit/c1532f7c05fb1c81f7ee7745f4bacc9dccb35b5a))
* **server-core:** enforce uniqueness of global permissions, roles, scopes and policies ([#3565](https://github.com/authup/authup/issues/3565)) ([a49ce82](https://github.com/authup/authup/commit/a49ce82374442f813e9e1638996fdee77a9659aa))
* **server-core:** make the field-condition redaction structural on every findMany ([#3567](https://github.com/authup/authup/issues/3567)) ([0df6eaa](https://github.com/authup/authup/commit/0df6eaa70825b9c937c63a52ef2a77b5d7078801)), closes [#3329](https://github.com/authup/authup/issues/3329)
* **server-core:** read-gate hashed client secrets like plaintext ones ([#3566](https://github.com/authup/authup/issues/3566)) ([d4e0ee3](https://github.com/authup/authup/commit/d4e0ee3820ae6af7d0a57933879f026b34482be5)), closes [#3328](https://github.com/authup/authup/issues/3328)
* **server-core:** serialize provisioning across replicas with an advisory lock ([#3558](https://github.com/authup/authup/issues/3558)) ([8bb218c](https://github.com/authup/authup/commit/8bb218c18dd3f13379aa58d97266a3bcfcf89727))
* work the beta.64 audit backlog ([#3555](https://github.com/authup/authup/issues/3555)) ([2332346](https://github.com/authup/authup/commit/23323463284dde07befd743479d20bf160c1e567))

## [1.0.0-beta.64](https://github.com/authup/authup/compare/v1.0.0-beta.63...v1.0.0-beta.64) (2026-09-04)


### ⚠ BREAKING CHANGES

* **docker,server-config:** FHS image layout, and one directory per concern ([#3546](https://github.com/authup/authup/issues/3546))
* **authup,server-core:** `authup core` is `authup start core`, `authup console [name]` is `authup start console [name]`, and `authup start --worker` is `authup start worker` (the flag is refused with a message naming the role). In a container, pass the command directly (`start`, `start worker`, `migration run`); the `server/core` prefix is deprecated and prints a notice. `PORT` and `HOST` are honored inside the container instead of being forced.
* **server-core,core-kit:** Client.scope and Client.rootUrl are gone from the domain type, the validator, the API payloads and the query schema, and the migration drops both columns with their data.
* `authup worker` and `server/core worker` are gone; use `authup start --worker` / `server/core start --worker`. `COMPONENTS_ENABLED` and `core.componentsEnabled` are no longer read; use `WORKER_ENABLED` and `core.worker.enabled`. A worker process fed `WORKER_ENABLED=false` refuses to start.
* **server-config:** an `authup.yml` section moves to the document root (`server.core.port` -> `core.port`, `server.adminConsole.enabled` -> `adminConsole.enabled`, and so on for the other two consoles). No environment variable changes. The prefix arrived with `authup.yml` in the current beta and never shipped in a release, so no migration is offered; the file read is permissive, so a document still carrying `server:` has that whole subtree skipped in silence.
* `email_verified` no longer reflects `User.active`. Every existing user backfills to unverified, so a relying party gating on the claim stops matching until the addresses are verified again or an admin sets the field. Claims that mirror a nullable column are now omitted rather than answered as `null` on both introspection endpoints and in every id_token; test for absence rather than for `null`. `User` gains a required `emailVerified` property.
* **authup,server-console-kit,server-admin-console,server-account-console,server-auth-console,server-core:** an experimental dev command serves the consoles from source ([#3522](https://github.com/authup/authup/issues/3522))
* **client-web-kit:** `store.user`, the `USER_UPDATED` payload and the `setUser` parameter widen from `Pick<User, 'id' | 'name' | 'displayName'>` to include `email`. Reading `store.user` is unaffected. A caller that CONSTRUCTS one, `store.setUser({ id, name, displayName })`, no longer compiles; pass the whole user row, or add `email`. This is the mirror image of #3481, which narrowed the same alias and was released as breaking for the same reason.
* `defineCLIConfigCommand` is no longer exported by `@authup/server-core`, and the package no longer ships `dist/config-schema.json`.
* **server-console-kit,server-admin-console,server-account-console,authup,server-core:** the consoles become services ([#3513](https://github.com/authup/authup/issues/3513))
* **server-auth-console,server-core:** the auth pages render in their own service ([#3511](https://github.com/authup/authup/issues/3511))
* **server-core,authup:** one authup.yml replaces the conf file family ([#3509](https://github.com/authup/authup/issues/3509))
* **server-core,authup:** move the operator CLI into the authup package ([#3507](https://github.com/authup/authup/issues/3507))
* **server-core,client-web-kit:** /admin, /account and /public move to /console/admin, /console/account and /console/auth/assets with no redirect. Rebuild and redeploy every console together with the server (a dist built for the old base serves a blank console); update proxy rules and bookmarks. buildConsoleLoginURL's output changed, so kit and server must be on the same release. Standalone hosts injecting basePath keep working with their own value; the defaults changed.
* **server-core:** `authup-server start|worker` refuse positional arguments, and the undocumented `--cD` / `--cF` spellings are removed. Use `--configDirectory` / `--configFile`.
* **server-core,client-admin-console,authup:** @authup/client-admin-console is a runtime dependency of server-core and is served by it (plan 081).
* **server-core:** `IClient` gains a required `account` member.
* **server-core:** POST/GET /token/introspect answer 401 to a request carrying no credentials. Send a live bearer (the introspected token itself, or the caller's own) or confidential client credentials. Public (authMethod 'none') clients cannot introspect by client_id alone.

### Features

* **authup,server-console-kit,server-admin-console,server-account-console,server-auth-console,server-core:** an experimental dev command serves the consoles from source ([#3522](https://github.com/authup/authup/issues/3522)) ([1bb3ab5](https://github.com/authup/authup/commit/1bb3ab50ae496051865650c1d0432ff46e5549cb))
* **authup,server-core:** start takes a role, and the container command is the CLI's own argv ([#3541](https://github.com/authup/authup/issues/3541)) ([779c95d](https://github.com/authup/authup/commit/779c95d4c6cfcfc8862cbc9fb55e7d9cfd0ddda2))
* **client-web-nuxt:** allow namespacing the session cookies ([#3529](https://github.com/authup/authup/issues/3529)) ([d526bcc](https://github.com/authup/authup/commit/d526bcc62724965ad2f1dc89aa67e008ecf71728))
* configuration is a property of the document, and a console is a service ([#3515](https://github.com/authup/authup/issues/3515)) ([b6fe8ef](https://github.com/authup/authup/commit/b6fe8ef5ceefc7f9564c0c85680fc18f1df9286b))
* **docker,server-config:** FHS image layout, and one directory per concern ([#3546](https://github.com/authup/authup/issues/3546)) ([d092d17](https://github.com/authup/authup/commit/d092d179822bb3b60db8157370284ef6328c1cde))
* **server-auth-console,server-core:** the auth pages render in their own service ([#3511](https://github.com/authup/authup/issues/3511)) ([5d0df26](https://github.com/authup/authup/commit/5d0df26d8df77deee1e9e40e8065ce850cbf7111))
* **server-config-kit,server-core:** declare the config schema as one registry ([#3508](https://github.com/authup/authup/issues/3508)) ([d263547](https://github.com/authup/authup/commit/d263547bb437df5f71706420dd06c89b6691b2d7))
* **server-console-kit,server-admin-console,server-account-console,authup,server-core:** the consoles become services ([#3513](https://github.com/authup/authup/issues/3513)) ([adb6073](https://github.com/authup/authup/commit/adb6073b7ef7006f1f963c6769844453b6ba7543))
* **server-core,authup:** move the operator CLI into the authup package ([#3507](https://github.com/authup/authup/issues/3507)) ([3dcfbcd](https://github.com/authup/authup/commit/3dcfbcd50497f99f9683d14b3ed64b2f6a2e0ae0))
* **server-core,authup:** one authup.yml replaces the conf file family ([#3509](https://github.com/authup/authup/issues/3509)) ([7fa9217](https://github.com/authup/authup/commit/7fa9217f7bc03afef4bc46756ceb884d37c8c62b))
* **server-core,client-admin-console,authup:** serve the admin console from server-core as a static SPA ([#3501](https://github.com/authup/authup/issues/3501)) ([1ea842c](https://github.com/authup/authup/commit/1ea842cf10e64559b140876ec1a757d9f338377c))
* **server-core,client-web-kit:** mount the consoles under /console/{admin,account,auth} ([#3503](https://github.com/authup/authup/issues/3503)) ([581e52c](https://github.com/authup/authup/commit/581e52cb9bd70ecb0753d065d4d3f2e5331d5492))
* **server-core,core-http-kit:** authorize info endpoint ([#3510](https://github.com/authup/authup/issues/3510)) ([9ba7b8d](https://github.com/authup/authup/commit/9ba7b8de36ff19718cb2294aa37b7a5d9b51dc35))
* **server-core,core-kit:** back-channel logout, locked user/client writes, client column cleanup ([#3540](https://github.com/authup/authup/issues/3540)) ([ba6215a](https://github.com/authup/authup/commit/ba6215ac28f07dec84cc829fdad9d02d8572d2d5))
* **server-core:** authenticate the account console with an opaque session cookie ([#3498](https://github.com/authup/authup/issues/3498)) ([d84b730](https://github.com/authup/authup/commit/d84b730b293c4c8f86af41d752ca1b771772600f))
* **server-core:** optional worker role ([#3497](https://github.com/authup/authup/issues/3497)) ([212b2af](https://github.com/authup/authup/commit/212b2af219b7c31c1c740ed6bbbcb545f095591a))
* **server-core:** require authorization on the token introspection endpoint ([#3493](https://github.com/authup/authup/issues/3493)) ([4ea479a](https://github.com/authup/authup/commit/4ea479a744d6f2b96c28e6ea1709a7c2ac23511e))
* the worker is a flag on start, and componentsEnabled becomes core.worker.enabled ([#3538](https://github.com/authup/authup/issues/3538)) ([55d740e](https://github.com/authup/authup/commit/55d740ea2142c28de7442c34096a0deab7bebb99))


### Bug Fixes

* **authup:** subtract the deployment path prefix from the console mount ([#3534](https://github.com/authup/authup/issues/3534)) ([96e8425](https://github.com/authup/authup/commit/96e8425b0f74689319274b42f0832dec2b88bc20)), closes [#3531](https://github.com/authup/authup/issues/3531)
* **client-account-console:** scope console session cookies to the deployment base path ([#3496](https://github.com/authup/authup/issues/3496)) ([8c7cf38](https://github.com/authup/authup/commit/8c7cf3885580bd76a831bf2b498c7c7ee8a45169)), closes [#3495](https://github.com/authup/authup/issues/3495)
* **client-web-kit:** retain the introspection email on store.user ([#3517](https://github.com/authup/authup/issues/3517)) ([107aff4](https://github.com/authup/authup/commit/107aff4337abdabcabe2c5046281160e55726294)), closes [#3506](https://github.com/authup/authup/issues/3506)
* **client-web-theme,client-admin-console:** restore the admin console full height chain ([#3523](https://github.com/authup/authup/issues/3523)) ([5ab0264](https://github.com/authup/authup/commit/5ab0264d2aa7b526c39a2168b349fc4cef737c4f))
* **deps:** bump nodemailer in the minorandpatch group ([#3552](https://github.com/authup/authup/issues/3552)) ([52036e9](https://github.com/authup/authup/commit/52036e907d13731fc50d6cf6a32c00183ac85976))
* **deps:** bump qs from 6.15.3 to 6.16.0 ([#3548](https://github.com/authup/authup/issues/3548)) ([f0e65d1](https://github.com/authup/authup/commit/f0e65d138ca0bd3a1f339014471eaf5c4a6a4b73))
* **deps:** bump the minorandpatch group across 1 directory with 26 updates ([#3537](https://github.com/authup/authup/issues/3537)) ([0ba8493](https://github.com/authup/authup/commit/0ba8493d76b742ee22572f15d65bfcc76bf71032))
* email_verified gets a column of its own, and the OIDC claims get declared ([#3525](https://github.com/authup/authup/issues/3525)) ([05d2783](https://github.com/authup/authup/commit/05d2783b43eca4fc01adb1b7eba1d9989339cb19))
* ensure consistent version for release ([0fa4627](https://github.com/authup/authup/commit/0fa4627735bb21bcf8ae4d980259fc488b2a95a2))
* resolve beta.64 release blockers ([#3553](https://github.com/authup/authup/issues/3553)) ([7016523](https://github.com/authup/authup/commit/7016523d6fa6c179a8c3b7a5330a6ee5c6478897))
* **server-config,server-auth-console,authup:** reach the API on an internal address ([#3551](https://github.com/authup/authup/issues/3551)) ([a7f56f5](https://github.com/authup/authup/commit/a7f56f5b80b0f97d40cafafa4153477933a5e84b)), closes [#3550](https://github.com/authup/authup/issues/3550)
* **server-core,docs:** boot on sqlite when no database is configured ([#3549](https://github.com/authup/authup/issues/3549)) ([a730461](https://github.com/authup/authup/commit/a730461746457be2d2a74a055e7c1470a76413b2))
* **server-core,server-kit:** write the entity audit row on the persist transaction ([#3545](https://github.com/authup/authup/issues/3545)) ([38bf1f5](https://github.com/authup/authup/commit/38bf1f5c36c13f5f87cff164030c6a877ccd168b))
* **server-core:** make the just-in-time dev mode reachable ([#3492](https://github.com/authup/authup/issues/3492)) ([cca0247](https://github.com/authup/authup/commit/cca02471c853194199829948eea16826b83609a5))
* **server-core:** read the CLI meta from the package, refuse stray positionals on start/worker ([#3502](https://github.com/authup/authup/issues/3502)) ([68e81d7](https://github.com/authup/authup/commit/68e81d7c013bc9d60676f1e5e2ad60e6d3ffd91d))
* **server-core:** refuse an unknown migration operation instead of applying migrations ([#3544](https://github.com/authup/authup/issues/3544)) ([0c8d288](https://github.com/authup/authup/commit/0c8d288bc5a204f74a6422540373504fdae95e7c)), closes [#3542](https://github.com/authup/authup/issues/3542)


### Code Refactoring

* **server-config:** drop the server. prefix from every config section ([#3533](https://github.com/authup/authup/issues/3533)) ([775d095](https://github.com/authup/authup/commit/775d095b5fd49e66422153fa97b08eb375e241ab))

## [1.0.0-beta.63](https://github.com/authup/authup/compare/v1.0.0-beta.62...v1.0.0-beta.63) (2026-08-20)


### ⚠ BREAKING CHANGES

* **server-core:** align the token endpoint with RFC 7662/7009 ([#3488](https://github.com/authup/authup/issues/3488))
* **client-account-console:** a resource request carrying an expired, revoked or otherwise unverifiable bearer now answers 401 instead of 400. The error code is unchanged. The token endpoint keeps answering 400, but an unparsable refresh token now carries `invalid_grant` rather than `invalid_token`.
* **server-core:** `GET /identity-providers/:id` is no longer anonymous.
* **client-web-kit:** `store.user` and the `USER_UPDATED` dispatcher payload narrow from `User` to `Pick<User, 'id' | 'name' | 'displayName'>`; a consumer reading any other field gets a compile error. The `user` cookie is no longer written, and a same-named cookie on the origin is deleted once per browser. The never-populated `OAuth2TokenPayload.sub_name` is removed.
* AuthorizationRequest.target is removed. Set the destination as a `redirect` parameter on the redirect_uri instead. A client whose registered redirect pattern is the exact callback URL with no wildcard must widen it to match the query.

### Features

* **server-core:** complete a federated login through the hosted authorize ladder ([#3475](https://github.com/authup/authup/issues/3475)) ([31ad488](https://github.com/authup/authup/commit/31ad488ded840bf09ebd089e5619f32fbdb75589))
* **server-core:** verify the upstream provider's amr/acr per identity provider ([#3479](https://github.com/authup/authup/issues/3479)) ([3bfdcd5](https://github.com/authup/authup/commit/3bfdcd5deb674415832692c13014cbf608e99e76))


### Bug Fixes

* carry the post-login destination through the authorize flow ([#3476](https://github.com/authup/authup/issues/3476)) ([9d89a21](https://github.com/authup/authup/commit/9d89a21c180bd67612c1d640bdecab562dfb2f1e))
* **client-account-console:** render a retryable error state on a failed page load ([#3484](https://github.com/authup/authup/issues/3484)) ([11326f2](https://github.com/authup/authup/commit/11326f25a0d433137481ee6a482271a734518244))
* **client-web-kit:** derive the session user from the token introspection ([#3481](https://github.com/authup/authup/issues/3481)) ([2a7bbb9](https://github.com/authup/authup/commit/2a7bbb97aac40a05a3e45afc009ea73f56f42735))
* **deps:** bump strip-literal from 3.1.0 to 4.0.0 ([648ad73](https://github.com/authup/authup/commit/648ad73cc701fa1260b3e9a1b5823aa78d411b11))
* **deps:** bump the minorandpatch group with 4 updates ([#3472](https://github.com/authup/authup/issues/3472)) ([f10db10](https://github.com/authup/authup/commit/f10db108572b4382f6643780eae7a59a68c729d8))
* ensure consistent version for release ([9295774](https://github.com/authup/authup/commit/92957749e5cb41accd20afe345491f3548f1a71a))
* **server-core:** align the token endpoint with RFC 7662/7009 ([#3488](https://github.com/authup/authup/issues/3488)) ([50cb0f4](https://github.com/authup/authup/commit/50cb0f46749a59bec2abeca23edda64ae8378f89))
* **server-core:** gate the identity provider record read ([#3483](https://github.com/authup/authup/issues/3483)) ([865641d](https://github.com/authup/authup/commit/865641d5f96c25e58771fdb8c1e75008b715065c))
* **server-core:** writable directory defaults ([#3474](https://github.com/authup/authup/issues/3474)) ([32a6b13](https://github.com/authup/authup/commit/32a6b13737f7acbff4e334a496311b0309fbdf62))

## [1.0.0-beta.62](https://github.com/authup/authup/compare/v1.0.0-beta.61...v1.0.0-beta.62) (2026-08-18)


### Bug Fixes

* **access:** keep policy evaluator registrations inside their engine ([244080e](https://github.com/authup/authup/commit/244080e7c1f5b026d6377c02518059c8e2f45b39))
* **client-admin-console:** reset pagination when the sessions subject-kind filter changes ([#3462](https://github.com/authup/authup/issues/3462)) ([86e3af6](https://github.com/authup/authup/commit/86e3af6b724f1ec31a2e90324b54cc484d6199e7)), closes [#3443](https://github.com/authup/authup/issues/3443)
* **deps:** bump @rapiq/* to ^2.2.0 ([46c660b](https://github.com/authup/authup/commit/46c660b05fa2ad34d7ea233ebbbdd6baa40122c9))
* **deps:** bump hapic packages and typeorm-extension to their latest versions ([bff4b10](https://github.com/authup/authup/commit/bff4b10f29d57e42afca5e331b775ac1f6900970))
* **deps:** bump tada5hi/monoship from 2.1.0 to 2.2.0 ([#3410](https://github.com/authup/authup/issues/3410)) ([69c3a2b](https://github.com/authup/authup/commit/69c3a2b749abf11e78b48eeed17c83fb0d912ddc))
* **deps:** bump the minorandpatch group across 1 directory with 16 updates ([#3461](https://github.com/authup/authup/issues/3461)) ([bb1a33a](https://github.com/authup/authup/commit/bb1a33aa639016f2e0aee54121182cac88b471be))
* **deps:** bump the minorandpatch group across 1 directory with 9 updates ([#3470](https://github.com/authup/authup/issues/3470)) ([b1f9376](https://github.com/authup/authup/commit/b1f9376157ca2f0cb513f03f9c34b1bbe45ab2f2))
* **deps:** bump typeorm-extension from 4.0.0-beta.3 to 4.0.0 ([#3468](https://github.com/authup/authup/issues/3468)) ([f349f81](https://github.com/authup/authup/commit/f349f8148d918963d18e8f8a16fa8a26a64103bc))
* **deps:** realign vue override to 3.5.41 ([da5abc0](https://github.com/authup/authup/commit/da5abc0b6bbf709403ff5d34e65ee124fe293399))
* ensure consistent version for release ([96fc5fc](https://github.com/authup/authup/commit/96fc5fc851de0cf10436741e38ffdbff4b2c43b1))
* **errors:** let a present instanceof chain decide isAuthupError ([4fb8662](https://github.com/authup/authup/commit/4fb86621feba601870362a2eeab0099a13d7a607))
* **server-core:** batch the event retention sweep ([#3466](https://github.com/authup/authup/issues/3466)) ([4a2b351](https://github.com/authup/authup/commit/4a2b3514378899177e0a9f3d65009ca0ae96c9f4))
* **server-core:** declare a sort allow-list for the client-scope schema ([#3447](https://github.com/authup/authup/issues/3447)) ([8cf2cfe](https://github.com/authup/authup/commit/8cf2cfe9de74861471f73f0d6fe39c3aed9708fe))
* **server-core:** harden the federated login callback ([#3464](https://github.com/authup/authup/issues/3464)) ([d70de50](https://github.com/authup/authup/commit/d70de50e3121970e7647392c82ab24d44d42a32d))
* **server-core:** make the external identity unique per identity provider ([#3463](https://github.com/authup/authup/issues/3463)) ([59eab0c](https://github.com/authup/authup/commit/59eab0c612b949694a2e4ae4cb24158172fd0c63)), closes [#3442](https://github.com/authup/authup/issues/3442)

## [1.0.0-beta.61](https://github.com/authup/authup/compare/v1.0.0-beta.60...v1.0.0-beta.61) (2026-08-14)


### Features

* **server-core:** complete an identity-provider link on an authenticated request ([#3450](https://github.com/authup/authup/issues/3450)) ([78859b0](https://github.com/authup/authup/commit/78859b017d40ac167577973222fe5f9dc4ef98ee))


### Bug Fixes

* ensure consistent version for release ([0369d9f](https://github.com/authup/authup/commit/0369d9f2d8fbb0ee7bf1d742af5b31e7a16f55e6))
* return the federated login code to the relying party ([#3453](https://github.com/authup/authup/issues/3453)) ([2b6d489](https://github.com/authup/authup/commit/2b6d4895661c98f50a5b7a731c0f620b82236f7f))
* **server-core:** derive the federated identity from id_token and userinfo claims ([#3448](https://github.com/authup/authup/issues/3448)) ([28a89be](https://github.com/authup/authup/commit/28a89beecc290979e5bbcc3164d919212f731cbb))

## [1.0.0-beta.60](https://github.com/authup/authup/compare/v1.0.0-beta.59...v1.0.0-beta.60) (2026-08-13)


### ⚠ BREAKING CHANGES

* auth_sessions.client_id now names the client that first authorized on a session rather than the most recent one, so GET/DELETE /sessions?filter[clientId] selects on that basis. The two differ only where several applications share one session. Revocation that should reach every session an application served must filter auth_session_tokens.client_id instead.

### Features

* admin sessions overview ([#3420](https://github.com/authup/authup/issues/3420)) ([57e8af1](https://github.com/authup/authup/commit/57e8af1202d93d7ee0457bf52d67c5183c5b849c))
* audit event session attribution ([#3422](https://github.com/authup/authup/issues/3422)) ([6d7759b](https://github.com/authup/authup/commit/6d7759bd6fa4f773cd3155c6540649f50536593d))
* identity-provider account linking ([#3419](https://github.com/authup/authup/issues/3419)) ([f21d0e3](https://github.com/authup/authup/commit/f21d0e3ae96404ed2aca4215fe97c579f10ad18a))
* per-application session token attribution, inventory API and revocation ([#3404](https://github.com/authup/authup/issues/3404)) ([6027f84](https://github.com/authup/authup/commit/6027f849fda7ca1b115787e3ef7b08a750fd0778))
* schema index declarations backed by entity indexes (rapiq 2.0.0-beta.20) ([#3425](https://github.com/authup/authup/issues/3425)) ([d34afb7](https://github.com/authup/authup/commit/d34afb76143f08119e9c449201f975d8ba797788))
* session token visibility (admin user tab + account console) ([#3421](https://github.com/authup/authup/issues/3421)) ([776239d](https://github.com/authup/authup/commit/776239d468c7db2979c2670d728c9f5cbc619945))
* title-row action, breadcrumbs and record sub titles for the admin console ([#3430](https://github.com/authup/authup/issues/3430)) ([a4c590d](https://github.com/authup/authup/commit/a4c590d9035d28be0b8857ce78b6113deb24e7f7))


### Bug Fixes

* answer invalid_grant when a session is revoked mid-rotation ([#3437](https://github.com/authup/authup/issues/3437)) ([4375f45](https://github.com/authup/authup/commit/4375f4521a02f7279196e79210774eb6f864f664))
* **deps:** bump @rapiq/* to 2.0.0-beta.18 ([a01fabb](https://github.com/authup/authup/commit/a01fabbb6c7bf6671f3ccb757cd0c4c695510679))
* **deps:** bump @rapiq/* to 2.0.0-beta.19 ([21c92fb](https://github.com/authup/authup/commit/21c92fb67aead43a68c0152ef8d15507c2bf9130))
* **deps:** bump the minorandpatch group across 1 directory with 11 updates ([#3414](https://github.com/authup/authup/issues/3414)) ([f0706f2](https://github.com/authup/authup/commit/f0706f211884be8154766bd24ea45f3f696211ed))
* redo the v1.0.0-beta.60 release with consistent versions ([#3444](https://github.com/authup/authup/issues/3444)) ([5c04dc8](https://github.com/authup/authup/commit/5c04dc8daf28a01037949d8cb17e1de67ba10e6b))
* retain upstream failure detail for logging ([#3436](https://github.com/authup/authup/issues/3436)) ([#3438](https://github.com/authup/authup/issues/3438)) ([be67917](https://github.com/authup/authup/commit/be6791718671821b64aae689e56f440600d48acc))
* send the authorization code in the identity-provider token exchange ([#3433](https://github.com/authup/authup/issues/3433)) ([cddae1d](https://github.com/authup/authup/commit/cddae1dea5389d6bba40457e50990e2c01f32c7e))
* **server-core:** pin migration-authored constraint names on the entities ([#3408](https://github.com/authup/authup/issues/3408)) ([7800966](https://github.com/authup/authup/commit/78009665a8d5fc958dc92904e529e0fcdcee5b00))
* **server-core:** stop the refresh grant from re-attributing a session's device ([#3415](https://github.com/authup/authup/issues/3415)) ([57f462d](https://github.com/authup/authup/commit/57f462dfed9bbf4203626fa96dd88faf25be69a9))

## [1.0.0-beta.59](https://github.com/authup/authup/compare/v1.0.0-beta.58...v1.0.0-beta.59) (2026-08-04)


### ⚠ BREAKING CHANGES

* `**` is no longer accepted inside the host of a redirect pattern or a TRUSTED_ORIGINS entry. It matches the rest of the value outright, so `https://**.example.com/**` read as "any subdomain" but accepted every origin. A single `*` is unchanged. Stored patterns are not rewritten; new writes are rejected and an offending TRUSTED_ORIGINS value fails the boot with a message naming it.
* the five settings pages are gone and their URLs now leave the application, redirecting to <apiUrl>/account instead.
* the per-realm `web` system client is no longer provisioned. Existing rows survive untouched (still functional, but PUBLIC_URL / TRUSTED_ORIGINS changes no longer propagate to them), and realms created after the upgrade get no `web` client. Downstream applications must register their own client, e.g. once for every realm via a wildcard realm entry; see the migration recipe in docs/src/guide/deployment/upgrading.md. Leftover rows can be removed via the API or a wildcard `absent` child entry.
* @authup/server-core no longer embeds the auth UI under dist/ui; it resolves the @authup/client-auth-console package instead. The account console runtime-config global window.__AUTHUP_ACCOUNT__ (never released) is renamed to window.__AUTHUP__.
* rename client-web app to client-admin-console ([#3370](https://github.com/authup/authup/issues/3370))

### Features

* add the account console (/account self-service surface) ([#3373](https://github.com/authup/authup/issues/3373)) ([2e11e5f](https://github.com/authup/authup/commit/2e11e5f9895a84d0eca4cfd4ae1803dcfa90db5e))
* provision per-app system clients (admin-console, account-console) ([#3371](https://github.com/authup/authup/issues/3371)) ([140e9d2](https://github.com/authup/authup/commit/140e9d22789e2b0ed69517ce4cf4473c8d0c0b59))
* theme the served consoles from a mounted directory ([#3385](https://github.com/authup/authup/issues/3385)) ([8ffbbb1](https://github.com/authup/authup/commit/8ffbbb1551cc86e5f2dd919413dfb617ad5f47e6))
* wildcard realm provisioning, remove the web system client ([#3379](https://github.com/authup/authup/issues/3379)) ([b50c526](https://github.com/authup/authup/commit/b50c52623d51d299310da5a10aa7de35c84a70e1))


### Bug Fixes

* **authup:** align plan spec regexes with the client.admin-console selector ([#3372](https://github.com/authup/authup/issues/3372)) ([77fbd8c](https://github.com/authup/authup/commit/77fbd8c650b73f3ecbc272b93d023e0fe9c30617))
* **client-account-console:** mount the alert-dialog provider host ([b160113](https://github.com/authup/authup/commit/b1601132a6544feb5fe0d2a62f3622f922bdcf67))
* **deps-dev:** bump undici from 8.8.0 to 8.10.0 ([#3387](https://github.com/authup/authup/issues/3387)) ([821a264](https://github.com/authup/authup/commit/821a26483f31df3c83e7940461f10ccc1f5d305a))
* **deps:** bump @rapiq/* to 2.0.0-beta.15 ([66958e7](https://github.com/authup/authup/commit/66958e7f11a3462dce3cea6b74f0435c780524e7))
* **deps:** bump jose from 6.2.4 to 6.2.6 in the minorandpatch group ([#3388](https://github.com/authup/authup/issues/3388)) ([78923bb](https://github.com/authup/authup/commit/78923bb49ec389c3085854bc3d4388942bd054f8))
* **deps:** bump socket.io-parser from 4.2.6 to 4.2.7 ([#3389](https://github.com/authup/authup/issues/3389)) ([41b4890](https://github.com/authup/authup/commit/41b4890bc68da8e6f314cea5e52f30a971946866))
* **deps:** bump tada5hi/monoship from 2 to 2.1.0 ([#3386](https://github.com/authup/authup/issues/3386)) ([dc8ded6](https://github.com/authup/authup/commit/dc8ded6951d1b8c9062b76beb9bb94712c41710d))
* ensure consistent version for release ([95d42be](https://github.com/authup/authup/commit/95d42be70feeeab7fe45c7dc81638aedb0c4324b))
* **kit:** match single-* wildcard against a whole segment ([#3396](https://github.com/authup/authup/issues/3396)) ([1830978](https://github.com/authup/authup/commit/1830978d30d34947ab20cd43164f5b96129d3a70))
* redirect-pattern matching, plus fixes from the beta.58 release audit ([#3397](https://github.com/authup/authup/issues/3397)) ([e00c6ba](https://github.com/authup/authup/commit/e00c6ba635d206a16b5ad19467bd5540d021c37e))
* repair the account console session and the userinfo email claim ([#3384](https://github.com/authup/authup/issues/3384)) ([d8ff846](https://github.com/authup/authup/commit/d8ff846599259c5ac943d842f3fcb5811d7a08c8))
* repair the embedded vite SSR integration ([#3380](https://github.com/authup/authup/issues/3380)) ([acc6f48](https://github.com/authup/authup/commit/acc6f482617ec131fb8ab6a864e0f08710ec308c))


### Performance Improvements

* carry only the translations ilingo cannot resolve synchronously ([#3367](https://github.com/authup/authup/issues/3367)) ([f66175b](https://github.com/authup/authup/commit/f66175b4747be12272deb08ed5b71b0dc9aa6ffa))


### Code Refactoring

* consolidate self-service into the account console ([#3392](https://github.com/authup/authup/issues/3392)) ([f380f5f](https://github.com/authup/authup/commit/f380f5f90ee55c4a661e9e32cadc02c5f66ac2ef))
* extract the SSR auth UI into apps/client-auth-console ([#3375](https://github.com/authup/authup/issues/3375)) ([b131e2a](https://github.com/authup/authup/commit/b131e2ae81dfaf1aa46d44eaa0b32329d5227fbe))
* rename client-web app to client-admin-console ([#3370](https://github.com/authup/authup/issues/3370)) ([77d48a4](https://github.com/authup/authup/commit/77d48a45b39df21eae0e04c41c2ec3df001a7f64))

## [1.0.0-beta.58](https://github.com/authup/authup/compare/v1.0.0-beta.57...v1.0.0-beta.58) (2026-07-31)


### Features

* hand server-rendered data to the client instead of fetching it twice ([#3358](https://github.com/authup/authup/issues/3358)) ([0748d85](https://github.com/authup/authup/commit/0748d85a0475b1dbddbad80c10b9ce5f4a099ab2))


### Bug Fixes

* a user (or client) never moves between realms ([#3362](https://github.com/authup/authup/issues/3362)) ([d45cc67](https://github.com/authup/authup/commit/d45cc677a79330b43bb6b319b70d438fbba24576))
* **deps:** bump ilingo, validup and trapi to their latest versions ([6d69f90](https://github.com/authup/authup/commit/6d69f90665f23022de5bf3ef8c6916a50c449494))
* **deps:** bump the minorandpatch group with 4 updates ([#3359](https://github.com/authup/authup/issues/3359)) ([e1dbd50](https://github.com/authup/authup/commit/e1dbd509e2c0dd4931b8f1bb73c0e69a296bdadf))
* enforce the permission guard on entity index detail links ([#3363](https://github.com/authup/authup/issues/3363)) ([28c9c18](https://github.com/authup/authup/commit/28c9c18aee3a7c56561746f05febef8fa59ddecc))
* ensure consistent version for release ([d3d06f6](https://github.com/authup/authup/commit/d3d06f6a81a8fc548825bec9af551d0113eb2c89))
* name the file and issues when a provisioning file is invalid ([#3364](https://github.com/authup/authup/issues/3364)) ([6263c75](https://github.com/authup/authup/commit/6263c7579419963d42cc19c24779acb663fadc9f)), closes [#3357](https://github.com/authup/authup/issues/3357)


### Performance Improvements

* **ui:** bundle only the icons the apps render ([#3365](https://github.com/authup/authup/issues/3365)) ([7b1e041](https://github.com/authup/authup/commit/7b1e041ef006e3ac240fa8b5d49f0841f97e49f4)), closes [#3345](https://github.com/authup/authup/issues/3345)

## [1.0.0-beta.57](https://github.com/authup/authup/compare/v1.0.0-beta.56...v1.0.0-beta.57) (2026-07-29)


### ⚠ BREAKING CHANGES

* API consumers reading bare record bodies must unwrap data; old clients against a new server break (lockstep beta release).

### Features

* add a grant-types form control to the client form ([#3348](https://github.com/authup/authup/issues/3348)) ([0f4b675](https://github.com/authup/authup/commit/0f4b67513cf1bee06fc769668f636831f9de9c93))
* add a post-logout redirect-uri list to the client form ([#3350](https://github.com/authup/authup/issues/3350)) ([bdf23d1](https://github.com/authup/authup/commit/bdf23d12322171322e554fdafd0bdb190ad72e4f))
* configurable trust-proxy contract for client-IP derivation ([#3339](https://github.com/authup/authup/issues/3339)) ([10f3a76](https://github.com/authup/authup/commit/10f3a7663fddc21245a062ab63878f6233e18e7c))
* let attributeNames policy evaluate a list of attribute names ([#3326](https://github.com/authup/authup/issues/3326)) ([989ecc4](https://github.com/authup/authup/commit/989ecc47f957f0eecfd4945416976ec2066d9f9e)), closes [#3321](https://github.com/authup/authup/issues/3321)
* query-capability discovery via meta.schema + entity record response envelope ([#3332](https://github.com/authup/authup/issues/3332)) ([00f2f4c](https://github.com/authup/authup/commit/00f2f4c3aec069fef4b8eecc2da4d39ba19f0483))
* restore file config, harden the launcher and dedupe the UI bootstrap ([#3344](https://github.com/authup/authup/issues/3344)) ([13b611d](https://github.com/authup/authup/commit/13b611da9ee980d97887a2a542b84beae5f730ff))


### Bug Fixes

* annotate HTTPInjectionKey to keep declaration emit portable ([bb519ca](https://github.com/authup/authup/commit/bb519ca0663e55a6009d88361099694465107955))
* bind the login-throttle window start as a UTC literal ([#3336](https://github.com/authup/authup/issues/3336)) ([f210c0b](https://github.com/authup/authup/commit/f210c0bdf3844f4095edbd42d5d859d820745a7d))
* complete schema field projections and re-target role client FK ([#3324](https://github.com/authup/authup/issues/3324)) ([9eec343](https://github.com/authup/authup/commit/9eec343965bf98990560b0092d26bd0c82a2561f))
* decouple the /logout session revoke from cosmetic-param validity ([#3335](https://github.com/authup/authup/issues/3335)) ([1bd46c4](https://github.com/authup/authup/commit/1bd46c4ccda3a347a1af25f94852541b91d80be7))
* **deps:** bump @rapiq/* to 2.0.0-beta.11 ([#3333](https://github.com/authup/authup/issues/3333)) ([728dbb1](https://github.com/authup/authup/commit/728dbb1f16deb14c5901f0406a34ae50c791dbd6))
* **deps:** bump routup to v6.1.0 ([#3342](https://github.com/authup/authup/issues/3342)) ([fd8e18f](https://github.com/authup/authup/commit/fd8e18ff03d72fa2ccf98c6037514b75081715b6))
* **deps:** bump the minorandpatch group across 1 directory with 6 updates ([#3334](https://github.com/authup/authup/issues/3334)) ([4545dee](https://github.com/authup/authup/commit/4545deed8011b32a914dad979d5ce2e13d702650))
* **deps:** replace @rapiq/{typeorm,sql,memory} with @rapiq/adapter-* ([9219e75](https://github.com/authup/authup/commit/9219e75c10bf1ba9164804f8676b049b44dc549c)), closes [#3341](https://github.com/authup/authup/issues/3341)
* ensure consistent version for release ([40beaee](https://github.com/authup/authup/commit/40beaeefb89028a5e8b0ae60e48f6fb1c921b124))
* **errors:** keep guard inheritance match for JSON-rehydrated errors ([#3331](https://github.com/authup/authup/issues/3331)) ([352fccc](https://github.com/authup/authup/commit/352fccc591be502f20b4928767f7457bea278e1c))
* gate client secret projection at the schema level ([#3327](https://github.com/authup/authup/issues/3327)) ([a9a9c8b](https://github.com/authup/authup/commit/a9a9c8b0e7500c69bf2710d41945288df1b46333))
* provision client scopes into the client_scope junction ([#3354](https://github.com/authup/authup/issues/3354)) ([7866d76](https://github.com/authup/authup/commit/7866d76072457468da8b3932d4866d9e51184b50))
* space the redirect-uri list off the grant-types selection ([1c23b7b](https://github.com/authup/authup/commit/1c23b7b2f0e9d3d6492f624a44edd25022aa01a1))
* truncate the login-throttle key to the persisted actorName bound ([#3346](https://github.com/authup/authup/issues/3346)) ([6650d9b](https://github.com/authup/authup/commit/6650d9b154855a1b3c88a310c781c636322414fa))
* verify request credentials once across dispatch re-entries ([#3338](https://github.com/authup/authup/issues/3338)) ([773b9f4](https://github.com/authup/authup/commit/773b9f42233c2787b0b3a3a7a38a20346e336a89))

## [1.0.0-beta.56](https://github.com/authup/authup/compare/v1.0.0-beta.55...v1.0.0-beta.56) (2026-07-24)


### Bug Fixes

* **deps:** bump @rapiq/* to 2.0.0-beta.9 ([6475f2b](https://github.com/authup/authup/commit/6475f2b0ec1ad69b4412540a3385d03eca5c3746))
* **deps:** realign vue override to 3.5.40 ([97a0594](https://github.com/authup/authup/commit/97a059455f55dc840851e24331b158d07c364282))
* ensure consistent version for release ([5dd90cd](https://github.com/authup/authup/commit/5dd90cdadacc0c1068ad46fb2dc3df4eb897e356))

## [1.0.0-beta.55](https://github.com/authup/authup/compare/v1.0.0-beta.54...v1.0.0-beta.55) (2026-07-24)


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 24 updates ([#3317](https://github.com/authup/authup/issues/3317)) ([e7a2b6b](https://github.com/authup/authup/commit/e7a2b6be6d1be3043a8e5b8578e80b1cef08d52e))
* ensure consistent version for release ([a6670d2](https://github.com/authup/authup/commit/a6670d29697ae12dc697dd99112609cb40881927))
* repair build pipeline and bump rapiq to 2.0.0-beta.8 ([7a8f8f7](https://github.com/authup/authup/commit/7a8f8f7d4a3e84a9782823622e010242c34c0982))
* **server-core:** add fields projection to permissionSchema so include=permission hydrates ([#3314](https://github.com/authup/authup/issues/3314)) ([df791b2](https://github.com/authup/authup/commit/df791b24dfc37a42e70621d5989a0557d08d34de)), closes [#3313](https://github.com/authup/authup/issues/3313)
* **server-core:** add fields projection to permissionSchema so include=permission hydrates ([#3316](https://github.com/authup/authup/issues/3316)) ([7b5309a](https://github.com/authup/authup/commit/7b5309a60ba95694f51b0ecef100d6c5f7db399c)), closes [#3313](https://github.com/authup/authup/issues/3313)

## [1.0.0-beta.54](https://github.com/authup/authup/compare/v1.0.0-beta.53...v1.0.0-beta.54) (2026-07-22)


### ⚠ BREAKING CHANGES

* move the rapiq schema registry out of the database module ([#3283](https://github.com/authup/authup/issues/3283))
* **client-web-kit:** compose queries in the rapiq IR instead of forwarding build input ([#3280](https://github.com/authup/authup/issues/3280))
* consumers now build queries with rapiq v2 canonical parameter keys (filters/relations) and typed operator objects.
* robot accounts and the robot_credentials grant are removed; recreate machine identities as OAuth2 clients (client_credentials grant). Existing robot rows and their role/permission bindings are dropped without data migration.
* camelCase entity properties, domain types & management API ([#3273](https://github.com/authup/authup/issues/3273))

### Features

* **access:** derive preEvaluate from data availability (tri-state policy engine) ([#3290](https://github.com/authup/authup/issues/3290)) ([fe9dd53](https://github.com/authup/authup/commit/fe9dd538ffe9d4fffe7e584f7ed00d9d0bef64af))
* **access:** lower pending policies to rapiq conditions (toCondition / WHERE pushdown) ([#3291](https://github.com/authup/authup/issues/3291)) ([92b0827](https://github.com/authup/authup/commit/92b08270208fbb18a2b84f1ae86e808314330abf))
* compile permissions to row conditions for getMany authorization ([#3292](https://github.com/authup/authup/issues/3292)) ([dfcf6b8](https://github.com/authup/authup/commit/dfcf6b81bcf1f157ee9278fc5b663b7f562a8f94))
* **server-core:** compile ownership-composed getMany gates to row conditions ([#3293](https://github.com/authup/authup/issues/3293)) ([ae72a4e](https://github.com/authup/authup/commit/ae72a4e386f8d2144290c10069b040e3f784227b))
* **server-core:** compile self-short-circuit getMany gates to row conditions ([#3296](https://github.com/authup/authup/issues/3296)) ([da0b3d7](https://github.com/authup/authup/commit/da0b3d7c7fe4195a777381d4088ca636559de1a7))
* **server-core:** validate entity schemas against typeorm metadata at boot ([#3285](https://github.com/authup/authup/issues/3285)) ([25577f9](https://github.com/authup/authup/commit/25577f95a6dfe0818ed2b6cb735adb1b12e43830))


### Bug Fixes

* **access:** fail-closed data-availability gate + pre-camelCase policy upgrade note ([#3299](https://github.com/authup/authup/issues/3299)) ([7d7b326](https://github.com/authup/authup/commit/7d7b326ff20d9adca871bc555af2777b3a7add06))
* **client-web-kit:** build ASearch name filter via contains() helper ([#3300](https://github.com/authup/authup/issues/3300)) ([cff8af0](https://github.com/authup/authup/commit/cff8af08ce6cac1992fa2bd584eb8aff6e48292c))
* **deps:** bump [@rapiq](https://github.com/rapiq) packages to v2.0.0-beta.2 ([#3281](https://github.com/authup/authup/issues/3281)) ([cc48cbb](https://github.com/authup/authup/commit/cc48cbb162b74fb36bb3265bea6b7a985f9d6918))
* **deps:** bump locter to v4, typeorm-extension, confinity and @trapi/cli ([a85926f](https://github.com/authup/authup/commit/a85926f3c1dbb5314361521d7a28241ad382ba49))
* **deps:** bump the majorprod group across 1 directory with 4 updates ([c694679](https://github.com/authup/authup/commit/c694679a0fe8901a5fc7c22595a780d57adc2f1d))
* ensure consistent version for release ([d0f3dd2](https://github.com/authup/authup/commit/d0f3dd2ef93054ac7b677cf0fb26bbe8e64771bd))
* preserve API sub-path when building authorize & OAuth2 URLs ([#3301](https://github.com/authup/authup/issues/3301)) ([71d9c88](https://github.com/authup/authup/commit/71d9c881bcb43f34ddb33b575a22ff296af493c3))
* reject childless composite policy instead of a silent un-satisfiable deny ([#3305](https://github.com/authup/authup/issues/3305)) ([be701f7](https://github.com/authup/authup/commit/be701f7a49480a1e3685b869df484a7b24478e95)), closes [#3304](https://github.com/authup/authup/issues/3304)
* **server-core:** allow realmId filter on the permission collection ([b62569e](https://github.com/authup/authup/commit/b62569ed38ac577a6199f70a51da4c63621b6999))
* **server-core:** authorize relation paths reached via filter/sort/field keys ([#3310](https://github.com/authup/authup/issues/3310)) ([b98e6c1](https://github.com/authup/authup/commit/b98e6c1ca8542b6961cb89e65873ccb9abd92e5f))
* **server-core:** deep-merge colliding provisioning entities across sources ([#3284](https://github.com/authup/authup/issues/3284)) ([52278a5](https://github.com/authup/authup/commit/52278a5f2a8b6e4f56b5cf034840f9e9032f14c3))
* **server-core:** fail loud when admin role is unresolved on permission create ([#3306](https://github.com/authup/authup/issues/3306)) ([46f1bc2](https://github.com/authup/authup/commit/46f1bc2b2d8acbd6827e66cdbe88baa86591d315)), closes [#3302](https://github.com/authup/authup/issues/3302)
* **server-core:** load reflect-metadata before @peculiar/x509 in bundle ([0f644b6](https://github.com/authup/authup/commit/0f644b6060d6dcd310031d9a0f34116afadf2a4f))
* **server-core:** roll back permission create when post-save wiring fails ([#3307](https://github.com/authup/authup/issues/3307)) ([561c17a](https://github.com/authup/authup/commit/561c17a48893c8b42708d96ab86abc726ac4cf70)), closes [#3303](https://github.com/authup/authup/issues/3303)


### Code Refactoring

* camelCase entity properties, domain types & management API ([#3273](https://github.com/authup/authup/issues/3273)) ([c31b20e](https://github.com/authup/authup/commit/c31b20ee9fd037e96bbcaee2eae1d6386174f52b))
* **client-web-kit:** compose queries in the rapiq IR instead of forwarding build input ([#3280](https://github.com/authup/authup/issues/3280)) ([3b83e60](https://github.com/authup/authup/commit/3b83e608d1e4a6f3a9dcce034beb161884b4aa31)), closes [#3278](https://github.com/authup/authup/issues/3278)
* migrate to rapiq v2, typeorm 1.1.0 and typeorm-extension v4 ([#3276](https://github.com/authup/authup/issues/3276)) ([ee8c9f7](https://github.com/authup/authup/commit/ee8c9f708a195cc5dd385965d16189b6640e38dc))
* move the rapiq schema registry out of the database module ([#3283](https://github.com/authup/authup/issues/3283)) ([135d7e1](https://github.com/authup/authup/commit/135d7e14d477212d0d719bb12074c3653cd09ad4))
* remove robot entity in favor of clients ([#3275](https://github.com/authup/authup/issues/3275)) ([800684d](https://github.com/authup/authup/commit/800684dc9a620652b210baf16c50fb34e54bb224))

## [1.0.0-beta.53](https://github.com/authup/authup/compare/v1.0.0-beta.52...v1.0.0-beta.53) (2026-07-17)


### ⚠ BREAKING CHANGES

* **server-core:** wrap authenticator enroll response in data/meta envelope ([#3272](https://github.com/authup/authup/issues/3272))
* **server-core:** newly written security events expire after 90 days instead of 365 unless EVENT_LOG_RETENTION_DAYS is set explicitly. Existing rows keep the expires_at stamped at write time.
* **server-adapter:** TokenVerifier.verify(token) without a thumbprint now fails closed (JWTError) on a certificate-bound token instead of returning it. Direct callers must pass the presented certificate's SHA-256 DER thumbprint via verify(token, { certificateThumbprint }).
* replace Client.is_confidential with auth_method and token_binding_method.

### Features

* add OAuth mutual TLS authentication ([#3261](https://github.com/authup/authup/issues/3261)) ([d3d88c6](https://github.com/authup/authup/commit/d3d88c6942059bf1a460d41f0a19c31932893b1c))
* add realm trust anchor management ([#3260](https://github.com/authup/authup/issues/3260)) ([3a822d8](https://github.com/authup/authup/commit/3a822d836a852dc8af3547ea288f10a45c2a583d))
* authorize access policy + persisted per-scope consent ([#3246](https://github.com/authup/authup/issues/3246)) ([b4b96c7](https://github.com/authup/authup/commit/b4b96c74e0bec4d332c39f5477744aa8cca1d44f))
* **client-web-kit:** mfa challenge step, enrollment ui, settings + admin tabs ([#3234](https://github.com/authup/authup/issues/3234)) ([aca3fd7](https://github.com/authup/authup/commit/aca3fd7d307b67bdb9bf996a8fb3022c37aa5cad))
* **client-web-kit:** mfa enrollment picker tiles + modal add flow, split settings security tab ([66eb500](https://github.com/authup/authup/commit/66eb5006d153bdf64be253355d61f23e177dc297))
* email otp as a second-factor kind ([#3235](https://github.com/authup/authup/issues/3235)) ([23fe82f](https://github.com/authup/authup/commit/23fe82f1b579d2722e092f94a309603f46a8bfda))
* key management api + lifecycle states ([#3256](https://github.com/authup/authup/issues/3256)) ([c69e9a2](https://github.com/authup/authup/commit/c69e9a2fc070a2c6bea71ec9e89bee2341e0cd88))
* mfa authenticator devices - totp + recovery codes ([#3232](https://github.com/authup/authup/issues/3232)) ([6d0422a](https://github.com/authup/authup/commit/6d0422a44a1205267dfb7fdb7e395147277c58dd))
* nudge recovery-code enrollment after email/webauthn factors ([#3247](https://github.com/authup/authup/issues/3247)) ([1642ca0](https://github.com/authup/authup/commit/1642ca076e202cc50953e3b90b12285f041de088))
* publish imported key certificates in JWKS ([#3257](https://github.com/authup/authup/issues/3257)) ([e59a075](https://github.com/authup/authup/commit/e59a0753bc2d7264ed4ad9dfa2a797d787d5a359))
* realm key store - zero-config mfa seed encryption + optional secrets kek ([#3255](https://github.com/authup/authup/issues/3255)) ([090998f](https://github.com/authup/authup/commit/090998fa08256a981a0dde50e5eb5eb85e75b6ce))
* security event log with entity tracking, login throttle, metrics & admin ui ([#3229](https://github.com/authup/authup/issues/3229)) ([5a30950](https://github.com/authup/authup/commit/5a30950a4c819206a1cbafd221a0c3be692f53e6))
* **server-core:** emit audit events for key & trust-anchor lifecycle operations ([#3271](https://github.com/authup/authup/issues/3271)) ([5676e1e](https://github.com/authup/authup/commit/5676e1e36ee8e8ee6d18d8954c58f39ee5f68e92))
* **server-core:** lower default security event retention to 90 days ([85bf630](https://github.com/authup/authup/commit/85bf63019640a27541624def6986caba49e40ca6))
* session auth-method recording with amr/acr claims + step-up ([#3233](https://github.com/authup/authup/issues/3233)) ([fc561a9](https://github.com/authup/authup/commit/fc561a92d7516d571d44198eb2a989a945abed57))
* webauthn / passkeys as a second factor ([#3236](https://github.com/authup/authup/issues/3236)) ([0e30e59](https://github.com/authup/authup/commit/0e30e59739fdad2b2f70c4d302c50e841741dabb))


### Bug Fixes

* **client-web-kit:** render client secret and certificate fields per auth method ([0186dba](https://github.com/authup/authup/commit/0186dbad4a0038d27a4f07b21641c3bab0441263))
* complete fresh email/webauthn-only mfa logins via a pending ticket ([#3244](https://github.com/authup/authup/issues/3244)) ([fe28588](https://github.com/authup/authup/commit/fe2858810e47af248b677db47816daa7a50294ff))
* dedupe realm-scope gate selects - postgres list queries with include failed ([#3243](https://github.com/authup/authup/issues/3243)) ([0f9fd5d](https://github.com/authup/authup/commit/0f9fd5d982d4ef333bb104e61de99f44f31a649b))
* **deps:** bump @vuecs/forms to v5.3.3 and @vuecs/theme-tailwind to v6.3.1 ([d3bb7fd](https://github.com/authup/authup/commit/d3bb7fdf565c16999c017c6fda75a58ef0d74538))
* ensure consistent version for release ([280b376](https://github.com/authup/authup/commit/280b3761e423c554193401499e2ee155f18c55bc))
* harden mfa verify path - atomic attempt counter + stamp-first unit of work ([#3239](https://github.com/authup/authup/issues/3239)) ([358a121](https://github.com/authup/authup/commit/358a121f05b9d28af2a27f0acff1149e4f1b241a)), closes [#3237](https://github.com/authup/authup/issues/3237)
* make MFA login work + stop admins planting a user's second factor ([#3241](https://github.com/authup/authup/issues/3241)) ([3756869](https://github.com/authup/authup/commit/3756869289f2bb2e32bfd5d28a1abb00e83c8a0b))
* **server-adapter:** enforce certificate binding inside TokenVerifier.verify() ([#3270](https://github.com/authup/authup/issues/3270)) ([0741dbc](https://github.com/authup/authup/commit/0741dbc0cd84fd0ee077d4ad5428556fde40efa7))
* **server-core:** bound prometheus path-label cardinality via route templates ([#3266](https://github.com/authup/authup/issues/3266)) ([0746e27](https://github.com/authup/authup/commit/0746e277971b68d8bfb58a0f444dc3454f8a179d)), closes [#3253](https://github.com/authup/authup/issues/3253)
* **server-core:** give the consent findMany a fields.default (mysql duplicate column) ([#3254](https://github.com/authup/authup/issues/3254)) ([c83bdd3](https://github.com/authup/authup/commit/c83bdd3434600b9f7d0c5a21dc59781d8f0c1989))
* **server-core:** harden mfa verification locking ([#3264](https://github.com/authup/authup/issues/3264)) ([f39cbd1](https://github.com/authup/authup/commit/f39cbd14ba7c7a5d86226443af339f9e8699a553))
* **server-core:** harden mTLS/key-store/oauth2 review findings + core error taxonomy ([#3267](https://github.com/authup/authup/issues/3267)) ([350fb78](https://github.com/authup/authup/commit/350fb78fa46392ea270d369cc2c27a5c30405401))
* **server-core:** load yaml/json provisioning files ([#3263](https://github.com/authup/authup/issues/3263)) ([0c5547c](https://github.com/authup/authup/commit/0c5547cfea57366e87b26ca1bd6ad77256d953d8))
* **server-core:** policy-check denial + typed descendant-tree loading ([#3245](https://github.com/authup/authup/issues/3245)) ([e4c944a](https://github.com/authup/authup/commit/e4c944adc2bdad1d36ef3c413ad9e5eb615e001d))
* **server-core:** prevent cross-realm audit event disclosure ([#3262](https://github.com/authup/authup/issues/3262)) ([18cd4d2](https://github.com/authup/authup/commit/18cd4d244818486f8bb0adff6a092e19e932a7f8))
* **server-core:** revoke expired/inactive tokens per RFC 7009 ([a85cfb6](https://github.com/authup/authup/commit/a85cfb6346bf2f61d9904cd84f851245355ddbfd))


### Code Refactoring

* **server-core:** wrap authenticator enroll response in data/meta envelope ([#3272](https://github.com/authup/authup/issues/3272)) ([85b855c](https://github.com/authup/authup/commit/85b855ceaccd39ef132c3033c4484ce15bc4a68b))

## [1.0.0-beta.52](https://github.com/authup/authup/compare/v1.0.0-beta.51...v1.0.0-beta.52) (2026-07-11)


### ⚠ BREAKING CHANGES

* master-realm admins can no longer authorize into another realm's app via the built-in web client (login_required at /authorize, invalid_grant at /token). Previously-issued cross-realm artifacts were malformed, so intentional reliance is implausible; use realm-local accounts.
* all in-flight refresh tokens are invalidated on upgrade (the new table is empty), so active users sign in again once. The default access-token lifetime drops from 3600s to 900s.
* all in-flight refresh tokens are invalidated on upgrade (the new table is empty), so active users sign in again once. The default access-token lifetime drops from 3600s to 900s.
* all in-flight refresh tokens are invalidated on upgrade (the new table is empty), so active users sign in again once. The default access-token lifetime drops from 3600s to 900s.
* a name-identified client on the authorization_code or refresh_token grant without a realm hint now always resolves in the master realm; pass realm_id/realm_name or the client UUID for clients in other realms.

### Features

* accept oidc prompt params and add auth_time/sid id_token claims ([#3195](https://github.com/authup/authup/issues/3195)) ([10da494](https://github.com/authup/authup/commit/10da494077471ee5b0e54aab24f3ab03610159ae))
* add "log out other devices" action and gate admin sessions tab on session_read ([#3192](https://github.com/authup/authup/issues/3192)) ([f8ac851](https://github.com/authup/authup/commit/f8ac851f1d1fbc6e3234a45d7e49d006dcba8603))
* add rp-initiated logout (end_session_endpoint) ([#3196](https://github.com/authup/authup/issues/3196)) ([865520c](https://github.com/authup/authup/commit/865520c245504d731b4f65e5d5688d6a447c72ad))
* admin bulk session revocation and current-session marking ([#3193](https://github.com/authup/authup/issues/3193)) ([2fb862b](https://github.com/authup/authup/commit/2fb862bd00b63ce4f6785100900c3f7d0729f7f4))
* **client-web-kit:** add store auth status and lastAuthOrigin state ([#3215](https://github.com/authup/authup/issues/3215)) ([049d865](https://github.com/authup/authup/commit/049d865cf9ea364c9da48038af9f0cba0ab02fc7))
* **client-web-kit:** commit store sessions atomically ([#3218](https://github.com/authup/authup/issues/3218)) ([0b7f4f9](https://github.com/authup/authup/commit/0b7f4f9492496d27d78755e2e7fa3d8402c6fa7e))
* **client-web-kit:** make entity form re-hydration reactive and edit-preserving ([#3223](https://github.com/authup/authup/issues/3223)) ([9c534a8](https://github.com/authup/authup/commit/9c534a86a5185e8ea79073cc2653d5ff67cc1a84))
* configurable scope for oauth2/oidc identity providers ([#3226](https://github.com/authup/authup/issues/3226)) ([9449339](https://github.com/authup/authup/commit/94493396bc95070c300fe5da4e09bdd27073c31f))
* dedicated post_logout_redirect_uri client column ([#3202](https://github.com/authup/authup/issues/3202)) ([70875f3](https://github.com/authup/authup/commit/70875f3d98cc5311f1238a381e541446df77d20c))
* drop implicit & hybrid oauth2 response types ([#3199](https://github.com/authup/authup/issues/3199)) ([0c3108a](https://github.com/authup/authup/commit/0c3108a638f1e3ae86b9f00f21a346a6b063fb04))
* mint the id_token at the token exchange for an authoritative sid ([#3200](https://github.com/authup/authup/issues/3200)) ([cea6c40](https://github.com/authup/authup/commit/cea6c4054a0aaca1fb5bc053fa9eeb4210b261a5))
* realm-bind the authorize and token flow ([#3194](https://github.com/authup/authup/issues/3194)) ([b7fc25c](https://github.com/authup/authup/commit/b7fc25c162f20db2b7d28448719c08b5a5e27211))
* retain the id_token in the kit store & round-trip client-web logout ([#3201](https://github.com/authup/authup/issues/3201)) ([500d4df](https://github.com/authup/authup/commit/500d4df6ab52907ad80f69f1ea3e74b62d6d2120))
* rotate refresh tokens with replay detection and family revocation ([#3186](https://github.com/authup/authup/issues/3186)) ([8595c35](https://github.com/authup/authup/commit/8595c355a48da1ab9d80fdc94be7f4ecf48c307c))
* security hardening quick wins ([#3227](https://github.com/authup/authup/issues/3227)) ([fce2e60](https://github.com/authup/authup/commit/fce2e600fc0bc0cafe4a5f1602dc887167bca630))
* session-management API (list + revoke sessions) ([#3187](https://github.com/authup/authup/issues/3187)) ([58fcf93](https://github.com/authup/authup/commit/58fcf93e0edbfc4e578a82fefb4e2a1eb7489f45))
* session-management UI ([#3189](https://github.com/authup/authup/issues/3189)) ([7b617c8](https://github.com/authup/authup/commit/7b617c84213990d13fcf3d7961353274bfed02ff))
* silent prompt=none and prompt=login re-auth in the hosted authorize UI ([#3203](https://github.com/authup/authup/issues/3203)) ([e757c7c](https://github.com/authup/authup/commit/e757c7cbd078500f2bbe104ce7085db759f8669b))
* validate & harden the rp-initiated logout endpoint (plan 042) ([#3198](https://github.com/authup/authup/issues/3198)) ([54bdaf8](https://github.com/authup/authup/commit/54bdaf8cea57ee110f034d8a5b102a364f793a85))


### Bug Fixes

* add accessible names to icon-only action buttons on entity index pages ([#3182](https://github.com/authup/authup/issues/3182)) ([86e7eba](https://github.com/authup/authup/commit/86e7eba1ef9141d5b9160f8e14498687adafd520)), closes [#3153](https://github.com/authup/authup/issues/3153)
* **client-web-kit:** observe the promise-share wrapper's derived promise ([#3214](https://github.com/authup/authup/issues/3214)) ([4b6d65d](https://github.com/authup/authup/commit/4b6d65dc687dd4ba591f5cf7fb6a048c26d91280))
* **client-web-kit:** restrict assignFormProperties to declared form keys ([#3222](https://github.com/authup/authup/issues/3222)) ([df3bbf6](https://github.com/authup/authup/commit/df3bbf6abfaa4720225accb2770843c1baca6ce8))
* **client-web-kit:** treat a surviving refresh token as session presence ([#3221](https://github.com/authup/authup/issues/3221)) ([09805c2](https://github.com/authup/authup/commit/09805c23fd0e58b8fedd48df7cba9f600a1ca66a))
* **client-web-kit:** unwrap realmIsRoot ref guards and keep permission-check realm id ([#3217](https://github.com/authup/authup/issues/3217)) ([d43fea8](https://github.com/authup/authup/commit/d43fea82605b3b3356dc3647bc46eb1b0483684f))
* **deps:** bump the minorandpatch group across 1 directory with 7 updates ([#3190](https://github.com/authup/authup/issues/3190)) ([03ceff0](https://github.com/authup/authup/commit/03ceff02b1526268a0fc0b36f64a932da03f06eb))
* dispatch SSR self-calls against the listen address ([#3188](https://github.com/authup/authup/issues/3188)) ([e57ebc5](https://github.com/authup/authup/commit/e57ebc5e42896dc590e30b9d6ca1d6a49a3379cc))
* do not attach undefined identity policy data for global-scoped requests ([#3185](https://github.com/authup/authup/issues/3185)) ([b26a429](https://github.com/authup/authup/commit/b26a429be06ef09fb8f899cc20ab57535cde5290)), closes [#3184](https://github.com/authup/authup/issues/3184)
* ensure consistent version for release ([130cc2e](https://github.com/authup/authup/commit/130cc2ec394ac940dcba771d25ef41b7dbc85964))
* fall back to re-auth on a dead bearer in the authorize consent POST ([#3204](https://github.com/authup/authup/issues/3204)) ([70907d2](https://github.com/authup/authup/commit/70907d2ef00cdefead0b0657a655481faf3beec6))
* gracefully reject invalid identity-provider authorize url ([1ab54ca](https://github.com/authup/authup/commit/1ab54ca23e15dc915febaf2202b005084894c5f3))
* harden DataSource cleanup on setup and migration error paths ([#3181](https://github.com/authup/authup/issues/3181)) ([7e43cab](https://github.com/authup/authup/commit/7e43cabf3a3455f105073389749429f3919e4579))
* post-review hardening for OAuth2 authorize + RP-initiated logout ([#3216](https://github.com/authup/authup/issues/3216)) ([423849d](https://github.com/authup/authup/commit/423849d186bb5577b129c3138fb3ef72365a3578))
* post-review hardening for the store stack ([#3225](https://github.com/authup/authup/issues/3225)) ([6a0c5d1](https://github.com/authup/authup/commit/6a0c5d1135b2b30d061b5a006bfd2847d354fc1b))
* realm_id property comparision in authorization module ([f34c4f7](https://github.com/authup/authup/commit/f34c4f73956e83cd7bfd1616c62a78cc2753d706))
* realm-scoping and provisioning-validation follow-ups ([#3177](https://github.com/authup/authup/issues/3177)) ([643f847](https://github.com/authup/authup/commit/643f8472c830d5597e2a24e673937d7cd6a15ced))
* refresh public-client-bound tokens without client auth ([#3212](https://github.com/authup/authup/issues/3212)) ([1d821fa](https://github.com/authup/authup/commit/1d821fab624ad00381c8602fdd3e0bcee255b82d))
* remove non-functional session search field ([be557fd](https://github.com/authup/authup/commit/be557fdfd89d15a1422c2dbe72b92716edab18d4))
* reuse bearer session on interactive authorization_code login ([#3191](https://github.com/authup/authup/issues/3191)) ([b14caf1](https://github.com/authup/authup/commit/b14caf1a3ebbc8d12894474bed922ca169f1c60c))
* rp-initiated logout & authorize hardening (plan 041 audit follow-ups) ([#3197](https://github.com/authup/authup/issues/3197)) ([781c097](https://github.com/authup/authup/commit/781c097ef3a6fb911bc666eb76b580552afafa5e))
* scope the id_token_hint exp-bypass so an expired token cannot poison the claims cache ([#3210](https://github.com/authup/authup/issues/3210)) ([a5b9bc9](https://github.com/authup/authup/commit/a5b9bc922d7a260e55151e5ff873f9058a029dab))

## [1.0.0-beta.51](https://github.com/authup/authup/compare/v1.0.0-beta.50...v1.0.0-beta.51) (2026-07-02)


### ⚠ BREAKING CHANGES

* **server-core:** select junction grant relative to requested reach ([#3160](https://github.com/authup/authup/issues/3160)) (#3164)
* **access,server-core:** compare policy content in isSuperset/grantDominates ([#3159](https://github.com/authup/authup/issues/3159)) (#3162)
* **access,server-core:** per-grant realm-reach disjunction via aggregatePermissionPolicyBindings ([#3158](https://github.com/authup/authup/issues/3158))
* **access,server-core:** PermissionEvaluationContext.input is renamed to data. Callers of permissionEvaluator.evaluate/preEvaluate/*OneOf must pass { data } instead of { input }.
* **access,server-core:** actor-relative realm_scope with uniform entity + junction gating ([#3151](https://github.com/authup/authup/issues/3151))

### Features

* **client-web-kit:** confirm entity deletion via AlertDialog + upgrade @vuecs/* to latest ([#3173](https://github.com/authup/authup/issues/3173)) ([f48cdbf](https://github.com/authup/authup/commit/f48cdbf26ba34c4615d973c059a8a739f81cc069))
* **client-web-kit:** realm_scope UI follow-up — labels + assignment-time scope (plan 034) ([#3168](https://github.com/authup/authup/issues/3168)) ([aab1fb0](https://github.com/authup/authup/commit/aab1fb0a3e7e88f2edb9dc0ce23748b0cf8aae7a))


### Bug Fixes

* **access,server-core:** actor-relative realm_scope with uniform entity + junction gating ([#3151](https://github.com/authup/authup/issues/3151)) ([0617e44](https://github.com/authup/authup/commit/0617e4430585bb33ab1937b917d7b630f43c8b70))
* **access,server-core:** compare policy content in isSuperset/grantDominates ([#3159](https://github.com/authup/authup/issues/3159)) ([#3162](https://github.com/authup/authup/issues/3162)) ([f3d11f2](https://github.com/authup/authup/commit/f3d11f28931a0d862c79e0a70ffb87549aae525f))
* **access,server-core:** per-grant realm-reach disjunction via aggregatePermissionPolicyBindings ([#3158](https://github.com/authup/authup/issues/3158)) ([1a1b1ce](https://github.com/authup/authup/commit/1a1b1ceef91042af3d8301f8cf445842788eccfa))
* **deps:** normalize peer/dependency/dev classification across packages ([#3172](https://github.com/authup/authup/issues/3172)) ([c09f383](https://github.com/authup/authup/commit/c09f38315e5c569990b6540baf87cef0f3d8b663))
* ensure consistent version for release ([840a54b](https://github.com/authup/authup/commit/840a54bb5f7a45d6eb9dfe287a09d8bae768e3be))
* repair identity provider creation flow ([#3176](https://github.com/authup/authup/issues/3176)) ([877b81f](https://github.com/authup/authup/commit/877b81fc3df6050f740dbcb30e855a81c8e1a58c))
* scope OAuth2 password grant user resolution to a realm (default master) ([#3175](https://github.com/authup/authup/issues/3175)) ([23d1362](https://github.com/authup/authup/commit/23d136221d18d1b8b2605092bb57bc0078c5f271))
* **server-core:** re-check role ownership on identity-provider-role-mapping update ([#3166](https://github.com/authup/authup/issues/3166)) ([#3167](https://github.com/authup/authup/issues/3167)) ([66b56e9](https://github.com/authup/authup/commit/66b56e9467502100cde132091b1902ff1750c6d0))
* **server-core:** select junction grant relative to requested reach ([#3160](https://github.com/authup/authup/issues/3160)) ([#3164](https://github.com/authup/authup/issues/3164)) ([548ee85](https://github.com/authup/authup/commit/548ee856b90f516fbe4e3c468b780ea64bedabf9))


### Code Refactoring

* **access,server-core:** resource realm via the realmMatch policy key + typed PolicyData construction ([#3157](https://github.com/authup/authup/issues/3157)) ([07a0c92](https://github.com/authup/authup/commit/07a0c923cd8c9c07a6342b311bbd995d5fc6bbeb))

## [1.0.0-beta.50](https://github.com/authup/authup/compare/v1.0.0-beta.49...v1.0.0-beta.50) (2026-06-24)


### ⚠ BREAKING CHANGES

* **deps:** node >= 22.13 is now required; node 20 is no longer supported.

### Features

* localized error toasts, conformant OpenID discovery, UI cleanups ([#3137](https://github.com/authup/authup/issues/3137)) ([77bc9e5](https://github.com/authup/authup/commit/77bc9e580d961e6af63f79f8bcbad5b09155d23a))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 22 updates ([#3136](https://github.com/authup/authup/issues/3136)) ([491ee21](https://github.com/authup/authup/commit/491ee210aa793d6c6b143d6b8376e41c9e9785ea))
* **deps:** bump the minorandpatch group across 1 directory with 4 updates ([#3146](https://github.com/authup/authup/issues/3146)) ([f344b3e](https://github.com/authup/authup/commit/f344b3e2f69b5eb2056cfe32c188b43e16c1a855))
* ensure consistent version for release ([5554980](https://github.com/authup/authup/commit/55549808f266eaab8599018107c0fc1afb9f8e48))


### Miscellaneous Chores

* **deps:** upgrade hapic to v3, @hapic/oauth2 to v4, require node &gt;= 22 ([#3134](https://github.com/authup/authup/issues/3134)) ([07503bc](https://github.com/authup/authup/commit/07503bc87b43227cf1b5e03573242d22722a0b08))

## [1.0.0-beta.49](https://github.com/authup/authup/compare/v1.0.0-beta.48...v1.0.0-beta.49) (2026-06-13)


### ⚠ BREAKING CHANGES

* **server-core:** the config key additionalDomains and the environment variable ADDITIONAL_DOMAINS were renamed to additionalOrigins / ADDITIONAL_ORIGINS.

### Features

* complete i18n UI coverage sweep (plan 021) ([#3121](https://github.com/authup/authup/issues/3121)) ([2a50bbe](https://github.com/authup/authup/commit/2a50bbe15feaa03320bb986b555f65036682dc05))
* **server-core:** rename additionalDomains to trustedOrigins & accept scheme-less hosts ([#3120](https://github.com/authup/authup/issues/3120)) ([3123430](https://github.com/authup/authup/commit/31234305d28fcd767abe69829d2dc8819f62c06d))


### Bug Fixes

* ensure consistent version for release ([eb1cfcf](https://github.com/authup/authup/commit/eb1cfcfd676322fd6abb48f0a2f5ebfca5e146ad))
* show toast on authorize login failure ([754811e](https://github.com/authup/authup/commit/754811efa3afc300cb4a2a804d68e2b145e1b156))

## [1.0.0-beta.48](https://github.com/authup/authup/compare/v1.0.0-beta.47...v1.0.0-beta.48) (2026-06-12)


### Bug Fixes

* ensure consistent version for release ([fc8dae6](https://github.com/authup/authup/commit/fc8dae6050e84e190f977999abdc5d54070daa3c))
* ensure consistent version for release ([4f983df](https://github.com/authup/authup/commit/4f983dff265156d412fad8b1f3e88d2f632c3e6d))
* **server-core:** decouple CORS from app-origin allowlist ([#3117](https://github.com/authup/authup/issues/3117)) ([66ba0e4](https://github.com/authup/authup/commit/66ba0e43e153c7528a0ee3108be6cc590cf8b6e2))

## [1.0.0-beta.47](https://github.com/authup/authup/compare/v1.0.0-beta.46...v1.0.0-beta.47) (2026-06-12)


### ⚠ BREAKING CHANGES

* apps/server-core, apps/client-web and apps/authup are now licensed under AGPL-3.0-only (previously Apache-2.0). Releases up to and including v1.0.0-beta.46 remain Apache-2.0.
* @authup/core-http-kit no longer re-exports @hapic/oauth2 types; EntityAPI/EntityAPISlim are renamed to IEntityAPI/IEntityAPISlim; BaseAPI.setClient removed; OAuth2 parameter types are now authup-owned (OAuth2Token*GrantParameters, OAuth2TokenRequestOptions, OAuth2AuthorizeParameters).
* **server-kit:** @authup/server-kit no longer exports VaultClient / createVaultClient.
* @authup/server-kit no longer exports useLogger / setLogger / setLoggerFactory / isLoggerUsable / vault singleton accessors; DomainEventRedisPublisher/DomainEventSocketPublisher are renamed to DomainEventRedisHandler/DomainEventSocketHandler (mount -> register); Logger is a structural type instead of winston's Logger.
* @authup/client-web-kit no longer exports ./dist/style.css. Its component styles are now delivered through @authup/client-web-kit-theme (via the @authup/client-web-theme @import chain). Consumers importing '@authup/client-web-kit/dist/style.css' must remove that import.

### Features

* **client-web-theme:** mode-aware chrome for header, sidebar & footer ([#3108](https://github.com/authup/authup/issues/3108)) ([a34530a](https://github.com/authup/authup/commit/a34530ade29d796a0240657d79192c084b7bb8ad))
* injectable HTTP client, contract-first IClient & authup-owned oauth2 layer ([#3114](https://github.com/authup/authup/issues/3114)) ([ab06f38](https://github.com/authup/authup/commit/ab06f389e69c2d2938cfc12ae961136e731d046d))
* localized block-based mail templating via ilingo & @authup/i18n ([#3109](https://github.com/authup/authup/issues/3109)) ([69c776e](https://github.com/authup/authup/commit/69c776ef12b6a9746af1492f031392a4ba4644ed))
* per-realm web client login, realm chooser & backend-served auth workflow UI ([#3104](https://github.com/authup/authup/issues/3104)) ([80a1cce](https://github.com/authup/authup/commit/80a1cce4f137c4e94e70fd0c27404e6b5637a200))
* sub-path deployment support for backend-served auth workflow UI ([#3111](https://github.com/authup/authup/issues/3111)) ([7fa7a68](https://github.com/authup/authup/commit/7fa7a6846600fe9cddae2c404b0dde11245c7aa3))


### Bug Fixes

* ensure consistent version for release ([15b08e3](https://github.com/authup/authup/commit/15b08e33c6475c68f3c950da537b14eab7ddaae4))


### Miscellaneous Chores

* dual-license server, web client & CLI under AGPL-3.0 ([885742f](https://github.com/authup/authup/commit/885742f3a181b1aef6d985a7128aadf1e2b36da5))


### Code Refactoring

* move client-web-kit component styles into client-web-kit-theme ([#3103](https://github.com/authup/authup/issues/3103)) ([f186a59](https://github.com/authup/authup/commit/f186a592a88d6a9dd460109be62818095593d8eb))
* restructure server-kit hub-style & replace singletons with DI ([#3112](https://github.com/authup/authup/issues/3112)) ([2654d03](https://github.com/authup/authup/commit/2654d035ec797ecccbe571a0563e98a8c9802cc1))
* **server-kit:** drop vault re-export, add domain-event handler dispose contract ([#3113](https://github.com/authup/authup/issues/3113)) ([1773875](https://github.com/authup/authup/commit/17738754c45f63aeee4742256e454916b30baee0))

## [1.0.0-beta.46](https://github.com/authup/authup/compare/v1.0.0-beta.45...v1.0.0-beta.46) (2026-06-09)


### ⚠ BREAKING CHANGES

* `@authup/client-web-kit` no longer re-exports `@authup/i18n`, `@authup/access` no longer re-exports `DecisionStrategy`, and `@authup/client-web-theme` no longer re-exports `clientWebKitTheme` / `merge`. Import these from their source packages directly.

### Bug Fixes

* ensure consistent version for release ([99f858b](https://github.com/authup/authup/commit/99f858b94e75e3c21c8293333aba53e8adbfbcdc))
* stop re-exporting external packages through internal barrels (fixes @authup/i18n runtime crash) ([#3101](https://github.com/authup/authup/issues/3101)) ([5dd751a](https://github.com/authup/authup/commit/5dd751ad980ac730d0805f7fd7057450ea079418))

## [1.0.0-beta.45](https://github.com/authup/authup/compare/v1.0.0-beta.44...v1.0.0-beta.45) (2026-06-09)


### Features

* **client-web:** brand theme overhaul — logo, surface tokens, dark-mode fixes ([#3096](https://github.com/authup/authup/issues/3096)) ([fed755b](https://github.com/authup/authup/commit/fed755b46bc3c0dc8b6cc0e73e4ccc798b2f8ca3))
* **i18n:** apply translations across client-web & client-web-kit UI ([#3095](https://github.com/authup/authup/issues/3095)) ([33dbe72](https://github.com/authup/authup/commit/33dbe72cf71ebd674d297dc378b5509b441b7de1))
* **kit:** add generateName helper and regenerate buttons for entity name forms ([#3092](https://github.com/authup/authup/issues/3092)) ([833a4a1](https://github.com/authup/authup/commit/833a4a12f0859da9e4be51d63433d8161f65935e))


### Bug Fixes

* **client-web-kit:** prevent SSR hydration mismatch on generated name/secret defaults ([#3099](https://github.com/authup/authup/issues/3099)) ([5c0fbb3](https://github.com/authup/authup/commit/5c0fbb36f1868f34f94a5734291c1f7d1036c198))
* ensure consistent version for release ([86e35f4](https://github.com/authup/authup/commit/86e35f476e4c213b434909098399f73fd59f2b77))

## [1.0.0-beta.44](https://github.com/authup/authup/compare/v1.0.0-beta.42...v1.0.0-beta.44) (2026-06-07)


### ⚠ BREAKING CHANGES

* migrate forms to validup-vue and nav to @vuecs/navigation ([#3086](https://github.com/authup/authup/issues/3086))
* **icons:** drop @fortawesome/fontawesome-free, route all icons thr… ([#3082](https://github.com/authup/authup/issues/3082))
* migrate from Bootstrap to Tailwind v4 (+ vuecs theme-tailwind) ([#3075](https://github.com/authup/authup/issues/3075))
* consumers of `@authup/client-web-kit` must install `@vuecs/{core,button,elements,forms,icon,list,overlays,pagination, table}` 1.x as peer deps and pre-install `@vuecs/core` *before* any per-package vuecs plugin (the kit no longer installs `@vuecs/forms` / `@vuecs/pagination` to avoid freezing the theme manager).
* `User.client_id` and `User.client` are removed from `@authup/core-kit`.

### Features

* **docs:** marketing landing page with custom VitePress theme ([c0623c3](https://github.com/authup/authup/commit/c0623c34656e7067683f88ada4ed753bd6575195))
* **icons:** drop @fortawesome/fontawesome-free, route all icons thr… ([#3082](https://github.com/authup/authup/issues/3082)) ([b50c117](https://github.com/authup/authup/commit/b50c11701f6310cec310f25d14778a15a14b2e50))
* migrate forms to validup-vue and nav to @vuecs/navigation ([#3086](https://github.com/authup/authup/issues/3086)) ([ce88592](https://github.com/authup/authup/commit/ce885927b01fa0550a059b3c99f1809318671fa6))
* migrate from Bootstrap to Tailwind v4 (+ vuecs theme-tailwind) ([#3075](https://github.com/authup/authup/issues/3075)) ([a49d1da](https://github.com/authup/authup/commit/a49d1da9ed4509f9bb4d24e6578286367a635cc4))
* migrate to vuecs 1.x packages, drop bootstrap-vue-next ([#3069](https://github.com/authup/authup/issues/3069)) ([61e828c](https://github.com/authup/authup/commit/61e828cc595a316429013c3a9ecd708e2f265e22))
* **theme,app:** light/dark color-mode toggle + chrome refactor + post-Tailwind-v4 polish ([#3077](https://github.com/authup/authup/issues/3077)) ([fd4002d](https://github.com/authup/authup/commit/fd4002d6607d01064782864d99d1991c89f0d2fb))


### Bug Fixes

* ensure consistent version for release ([5159a23](https://github.com/authup/authup/commit/5159a233a5978bc910119b68f27130e0c2d570a7))
* **server-core:** provide ilingo before vuecs defaults in consent UI SSR ([c8f556d](https://github.com/authup/authup/commit/c8f556de8170c67638961cc38f0053e71b7f906c))


### Code Refactoring

* drop user.client_id, backfill canonical identifier columns ([#3066](https://github.com/authup/authup/issues/3066)) ([ba68a60](https://github.com/authup/authup/commit/ba68a60622067c9a4f3c09b1d76afa05e5219679))

## [1.0.0-beta.42](https://github.com/authup/authup/compare/v1.0.0-beta.41...v1.0.0-beta.42) (2026-05-15)


### ⚠ BREAKING CHANGES

* **oauth2:** split OAuth2Error into spec-aligned subclasses ([#3054](https://github.com/authup/authup/issues/3054))
* **server-core:** The /permissions/:id/check and /policies/:id/check endpoints no longer return 404 for unknown ids/names. They now return 202 with { status: 'error', data: { name, message, ... } } in the body. The endpoints are predicates that always answer; the unknown-entity case is just one possible reason for status: 'error'.
* **errors:** decouple AuthupError from @ebec/http, add inheritance-aware duck guards ([#3041](https://github.com/authup/authup/issues/3041))

### Features

* **server-core:** mount entity controllers under /realms/:realmId ([#3049](https://github.com/authup/authup/issues/3049)) ([8d2acaa](https://github.com/authup/authup/commit/8d2acaa85341654dbfcabd7373053060f22767a0))


### Bug Fixes

* **deps:** bump @ucast/mongo2js ([#3035](https://github.com/authup/authup/issues/3035)) ([28aefbd](https://github.com/authup/authup/commit/28aefbd2f1f9a08bf03c02816acc67d3fbdaf15e))
* **deps:** bump protobufjs from 7.5.5 to 7.5.8 ([#3052](https://github.com/authup/authup/issues/3052)) ([8d85b9a](https://github.com/authup/authup/commit/8d85b9acf9ea751e25be8d5d7c9203bbe15f8710))
* **deps:** bump the minorandpatch group across 1 directory with 21 updates ([#3053](https://github.com/authup/authup/issues/3053)) ([d0723c6](https://github.com/authup/authup/commit/d0723c6ddcff1bf8a6c197bcd2e66a00f1232cfd))
* **deps:** pin typeorm to 0.3.28 to avoid select:false strip regression ([2524876](https://github.com/authup/authup/commit/25248767d16ce32c7fdea9a1ee6c07c98c40cc18))
* ensure consistent version for release ([183b5dd](https://github.com/authup/authup/commit/183b5dd882b1ed5a27212a0051648850e7693917))


### Code Refactoring

* **errors:** decouple AuthupError from @ebec/http, add inheritance-aware duck guards ([#3041](https://github.com/authup/authup/issues/3041)) ([058c503](https://github.com/authup/authup/commit/058c503b615dc1eeb9728908ab4817b53fd24f23))
* **oauth2:** split OAuth2Error into spec-aligned subclasses ([#3054](https://github.com/authup/authup/issues/3054)) ([c40a37b](https://github.com/authup/authup/commit/c40a37bf5bbc065dfab95cba40bbff94f2b720f4))
* **server-core:** extract permission/policy checker services ([#3048](https://github.com/authup/authup/issues/3048)) ([c639a05](https://github.com/authup/authup/commit/c639a0505cbf022d813a6808ccf826e3be6f631e))

## [1.0.0-beta.41](https://github.com/authup/authup/compare/v1.0.0-beta.40...v1.0.0-beta.41) (2026-05-08)


### ⚠ BREAKING CHANGES

* **server-adapter:** rename http→node, add web with verify primitives ([#3038](https://github.com/authup/authup/issues/3038))

### Features

* **core-http-kit, server-core:** typed request/response signatures f… ([#3036](https://github.com/authup/authup/issues/3036)) ([b111d66](https://github.com/authup/authup/commit/b111d66212be41f97116b2eb83f9cbf1e3808dd3))
* **server-core:** migrate to routup v5 + swagger split ([#3030](https://github.com/authup/authup/issues/3030)) ([d14ae3a](https://github.com/authup/authup/commit/d14ae3a1b333ece7093a4275d6028a024d98307b))
* **server-core:** restore swagger security schemes via trapi config file ([5486cc5](https://github.com/authup/authup/commit/5486cc57edddb3a133094fd71dcf263152874ea1))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 15 updates ([#3028](https://github.com/authup/authup/issues/3028)) ([45a5732](https://github.com/authup/authup/commit/45a57324183ef849ab5fddea60dc11d3723b926c))
* ensure consistent version for release ([e2a078f](https://github.com/authup/authup/commit/e2a078f0573a5316c7206dda8cba58cbd59d77f9))
* ensure consistent version for release ([18bbe73](https://github.com/authup/authup/commit/18bbe73c332f19d388536b801ddfa88241df762e))
* **server-core:** expose content-disposition via cors ([44a4b2c](https://github.com/authup/authup/commit/44a4b2ca465276b9f5a9cd202546802144d081c4))
* **server-core:** expose location / content-range / accept-ranges / www-authenticate via cors ([7576120](https://github.com/authup/authup/commit/757612041a8f27fd79198d2f8df5884adfb580c4))
* **server-core:** graceful shutdown via app.teardown on SIGINT/SIGTERM ([8b629b4](https://github.com/authup/authup/commit/8b629b44600475550bea00968d7a324a69770b26))


### Code Refactoring

* **server-adapter:** rename http→node, add web with verify primitives ([#3038](https://github.com/authup/authup/issues/3038)) ([f66347a](https://github.com/authup/authup/commit/f66347a4d0d8c87f484796831b1ae02d92eecabe))

## [1.0.0-beta.40](https://github.com/authup/authup/compare/v1.0.0-beta.39...v1.0.0-beta.40) (2026-04-30)


### Bug Fixes

* align openid issuer with jwt iss claim across realms ([#3025](https://github.com/authup/authup/issues/3025)) ([5acfba3](https://github.com/authup/authup/commit/5acfba338fdf7e8a74164b510109fd0075545f08))
* ensure consistent version for release ([c8da21d](https://github.com/authup/authup/commit/c8da21d2db725ab437dc3f5a976f8ea453014cbc))

## [1.0.0-beta.39](https://github.com/authup/authup/compare/v1.0.0-beta.38...v1.0.0-beta.39) (2026-04-29)


### Features

* restrict entity names to lowercase characters ([#3024](https://github.com/authup/authup/issues/3024)) ([6b6be70](https://github.com/authup/authup/commit/6b6be70e8a499c5b6ed958d0fa432648c6afd652))


### Bug Fixes

* enforce OAuth2 client authentication and PKCE per RFC 6749/7636 ([#3020](https://github.com/authup/authup/issues/3020)) ([bac38b1](https://github.com/authup/authup/commit/bac38b1f0c9368b6190fc872f146c4c4dae1b3fe))
* enforce state for public clients in code flow at /authorize ([#3022](https://github.com/authup/authup/issues/3022)) ([5d8c0bf](https://github.com/authup/authup/commit/5d8c0bf91398d2982481a5b0063d0707c0eb2aea))
* ensure consistent version for release ([2cad5ac](https://github.com/authup/authup/commit/2cad5acd83d3c1ed9973be7c5a90dfa59a8c782a))
* restore +secret field selection on GET /clients/:id ([#3023](https://github.com/authup/authup/issues/3023)) ([cc789a9](https://github.com/authup/authup/commit/cc789a94029e37dc91ef11b80c488b43de2bac27))
* set next releae to v1.0.0-beta.39 ([f717297](https://github.com/authup/authup/commit/f71729769fdebfded7efa00eec3e37c0fd55b814))

## [1.0.0-beta.38](https://github.com/authup/authup/compare/v1.0.0-beta.37...v1.0.0-beta.38) (2026-04-28)


### Features

* declarative self-manage permissions via ATTRIBUTE_NAMES policies ([#3019](https://github.com/authup/authup/issues/3019)) ([240eb45](https://github.com/authup/authup/commit/240eb45c0be5eb02adefbfe8306e3a134e91b0d4))
* include realm_access and global_access role claims in access to… ([#3013](https://github.com/authup/authup/issues/3013)) ([5a1d322](https://github.com/authup/authup/commit/5a1d322092a6d2cbffc9091b1a06295cee0ec772))


### Bug Fixes

* set next version to v1.0.0-beta.38 ([2fab83c](https://github.com/authup/authup/commit/2fab83c61194cd1c6011e7d2d04a9e7333eb3ff0))

## [1.0.0-beta.37](https://github.com/authup/authup/compare/v1.0.0-beta.36...v1.0.0-beta.37) (2026-04-23)


### Bug Fixes

* ensure consistent version for release ([642b0e2](https://github.com/authup/authup/commit/642b0e23a21d707cc9b389cd0eb824af487bd4ce))
* **server-core:** emit database migrations in build output ([f4273e0](https://github.com/authup/authup/commit/f4273e03c227243a997372f1aca1cc5469565530))
* set next version to v1.0.0-beta.37 ([93ba232](https://github.com/authup/authup/commit/93ba2321580cf1a6c644a989ae89d49a6ffe1eff))

## [1.0.0-beta.36](https://github.com/authup/authup/compare/v1.0.0-beta.35...v1.0.0-beta.36) (2026-04-22)


### Features

* add policy detail/preview to assignment components ([#3000](https://github.com/authup/authup/issues/3000)) ([916c462](https://github.com/authup/authup/commit/916c4629d462a161cb12dda09e9776a3b39bed99))


### Bug Fixes

* add duplicate checks to junction entity services ([#3006](https://github.com/authup/authup/issues/3006)) ([2533d09](https://github.com/authup/authup/commit/2533d09be31b018f80290e61ba0a80805aa3bf2c))
* add input validation to junction entity services ([#3005](https://github.com/authup/authup/issues/3005)) ([ab1cb75](https://github.com/authup/authup/commit/ab1cb75c430034124a552221f569a9462d455100))
* **deps:** bump the minorandpatch group across 1 directory with 10 updates ([#3004](https://github.com/authup/authup/issues/3004)) ([4c2cb91](https://github.com/authup/authup/commit/4c2cb918f4d1eb734ddf6a33655679c558cb4623))
* touched files for release ([596b32f](https://github.com/authup/authup/commit/596b32ffc540b49e7deed6260714438397f65dbd))

## [1.0.0-beta.35](https://github.com/authup/authup/compare/v1.0.0-beta.34...v1.0.0-beta.35) (2026-04-16)


### Features

* add decision_strategy field to PermissionForm and CompositePoli… ([#2993](https://github.com/authup/authup/issues/2993)) ([dcd3517](https://github.com/authup/authup/commit/dcd3517e52f803c2b1a5ee66f7973c0d98ffc72f))
* add policy management for permission-binding junctions ([#2992](https://github.com/authup/authup/issues/2992)) ([b4abf9b](https://github.com/authup/authup/commit/b4abf9b5153c39b457ace48ee00d3738e74f2ad9))


### Bug Fixes

* ensure consistent version for release ([e11b6c9](https://github.com/authup/authup/commit/e11b6c9050127d1651ecf5f5ea3ac10b05208111))
* handle updated, created, deleted event in entity collection ([54a6680](https://github.com/authup/authup/commit/54a6680d80f685028a9dfb0d0721a39705682c7e))
* use realm-bound policy for direct entity CUD on realm_admin role ([#2996](https://github.com/authup/authup/issues/2996)) ([b431815](https://github.com/authup/authup/commit/b43181502010d8e2a8a01d155f216ebfe1203ad7))

## [1.0.0-beta.34](https://github.com/authup/authup/compare/v1.0.0-beta.33...v1.0.0-beta.34) (2026-04-15)


### Bug Fixes

* ensure consistent version for release ([b2327b0](https://github.com/authup/authup/commit/b2327b033bd988b95a901d47e16e598cd7270999))
* set next version to v1.0.0-beta.34 ([0f340ae](https://github.com/authup/authup/commit/0f340ae2f69305c71eb22d8960fd3c3998bb45a5))
* touched missing file & updated version-bump skill ([9acbca9](https://github.com/authup/authup/commit/9acbca9fd01b042451615f7ba5b76154334aae8a))

## [1.0.0-beta.33](https://github.com/authup/authup/compare/v1.0.0-beta.32...v1.0.0-beta.33) (2026-04-15)


### Bug Fixes

* **core-kit:** allow nullable client_id in permission and role validators ([0c9a717](https://github.com/authup/authup/commit/0c9a717acd542d70346dea73fee3976924808b7c))
* **deps:** bump the minorandpatch group across 1 directory with 16 updates ([#2973](https://github.com/authup/authup/issues/2973)) ([b95589a](https://github.com/authup/authup/commit/b95589a06e8907cefcb8b1c704682928d513766e))
* **deps:** bump the minorandpatch group across 1 directory with 7 updates ([#2961](https://github.com/authup/authup/issues/2961)) ([3422973](https://github.com/authup/authup/commit/342297313ec1d76d2d367551e1e0bc484a66d158))
* **deps:** bump the minorandpatch group with 2 updates ([#2963](https://github.com/authup/authup/issues/2963)) ([9410e03](https://github.com/authup/authup/commit/9410e03b3a65551ea1f9ee752fd40fd1884693f1))
* minor changes to bump version ([9207dda](https://github.com/authup/authup/commit/9207dda00f805bc76c6c104b3cbb3a4485ea83eb))

## [1.0.0-beta.32](https://github.com/authup/authup/compare/v1.0.0-beta.31...v1.0.0-beta.32) (2026-03-30)


### Bug Fixes

* enhance keywoards in package.json ([c45d1fc](https://github.com/authup/authup/commit/c45d1fcd8705192a4d8365ba70772e47f0f23497))

## [1.0.0-beta.31](https://github.com/authup/authup/compare/v1.0.0-beta.30...v1.0.0-beta.31) (2026-03-29)


### Features

* add system policy provisioning and config-gated permission backfill ([#2904](https://github.com/authup/authup/issues/2904)) ([50037cb](https://github.com/authup/authup/commit/50037cbe613e3b615747cf1272929c8fcb27f97d))
* adjust identity repositories ([#2903](https://github.com/authup/authup/issues/2903)) ([8e6043f](https://github.com/authup/authup/commit/8e6043fd4ad8adcb8f4cd25c19932423e17f8ce8))
* custom repositories for database entities/repositories ([#2880](https://github.com/authup/authup/issues/2880)) ([9210640](https://github.com/authup/authup/commit/92106401bb96eb7cd773bfe0799482a514676fe0))
* extract business logic from controllers into core services ([#2910](https://github.com/authup/authup/issues/2910)) ([7d13390](https://github.com/authup/authup/commit/7d133903d0c7ca7ce8687f452a4e7690602e44c7))
* generate db migrations for permisison_policy junction table ([edfefeb](https://github.com/authup/authup/commit/edfefeb27e03f31e3f5aa1e810a385a0e676ab7e))
* move applications/services to apps directory ([#2875](https://github.com/authup/authup/issues/2875)) ([b39354a](https://github.com/authup/authup/commit/b39354a8bd568e09493179413724e9e4bb018aa2))
* oAuth2/OIDC spec compliance fixes ([#2922](https://github.com/authup/authup/issues/2922)) ([674851d](https://github.com/authup/authup/commit/674851d34ac443281dc6c6f698ce89150f6b48e0))
* policy-based realm scoping and global entity support ([#2928](https://github.com/authup/authup/issues/2928)) ([1ae7d10](https://github.com/authup/authup/commit/1ae7d101bae1b43b32e7df2eb3c5a18e6328ac87))
* restructure server-core application with modular builder pattern ([#2908](https://github.com/authup/authup/issues/2908)) ([7fb6568](https://github.com/authup/authup/commit/7fb65680a6878d90bfe945a12e1ab35e3cb929ce))


### Bug Fixes

* always remove stale policy children ([b294a2e](https://github.com/authup/authup/commit/b294a2ed09db94dc512cee02cca373644fb6e52e))
* **client-web:** remove head-variant property ([2c46f74](https://github.com/authup/authup/commit/2c46f748cb447823a518eb844457a857e7887f2d))
* create no-op logger factory fn ([#2956](https://github.com/authup/authup/issues/2956)) ([1b85535](https://github.com/authup/authup/commit/1b8553545319021ad8a62b74ea942d625fb73eb1))
* **deps:** bump the minorandpatch group across 1 directory with 14 updates ([#2895](https://github.com/authup/authup/issues/2895)) ([7ecc0ad](https://github.com/authup/authup/commit/7ecc0ada93a81d9b57f7c89d4823c5ee06c7d7c0))
* **deps:** bump the minorandpatch group across 1 directory with 6 updates ([#2914](https://github.com/authup/authup/issues/2914)) ([34d2cbb](https://github.com/authup/authup/commit/34d2cbbbc4f5f349e0dbd521b45f0330ce52e5a6))
* **deps:** bump the minorandpatch group across 1 directory with 6 updates ([#2947](https://github.com/authup/authup/issues/2947)) ([918f642](https://github.com/authup/authup/commit/918f6424a1a78a666dd4d6f910564b97074b28b4))
* **deps:** bump the minorandpatch group across 1 directory with 7 updates ([#2918](https://github.com/authup/authup/issues/2918)) ([3115cdd](https://github.com/authup/authup/commit/3115cdd016569cca2164844e2b0c0235cf17c233))
* enable typecheck in client-web build and fix all type errors ([#2934](https://github.com/authup/authup/issues/2934)) ([6a6c42a](https://github.com/authup/authup/commit/6a6c42a402e23904daf0ca1482f061924482ea9f))
* normalizing dn name in ldap login flow ([6e92c1a](https://github.com/authup/authup/commit/6e92c1a900f9ff60b9397f9b7231b8c8d65219e4))
* remove policy_id property from APermissionForm ([6729dae](https://github.com/authup/authup/commit/6729dae63d5265981010f4e5c51c3d54ff46831c))
* replace server-side cookie handling with client-side authorization code flow ([#2937](https://github.com/authup/authup/issues/2937)) ([8edb612](https://github.com/authup/authup/commit/8edb612b179bf979cf7eb54a69fe9345bbffaeb8))
* restrict permissionEvaluator checks to global permissions ([#2939](https://github.com/authup/authup/issues/2939)) ([69d9cc9](https://github.com/authup/authup/commit/69d9cc9ab8d375f4943bf4808694b53bd435a5c9))
* run synchronizeMany provisioning method sequentially ([a133294](https://github.com/authup/authup/commit/a1332949bfbd5aa2c6eb69da778ece093d1754be))
* support realm-scoped permissions in junction permission assignment ([b41b9c7](https://github.com/authup/authup/commit/b41b9c7614a2ca926688b1ccdbbab25e549e420a))
* touch files for version bump ([049737e](https://github.com/authup/authup/commit/049737ed3a6af5f3f7b4b7038e2790fdc5fad2b2))

## [1.0.0-beta.30](https://github.com/authup/authup/compare/v1.0.0-beta.29...v1.0.0-beta.30) (2026-02-26)


### Features

* cleanup & add client token creator ([#2850](https://github.com/authup/authup/issues/2850)) ([4029f91](https://github.com/authup/authup/commit/4029f913e0603157ec50e0dda1ee05a7061bb504))
* use constants for local file paths ([54059a8](https://github.com/authup/authup/commit/54059a8b304197495981ddde4a492fa36b2d0db4))


### Bug Fixes

* always groupBy query with aggregate ([#2863](https://github.com/authup/authup/issues/2863)) ([54f96ad](https://github.com/authup/authup/commit/54f96ad68efa69cff1da35d54962deb6058262ca))
* apply groupBy for getOne endpoints ([134dbdc](https://github.com/authup/authup/commit/134dbdc88ea13b9c987ef4858c828fd34c867fed))
* catch error if cli bootstraping fails ([2c63148](https://github.com/authup/authup/commit/2c63148a8e57177cea4caadc2ce621554463af5c))
* **deps:** bump the minorandpatch group across 1 directory with 11 updates ([#2862](https://github.com/authup/authup/issues/2862)) ([b21809a](https://github.com/authup/authup/commit/b21809a82e94646fd2e906fe0ef0c9ee087115bd))
* **deps:** bump the minorandpatch group across 1 directory with 23 updates ([#2856](https://github.com/authup/authup/issues/2856)) ([b037a7a](https://github.com/authup/authup/commit/b037a7ac40b69067fb87db1f5d10562f59bda273))
* eplicitly mark realm_id of permission as optional ([8df51d3](https://github.com/authup/authup/commit/8df51d3b6765b0d529a7a42b5f6056b0b1b3bd4d))
* minor adjustments to bump version ([db455fd](https://github.com/authup/authup/commit/db455fd9087197aa29a19b8772cd422c82760cf6))
* passing issues in sanitize error(s) ([bf2d574](https://github.com/authup/authup/commit/bf2d5749a4aba1787956dde17192f115794fdf50))
* remove groupBy for getOne handlers ([893dc1d](https://github.com/authup/authup/commit/893dc1dfda37e2ed40aace0b3072e78ff62370c6))
* src-/dist-path constant ([9507d47](https://github.com/authup/authup/commit/9507d4702e37f813550be1e239c4b5cc85821cba))

## [1.0.0-beta.29](https://github.com/authup/authup/compare/v1.0.0-beta.28...v1.0.0-beta.29) (2026-02-17)


### Features

* **access:** abstractions for permission checker ([c26a1ce](https://github.com/authup/authup/commit/c26a1ce187296f60dee446bddd0adb70535e9882))
* add built_in + global column to roles & permissions table ([7a456f6](https://github.com/authup/authup/commit/7a456f616ab6eb792fa256d9a8956adb36f58704))
* provisioning module  ([#2836](https://github.com/authup/authup/issues/2836)) ([08398cb](https://github.com/authup/authup/commit/08398cb587b6827108121d59f2c80ed3913b3aa4))
* refactor policy issue/error handling ([#2831](https://github.com/authup/authup/issues/2831)) ([5bf81f5](https://github.com/authup/authup/commit/5bf81f5de8feb1d5e349e9c570618b1321d6ff3b))
* show built_in column in scopes view ([166de87](https://github.com/authup/authup/commit/166de87c4238b3dcef8612f5d950f3bf50dd25d0))


### Bug Fixes

* allow filtering clients by id ([328386d](https://github.com/authup/authup/commit/328386d3173879c8d9f4b3fec04713a7ead94744))
* always set built_in property in default provisioning source entities ([8a02451](https://github.com/authup/authup/commit/8a0245172665bb4efe9022c8b2b49695e7d38f37))
* big-int support for serialize helper ([6ad3c23](https://github.com/authup/authup/commit/6ad3c23eb73bdfd3affa323e878140dc15699b54))
* **deps:** bump the majorprod group across 1 directory with 2 updates ([#2827](https://github.com/authup/authup/issues/2827)) ([2683f17](https://github.com/authup/authup/commit/2683f17f567333a46fe64616e40053a71b6e10b1))
* **deps:** bump the minorandpatch group across 1 directory with 13 updates ([#2833](https://github.com/authup/authup/issues/2833)) ([ab22d62](https://github.com/authup/authup/commit/ab22d62ff8f98bd04e8e960c37be25479a6c77b8))
* **deps:** bump the minorandpatch group across 1 directory with 19 updates ([#2815](https://github.com/authup/authup/issues/2815)) ([e301e20](https://github.com/authup/authup/commit/e301e205d283ee51196495faf6523763a5a632c5))
* **deps:** bump the minorandpatch group across 1 directory with 6 updates ([#2822](https://github.com/authup/authup/issues/2822)) ([f432070](https://github.com/authup/authup/commit/f4320708d9d54348c6f92da4ab23b6abc87f480e))
* **deps:** bump the minorandpatch group across 1 directory with 7 updates ([#2819](https://github.com/authup/authup/issues/2819)) ([7b42a9f](https://github.com/authup/authup/commit/7b42a9f2d6d2bd0d9b4caa5109b3ad3dc0178ff9))
* pass query fields on single resource request ([dc5fba6](https://github.com/authup/authup/commit/dc5fba634f2aaf612584640cf14c92a34492818d))
* rename util to helpers ([d916d48](https://github.com/authup/authup/commit/d916d48555faa50ea720910bb1a312a9b68773fb))
* reset is confidential for system client ([756cab4](https://github.com/authup/authup/commit/756cab4418cd31e46d8e74af154ac098781c2d0b))
* set client_id in robot_credentials flow ([da59254](https://github.com/authup/authup/commit/da592543f85a2018cc6976b7b10c97f0e10ecc88))
* set command required in cli ([8de69fd](https://github.com/authup/authup/commit/8de69fd1a19294bab0b842322c1357d2dd8898cb))
* set missing built_in flags for default provisioning source ([437d804](https://github.com/authup/authup/commit/437d804dfaa82616ca2158050a631bd1d6c4b270))


### Miscellaneous Chores

* remove hardcoded release-verison ([4db9cfb](https://github.com/authup/authup/commit/4db9cfb63258a5863233dfcb8c422a3bc9cb3c3e))
* update all packages on release ([c48b0c7](https://github.com/authup/authup/commit/c48b0c778ea4ad21160b5d4f45b7801a02478ff2))

## [1.0.0-beta.28](https://github.com/authup/authup/compare/v1.0.0-beta.27...v1.0.0-beta.28) (2026-01-13)


### ⚠ BREAKING CHANGES

* require esm import capabilities
* email non null column
* ESM only

### Features

* add active, secret_hashed & secret_encrypted property + assign client always to realm ([#2758](https://github.com/authup/authup/issues/2758)) ([2d0f112](https://github.com/authup/authup/commit/2d0f112d2ed5bb1ad7eec04bccf3ca7dae61fb4f))
* generate and hash client secret if required ([#2800](https://github.com/authup/authup/issues/2800)) ([36debf9](https://github.com/authup/authup/commit/36debf9167a37a21086675f21c378d76b2582eed))
* generate migrations ([#2789](https://github.com/authup/authup/issues/2789)) ([1338f5c](https://github.com/authup/authup/commit/1338f5c629f590c17aa5891790d8bec98048626a))
* make email address mandatory ([#2782](https://github.com/authup/authup/issues/2782)) ([c8e5e08](https://github.com/authup/authup/commit/c8e5e08b6abdb1af8bdc9771bd4a7ae822e71360))
* move credentials fns of client, robot & user to dedicated services ([#2759](https://github.com/authup/authup/issues/2759)) ([0741696](https://github.com/authup/authup/commit/074169606ff994700e247e4654cfe5365b3fbd8a))
* permit manually refreshing in http hook ([1b1d418](https://github.com/authup/authup/commit/1b1d418ad4d4634ba30b78d2586041c01b2102f5))
* session management ([#2785](https://github.com/authup/authup/issues/2785)) ([c035b11](https://github.com/authup/authup/commit/c035b118ccdfc76ee61249ebeb4ee149f6792acb))


### Bug Fixes

* authenticatation in ldap identity provider authenticator ([e9365a9](https://github.com/authup/authup/commit/e9365a9c0cc12a31db0c748c76d1137b4123b92e))
* dayOfYear validator in time policy ([5c8bb9f](https://github.com/authup/authup/commit/5c8bb9fb93b9e78d3da514ad1f0433c1b93e9f9c))
* **deps:** bump the majorprod group with 4 updates ([#2749](https://github.com/authup/authup/issues/2749)) ([d1322cf](https://github.com/authup/authup/commit/d1322cf8efd2cdec823e389b22a6dc7c80f872d0))
* **deps:** bump the minorandpatch group across 1 directory with 13 updates ([#2780](https://github.com/authup/authup/issues/2780)) ([41eba21](https://github.com/authup/authup/commit/41eba214494520ad418d4a3ac3ccee3cd96dc19e))
* **deps:** bump the minorandpatch group across 1 directory with 14 updates ([#2797](https://github.com/authup/authup/issues/2797)) ([56489db](https://github.com/authup/authup/commit/56489db9f7e35a9467ff5c91b6833d243ab9c738))
* **deps:** bump the minorandpatch group across 1 directory with 8 updates ([#2764](https://github.com/authup/authup/issues/2764)) ([04ee74b](https://github.com/authup/authup/commit/04ee74b8abdb275c3de3c97170a33c3ca8e1069f))
* **deps:** bump the minorandpatch group across 1 directory with 8 updates ([#2786](https://github.com/authup/authup/issues/2786)) ([784234d](https://github.com/authup/authup/commit/784234da3a83a576c4e6932069de843187f6d733))
* **deps:** bump the minorandpatch group with 34 updates ([#2756](https://github.com/authup/authup/issues/2756)) ([9240ce1](https://github.com/authup/authup/commit/9240ce18515ea9501a6790a53efe375a4c2b28ac))
* **deps:** bump the minorandpatch group with 5 updates ([#2770](https://github.com/authup/authup/issues/2770)) ([141c50d](https://github.com/authup/authup/commit/141c50d4a76e5d5aa27b336365ca02e9f12ddf7b))
* **deps:** bump the minorandpatch group with 5 updates ([#2802](https://github.com/authup/authup/issues/2802)) ([d299619](https://github.com/authup/authup/commit/d29961929bee7fce0070adb6a61d1ff063036a77))
* **deps:** bump the minorandpatch group with 8 updates ([#2769](https://github.com/authup/authup/issues/2769)) ([d86fa30](https://github.com/authup/authup/commit/d86fa30bed013f4245cecc0d03758b1f8b219da1))
* **deps:** bump typeorm from 0.3.27 to 0.3.28 in the minorandpatch group ([#2765](https://github.com/authup/authup/issues/2765)) ([56c8043](https://github.com/authup/authup/commit/56c80434ec8405259507b9102f2b09017c1400d9))
* **deps:** bump typeorm-extension in the minorandpatch group ([#2775](https://github.com/authup/authup/issues/2775)) ([d6d374a](https://github.com/authup/authup/commit/d6d374ad2081beeb780cc5cc19f3da1ee53e2c98))
* fn to fix query in attributes policy ([565bd2b](https://github.com/authup/authup/commit/565bd2b11bd631af39673c9cd885c902c7d29602))
* isInactive check if oauth2 token verifier ([4b8b2e6](https://github.com/authup/authup/commit/4b8b2e6f519f3237ffad48928f267367a45d3243))
* issue tokens (same jti & ineherited exp) ([da0d7dd](https://github.com/authup/authup/commit/da0d7dde72bb39935fdd19ee5d5d62c51434d367))
* listening on host + port in http module ([95a4623](https://github.com/authup/authup/commit/95a4623b7cde3c192f6784793e97451102f720a2))
* migrate from jest to vitest ([#2754](https://github.com/authup/authup/issues/2754)) ([191fd23](https://github.com/authup/authup/commit/191fd23035ee31eeca444f6d2165256a4f79ae72))
* millisecond cache specification for oauth2 sub entity loading ([16c9df0](https://github.com/authup/authup/commit/16c9df05da2ee0a0f54a210cc36ca367cbc7765c))
* normalize scope names to lower-case + renamed client-scope to scope repo ([cb5e23b](https://github.com/authup/authup/commit/cb5e23b39e8313f7068fdae10be3c83322f47cdd))
* null check in exec schell command ([55b2e42](https://github.com/authup/authup/commit/55b2e42790aa2e5f298d59b16a863ff59534dd27))
* oauth2 scope check in authorize code request verifier ([ddb72d8](https://github.com/authup/authup/commit/ddb72d8eff6cd9964f20aff9064f0d86ff791ebb))
* set dotenv loading option to quiet ([5a1186f](https://github.com/authup/authup/commit/5a1186f8f9f634eda7a97c2e0de747ca0eebc312))
* ttl cache usage ([3163abb](https://github.com/authup/authup/commit/3163abbd8506fee048bd92343c64be14c6a64fe1))
* use explicit type imports + bundler for core package ([7c714e3](https://github.com/authup/authup/commit/7c714e39bd6b476a0e6daf14bd4012a9c430e4ce))
* use strict mode in server-kit package ([10bda02](https://github.com/authup/authup/commit/10bda02615ddbad44dc8e9db6c76790aae87a4f5))
* using session manager in authorization middleware ([c84a7cc](https://github.com/authup/authup/commit/c84a7cc69ea91b76c7620fce4824add9c3790b80))


### Miscellaneous Chores

* set min node engine version ([2d6e8a7](https://github.com/authup/authup/commit/2d6e8a794b731ccaa73f3da8c4e0e81fd1178a58))


### Code Refactoring

* migrated to esm only packages ([f988074](https://github.com/authup/authup/commit/f9880742e8fa6487afaf5878aedc520b37622a37))

## [1.0.0-beta.27](https://github.com/authup/authup/compare/v1.0.0-beta.26...v1.0.0-beta.27) (2025-07-17)


### Features

* export route meta key in nuxt module ([4715eea](https://github.com/authup/authup/commit/4715eead0a20b32ec4fa08c2a2d75a6320003cee))
* find user,robot & client lazy ([#2673](https://github.com/authup/authup/issues/2673)) ([331b3ee](https://github.com/authup/authup/commit/331b3ee86cacdb99590a19386facedd2c32cee2b))
* move authorize & login component to kit package ([#2663](https://github.com/authup/authup/issues/2663)) ([defcdda](https://github.com/authup/authup/commit/defcdda91e944f7a113d872b8528c32646204000))
* refactored internal scope handling & authorize error formatting ([#2676](https://github.com/authup/authup/issues/2676)) ([9444ec2](https://github.com/authup/authup/commit/9444ec23a12e00c3397eda2bb28cbc08193f9a69))
* serve authorization component form via api ([#2666](https://github.com/authup/authup/issues/2666)) ([c88a13f](https://github.com/authup/authup/commit/c88a13f2f5f60b28a76526b0469b623c73b3ab78))
* serve static files in public folder ([a426bd2](https://github.com/authup/authup/commit/a426bd253494a3af6d8bf7b3625743128df133bf))
* slime web app with vite ([#2689](https://github.com/authup/authup/issues/2689)) ([2084e99](https://github.com/authup/authup/commit/2084e99dc30c1ba7f3ad9fa4af371ad40d59fcd7))
* track authroization through idp redirect & callback ([#2669](https://github.com/authup/authup/issues/2669)) ([5cab0f4](https://github.com/authup/authup/commit/5cab0f405c2d9361f62d1aeb03f83fe8e23c7326))
* validate user in idp account creation ([#2671](https://github.com/authup/authup/issues/2671)) ([084ec15](https://github.com/authup/authup/commit/084ec151348591fea272c93b66fa5601780266d3))


### Bug Fixes

* cleanup policy evaluator function signature ([4cd41db](https://github.com/authup/authup/commit/4cd41db762d00b60303165630f93c8da3f8074da))
* **client-web-kit:** translator composable usage ([769f624](https://github.com/authup/authup/commit/769f6242f35d17397d6fadbde29c5c7403933c7b))
* **deps:** bump dependencies ([c5e66dd](https://github.com/authup/authup/commit/c5e66ddd50ea4f4b596e47ff99e3a3d6c8133e22))
* **deps:** bump the minorandpatch group across 1 directory with 11 updates ([#2672](https://github.com/authup/authup/issues/2672)) ([242bedd](https://github.com/authup/authup/commit/242bedd9c611b84293ba75cc9427892c7ac962c6))
* **deps:** bump the minorandpatch group across 1 directory with 21 updates ([#2653](https://github.com/authup/authup/issues/2653)) ([eb5cdcd](https://github.com/authup/authup/commit/eb5cdcd775466506ec4d86166e6de55e9868f46b))
* **deps:** bump the minorandpatch group across 1 directory with 22 updates ([#2687](https://github.com/authup/authup/issues/2687)) ([f10970b](https://github.com/authup/authup/commit/f10970b89ae166cb33de9841bb221b40eb28081c))
* **deps:** bump the minorandpatch group across 1 directory with 6 updates ([#2692](https://github.com/authup/authup/issues/2692)) ([b0c963a](https://github.com/authup/authup/commit/b0c963a3135ebfccc908f0b1bec2900faccdc59a))
* minor changes to keywords in package.json(s) ([d672947](https://github.com/authup/authup/commit/d672947c4036d9849c031fa43a1718d1a621d581))
* remove non unique entries on start up ([cae3df5](https://github.com/authup/authup/commit/cae3df562005936efc6bb9b79c9050ee81b300b0))

## [1.0.0-beta.26](https://github.com/authup/authup/compare/v1.0.0-beta.25...v1.0.0-beta.26) (2025-04-14)


### Features

* cleanup & refactor client response hook  ([#2631](https://github.com/authup/authup/issues/2631)) ([ddccf0b](https://github.com/authup/authup/commit/ddccf0bcffd0d61fcc82995723b9c3d0e7eaa5c4))


### Bug Fixes

* add e-mail to LICENSE file + set next version ([004ee6a](https://github.com/authup/authup/commit/004ee6a2a7fb93506535c8baeebff5981667036a))

## [1.0.0-beta.25](https://github.com/authup/authup/compare/v1.0.0-beta.24...v1.0.0-beta.25) (2025-04-08)


### ⚠ BREAKING CHANGES

* sqlite not longer supported for production

### Features

* add client_id reference in role model + updated unique constraints ([6a1bc89](https://github.com/authup/authup/commit/6a1bc89b87d1cfa40c45f12245137c3a5a5ec896))
* add route (handler) to retrieve expanded policy tree ([3079444](https://github.com/authup/authup/commit/3079444f04eaf16a29dacb4aa3339ccc284029ff))
* client-{permission,role} relations ([#2570](https://github.com/authup/authup/issues/2570)) ([95e5e85](https://github.com/authup/authup/commit/95e5e855083b20fc17e7df9047a97948d66aac3d))
* correct client usage in security context ([#2579](https://github.com/authup/authup/issues/2579)) ([26f0118](https://github.com/authup/authup/commit/26f0118184c98bf04f499d19526b1cf0d034cad6))
* dedicated realm picker component ([#2573](https://github.com/authup/authup/issues/2573)) ([f98b7e7](https://github.com/authup/authup/commit/f98b7e71cd934e2fecbe1e8d46e2f12fe531b1e2))
* deprecate sqlite for production environment ([#2574](https://github.com/authup/authup/issues/2574)) ([75fc3aa](https://github.com/authup/authup/commit/75fc3aa4164d2ceda9bb8084dca9cf4f51252c5c))
* enable reading explicit root & children policies ([#2561](https://github.com/authup/authup/issues/2561)) ([07ae0db](https://github.com/authup/authup/commit/07ae0dbe8f6975357788bc1af572ccad87f367e7))
* enable realm specification in policy basic form ([d9553a2](https://github.com/authup/authup/commit/d9553a241c714d8541fd44f29d904008f42c8a9d))
* enhance cli migration command ([3ec235b](https://github.com/authup/authup/commit/3ec235b03509bbc36795bb01790f505a1c9c71ca))
* enhance policy components ([#2598](https://github.com/authup/authup/issues/2598)) ([39361d3](https://github.com/authup/authup/commit/39361d3f2927ec5912383163334b03d7bcbfed47))
* expose important policy related components ([1dc4430](https://github.com/authup/authup/commit/1dc4430e72a9d71be66d98129a64bf98ec19ebf8))
* extend tree repository save & find  ([#2559](https://github.com/authup/authup/issues/2559)) ([88f5247](https://github.com/authup/authup/commit/88f52473b048f4a27cd991c01fd9d7aaf50a4bf3))
* flatten admin pages to root path & remove id table column(s) ([#2576](https://github.com/authup/authup/issues/2576)) ([657b39c](https://github.com/authup/authup/commit/657b39cc4dd6b40a05572b4feb20a985917db13b))
* initial policy components ([#2562](https://github.com/authup/authup/issues/2562)) ([f73cd74](https://github.com/authup/authup/commit/f73cd7476970f563a07307ee12e1742de9eeaf32))
* make relational list entities searchable ([59007b2](https://github.com/authup/authup/commit/59007b239435e1f8a3b1d8efd1a3400dafede889))
* permit tree like policy submission ([#2560](https://github.com/authup/authup/issues/2560)) ([b43afdb](https://github.com/authup/authup/commit/b43afdbacf63c3e809b34a50a576e12c9133367c))
* prepare migrations for next release ([#2593](https://github.com/authup/authup/issues/2593)) ([72f69fa](https://github.com/authup/authup/commit/72f69fa5ed11bf2c8596a094e12f5413a1fa2c89))
* remove identity provider slug field ([#2575](https://github.com/authup/authup/issues/2575)) ([19e111b](https://github.com/authup/authup/commit/19e111b96321c915014417ad5148307724dc93ee))
* remove isRealmResource{Readable,Writable} helper ([ac06e71](https://github.com/authup/authup/commit/ac06e71f32c47fa250e381197dc6069ccc2cb9fa))
* rename channel & namespace builder heplpers ([e86e18c](https://github.com/authup/authup/commit/e86e18c2821b6a0b9afa7c27efabbc6d0d9b5c7c))
* stricter restrictions for resource name attribute ([57965ea](https://github.com/authup/authup/commit/57965eae29523b59c46e86b6f12e7b44752ae301))
* unified entity picker mechanism ([#2581](https://github.com/authup/authup/issues/2581)) ([831aeb2](https://github.com/authup/authup/commit/831aeb20e1937f8106395e0e8f71c122b89bf256))


### Bug Fixes

* add '.' caharacter as allowed character in ui components ([cbd5b0a](https://github.com/authup/authup/commit/cbd5b0a8b2ba887889b73631b290673caa473cd4))
* **deps:** accept pinia v2.x and v3.x ([ade237a](https://github.com/authup/authup/commit/ade237a07dbbd982cccd5a1ca3dbb6afbd4f82b0))
* **deps:** bump nanoid to v3.3.8 ([4729780](https://github.com/authup/authup/commit/4729780635295705a14594eea4a3059deb207cc0))
* enable reverting mysql migration 1740991051622-Default ([0b0616e](https://github.com/authup/authup/commit/0b0616e2bfe5c07b202f4d91d7c38d4e6d07ed82))
* eplicit restrcit veryfing client credentials for non public clients ([460dbbd](https://github.com/authup/authup/commit/460dbbd4b57fcd732d8178d3822b59f44cbbd4de))
* if non global policy is assigned to permission, realms must match ([c6167b5](https://github.com/authup/authup/commit/c6167b522546613b50c2b563e8a4954bdfae29fa))
* import for @vueuse/integrations package ([409e4c5](https://github.com/authup/authup/commit/409e4c578083c9e2a956eb0472714fc49a70e219))
* import for @vueuse/integrations package ([68a330a](https://github.com/authup/authup/commit/68a330aace898c3f2313112d7eaf25cbbc529148))
* minor optimization to cli ([e44e4bf](https://github.com/authup/authup/commit/e44e4bfdf0299d1cc46af86ac224d5b7b2318824))
* policy ancestor assignment ([#2568](https://github.com/authup/authup/issues/2568)) ([ca4cad7](https://github.com/authup/authup/commit/ca4cad73d3051ea4da53b56a7d7848a0e2e15f95))
* rename domain-type to resource-type ([c01ec66](https://github.com/authup/authup/commit/c01ec66ff0cb8c06c6e360878b4f40a7eed30fb7))
* rename domain-type-map to resource-type-map ([131b296](https://github.com/authup/authup/commit/131b29665df32c82456e9543b50710278e90c479))
* renamed types & interfaces ([45c2fb7](https://github.com/authup/authup/commit/45c2fb78e8948fcc2d41e3615dad35d906e94b2f))
* typing in policy basic form ([7ee8b70](https://github.com/authup/authup/commit/7ee8b70210f50787d25d652a4353f9104ab1abf4))
* update year range in LICENSE file ([8dd6da9](https://github.com/authup/authup/commit/8dd6da98cbfd8f910397de7391402af1e7517cc9))
* use uncrypto to support web crypto api with different targets ([e37a0ba](https://github.com/authup/authup/commit/e37a0bad390fe7984fc9d68bf4572e5e1aa9e442))

## [1.0.0-beta.24](https://github.com/authup/authup/compare/v1.0.0-beta.23...v1.0.0-beta.24) (2025-01-18)


### Features

* allow inlcusion of related relations for some http endpoints ([1b8e1b4](https://github.com/authup/authup/commit/1b8e1b48d1060648ce6cf963015051322d616769))
* allow sorting by id, created_at & updated_at for relational entities via http endpoints ([1eb66b2](https://github.com/authup/authup/commit/1eb66b2c2748e3f96e5ba622f6d62c5d73952476))
* don't always generate swagger documentation on startup ([#2511](https://github.com/authup/authup/issues/2511)) ([eb35d00](https://github.com/authup/authup/commit/eb35d0020d9d90aabeef9cb2ab086d506c24c8cf))
* implemented oauth2 PKCE specification ([#2487](https://github.com/authup/authup/issues/2487)) ([d6f6e65](https://github.com/authup/authup/commit/d6f6e659ac0eb319183778ddeaa8dd03d2269bbd))
* merge packages rules & schema to security ([#2506](https://github.com/authup/authup/issues/2506)) ([2ea6407](https://github.com/authup/authup/commit/2ea6407390cad4900416994e1af78dca1b36a170))
* refactor & split security package ([#2551](https://github.com/authup/authup/issues/2551)) ([1b38eed](https://github.com/authup/authup/commit/1b38eed204658cdde11b92f93027b843f47f43bf))
* split kit package in errors, rules & schema package ([#2500](https://github.com/authup/authup/issues/2500)) ([ff5a6e7](https://github.com/authup/authup/commit/ff5a6e731f4ea71faaefd1cd6fe02fbc0dc398e6))
* use web crypto api ([#2502](https://github.com/authup/authup/issues/2502)) ([b088ae4](https://github.com/authup/authup/commit/b088ae4fac82debecdd5da4b47967c77654c47cc))


### Bug Fixes

* **deps:** bump @hapic/oauth2 to v3.x ([c83f480](https://github.com/authup/authup/commit/c83f480cee897402d11ae701012ac7f239a5e566))
* **deps:** bump the minorandpatch group across 1 directory with 18 updates ([#2494](https://github.com/authup/authup/issues/2494)) ([cc6562e](https://github.com/authup/authup/commit/cc6562eed230f76c984e1ee26942ce705dd03fdf))
* **deps:** bump the minorandpatch group across 1 directory with 26 updates ([#2524](https://github.com/authup/authup/issues/2524)) ([0c9dd69](https://github.com/authup/authup/commit/0c9dd697705b0156412cb9c3bad09a83caea5948))
* **deps:** bump the minorandpatch group with 12 updates ([#2554](https://github.com/authup/authup/issues/2554)) ([cbccab3](https://github.com/authup/authup/commit/cbccab35970ec9cc5d3a6e9950f932b773e07c07))
* generating oauth2 code challenge (base64 instead of hex) ([69201cd](https://github.com/authup/authup/commit/69201cde4c89127d830eacd0e446fdfa41be332b))
* return type of base64-to-array-buffer fn ([9fc4457](https://github.com/authup/authup/commit/9fc445720ee6653d31458301767c57b7187850ca))

## [1.0.0-beta.23](https://github.com/authup/authup/compare/v1.0.0-beta.22...v1.0.0-beta.23) (2024-11-10)


### Features

* emit hooks in module middleware & refactored navigation building ([#2480](https://github.com/authup/authup/issues/2480)) ([ffa8d7e](https://github.com/authup/authup/commit/ffa8d7eb01a164525f0533def455b8c5f0032373))
* refactored client resource management ([#2450](https://github.com/authup/authup/issues/2450)) ([17f81fa](https://github.com/authup/authup/commit/17f81fabe90e19422774899aeeefa1fe9b46d7fc))
* simplify domain type to shape mapping ([6b267d6](https://github.com/authup/authup/commit/6b267d6ddb42c05c0fb9969aa1f6f34c84a28337))


### Bug Fixes

* cleanup obsolete typings ([693d48b](https://github.com/authup/authup/commit/693d48b7b617d3a119626819f2563a0683bdadbb))
* **deps:** bump @vueuse/integrations from 11.1.0 to 11.2.0 ([#2452](https://github.com/authup/authup/issues/2452)) ([03dec7c](https://github.com/authup/authup/commit/03dec7ce8671b2c27bb4da6f04b3b987b2ff9868))
* **deps:** bump better-sqlite3 from 11.3.0 to 11.5.0 ([#2422](https://github.com/authup/authup/issues/2422)) ([ba8a783](https://github.com/authup/authup/commit/ba8a7831533007275925e9ed5f4c15e9e43fc6e2))
* **deps:** bump redis-extension from 2.0.0 to 2.0.1 ([#2453](https://github.com/authup/authup/issues/2453)) ([f20c5b6](https://github.com/authup/authup/commit/f20c5b64cf1eb6cf57e610746d28306a7ec56c63))
* renamed useStore to injectStore ([e57e13b](https://github.com/authup/authup/commit/e57e13bc7bd26f28b8873fc9d4507346cf7293fd))
* update copyright & adjusted eslint configuration ([c7ddfbf](https://github.com/authup/authup/commit/c7ddfbfab886d5fd1c05cfb2e9eb32f21bdf1d8c))

## [1.0.0-beta.22](https://github.com/authup/authup/compare/v1.0.0-beta.21...v1.0.0-beta.22) (2024-10-23)


### Features

* cache access of permission-db-provider ([a0ee2f7](https://github.com/authup/authup/commit/a0ee2f7455f2bc2a9f71cf67af0a49a885fc7174))
* enhance identity provider picker view ([6e44be9](https://github.com/authup/authup/commit/6e44be986dd59d124cf91d88e9b9fdfe5ed5c0ac))
* enhance sidenav & topnav ([0150250](https://github.com/authup/authup/commit/0150250f534ab6a6e9c471f0192e15db33aa76ad))
* moved and seperated domains directory ([#2424](https://github.com/authup/authup/issues/2424)) ([fde5757](https://github.com/authup/authup/commit/fde5757243868cc1a5af0d2c9f75ab82dd2af8a2))
* refactor oauth2 module & initial (oauth2-) cache implementation ([#2413](https://github.com/authup/authup/issues/2413)) ([88fc07d](https://github.com/authup/authup/commit/88fc07de1cb795f659a8d6d02572da1e77a4004f))
* refactored client store & introduce event-bus for store ([#2415](https://github.com/authup/authup/issues/2415)) ([e9a6eac](https://github.com/authup/authup/commit/e9a6eacf43a42c48493e32501e5b89b3c9888a40))
* renamed & optimized store-event-bus ([#2426](https://github.com/authup/authup/issues/2426)) ([8e9d2d2](https://github.com/authup/authup/commit/8e9d2d253326f880cc73d1cde3cb122fc8e64223))
* support in-memory cache for db ([#2417](https://github.com/authup/authup/issues/2417)) ([c8e4cc6](https://github.com/authup/authup/commit/c8e4cc6a73c7b25ca52e740047c3f4e49c384684))
* token revoke endpoint & oauth2 grant flow refactor ([#2409](https://github.com/authup/authup/issues/2409)) ([d287ddc](https://github.com/authup/authup/commit/d287ddc0b5d177fa015c3892baf052a999de6686))


### Bug Fixes

* align setting response cookies ([86fce96](https://github.com/authup/authup/commit/86fce964626732c90ff721f8084493c54eca4e3b))
* bump vuecs packages & cleaned up layout config ([3e5cbdb](https://github.com/authup/authup/commit/3e5cbdbccfc723b72a9d69c21c181a6685d1c6e7))
* enhance strategy to normalize config ([0b87f8e](https://github.com/authup/authup/commit/0b87f8e571acb22e65a4facfb565cbd08da93b5c))
* reading own identity without permisisons ([c62ac57](https://github.com/authup/authup/commit/c62ac578cf3eb8cfd941c805091e066155696c3d))
* saving user-roles & user-permissions via identity-provider ([25e836f](https://github.com/authup/authup/commit/25e836f2aa66ddced4e6dceb945eb6fb13bea277))
* simplify request env key access ([12a5011](https://github.com/authup/authup/commit/12a5011fb703b105671cb259e15e94fa419996a9))

## [1.0.0-beta.21](https://github.com/authup/authup/compare/v1.0.0-beta.20...v1.0.0-beta.21) (2024-10-13)


### Features

* cleaup and simplified nuxt package & enhanced cookie handling ([c744200](https://github.com/authup/authup/commit/c744200f7501d44d2515b4221a6c23076db23f9b))
* extended use-permisison-check api & created permission-check component ([50df06a](https://github.com/authup/authup/commit/50df06a0fd098eb62b543c67ae1c834bf7814f0d))
* initial nuxt package impplementation ([#2389](https://github.com/authup/authup/issues/2389)) ([3787402](https://github.com/authup/authup/commit/378740224cac1b21c47fb9ef7e016f45e581bef6))
* some optimizations for web kit store ([e81882c](https://github.com/authup/authup/commit/e81882c90b951028dc28fc0bf3a414b7c52441de))


### Bug Fixes

* creating user (+ roles & permissions) by idp identity ([#2391](https://github.com/authup/authup/issues/2391)) ([7362886](https://github.com/authup/authup/commit/7362886c5aede960c7005df2655f859dd9d48e1d))
* **deps:** bump @node-rs/bcrypt from 1.10.4 to 1.10.5 ([#2381](https://github.com/authup/authup/issues/2381)) ([581b303](https://github.com/authup/authup/commit/581b30374a07b6274c0659a2ac35e21c8ddad777))
* **deps:** bump @node-rs/jsonwebtoken from 0.5.6 to 0.5.7 ([#2383](https://github.com/authup/authup/issues/2383)) ([44609c9](https://github.com/authup/authup/commit/44609c93375377c289b608b0429d1ee8edb3998c))
* **deps:** bump docker node image to v20.x & typeorm-extension ([36c4f57](https://github.com/authup/authup/commit/36c4f57d743795fb191daa939c5a7a88b9910cc3))
* **deps:** bump locter from 2.1.3 to 2.1.4 ([#2392](https://github.com/authup/authup/issues/2392)) ([d1dce83](https://github.com/authup/authup/commit/d1dce831f021029c9f370adcd7323c2fba0a47a2))
* **deps:** bump winston from 3.14.2 to 3.15.0 ([#2380](https://github.com/authup/authup/issues/2380)) ([6467e06](https://github.com/authup/authup/commit/6467e06e70938084f5adaa448e383476a83976e4))
* do not set limit on socket reconnect attempts ([8e28aaf](https://github.com/authup/authup/commit/8e28aaf18f95ed7a6969e1583061b77fd4afb45c))
* execution of client response error token hook ([2b5d20a](https://github.com/authup/authup/commit/2b5d20a9fe40ff6b240977bacfd06597ecaf61c9))
* remove unused enum for package-command ([8ecd6cb](https://github.com/authup/authup/commit/8ecd6cbbedacaa48bd497757fb082c7e1f64b464))
* remove unused parse connection helper ([b37d2bb](https://github.com/authup/authup/commit/b37d2bb409fe00e198547daef0f0499516020ed9))

## [1.0.0-beta.20](https://github.com/authup/authup/compare/v1.0.0-beta.19...v1.0.0-beta.20) (2024-09-28)


### Features

* add built_in & display_name attribute to few entities ([#2193](https://github.com/authup/authup/issues/2193)) ([42d062f](https://github.com/authup/authup/commit/42d062f3e600aed43f69164b2f6297851d402070))
* add built-in identity-policy ([e858d05](https://github.com/authup/authup/commit/e858d058c32a14233a9a5d87c35a0535a770c334))
* add cookieDomain option ([32e933c](https://github.com/authup/authup/commit/32e933c8839a8592af4c937adc33a51bd3ba1da7))
* clean up user-, role- & robot-repository ([#2313](https://github.com/authup/authup/issues/2313)) ([b74ab1a](https://github.com/authup/authup/commit/b74ab1a1b172f2428299c18df7b379905fb54ed1))
* different errors for permission-checker check fn(s) ([a040838](https://github.com/authup/authup/commit/a0408389c847f1bd9b70bcd770ff2569f784c6fc))
* don't build policy identity for req if oauth2 scope is not global ([0b04d93](https://github.com/authup/authup/commit/0b04d93f7f179176479cc17d1e40b388f776be81))
* enhance nav-tabs and table styling ([afd4f35](https://github.com/authup/authup/commit/afd4f35feb3b2e8b068186ee62b5163c878bcc3c))
* fix policy parserFn names + strict mode ([120bdea](https://github.com/authup/authup/commit/120bdea866fcadb45c8096c9f0b855d73b7603c9))
* initial realm-match policy & remove explicit resource realm restriction ([#2210](https://github.com/authup/authup/issues/2210)) ([1f51863](https://github.com/authup/authup/commit/1f51863b6a46d6a116877b0734876502de7eb669))
* introduce attributeNameStrict option of realm-match policy ([b416d51](https://github.com/authup/authup/commit/b416d514d968d32e25671944c740cc17e3a4da88))
* introduce identity_provider_role- & client_scope permissions ([ada3183](https://github.com/authup/authup/commit/ada31831c0ce72358cf87ba25b5c9162a3f9e3a1))
* make permission/ability fns async ([#2116](https://github.com/authup/authup/issues/2116)) ([c0491c1](https://github.com/authup/authup/commit/c0491c1ea3fdec651c7ad83d60b929c42cca715a))
* merge commands to application class ([0f52e0c](https://github.com/authup/authup/commit/0f52e0c1b1cb6edd67d2b2e985e79ddb67d3b3b5))
* move permission & policy logic to new package ([#2128](https://github.com/authup/authup/issues/2128)) ([53f9b33](https://github.com/authup/authup/commit/53f9b33b15e08d6a2def0f7d4659129a03a51252))
* moved built-in policy parser, attributes query fixer, ... ([0599b54](https://github.com/authup/authup/commit/0599b5423d203583845782c74cd1755ef06bd7c6))
* permisison-binding policy & policy-engine + permission-checker override ([#2298](https://github.com/authup/authup/issues/2298)) ([5871d72](https://github.com/authup/authup/commit/5871d72e0404e71c372b3d70875c4b84c56f02e4))
* permission check api endpoint ([#2319](https://github.com/authup/authup/issues/2319)) ([9e57f84](https://github.com/authup/authup/commit/9e57f8479f98bf96d99632a0d1a52b9df6f740aa))
* permission repository for permission manager ([#2129](https://github.com/authup/authup/issues/2129)) ([afe3700](https://github.com/authup/authup/commit/afe3700e9822e3983b8867cad927ea74b9747133))
* permit async fn for client manager token option ([076912a](https://github.com/authup/authup/commit/076912a55135bce32e731cdefb62c76a0ab5070c))
* permit non owned permissions to be checked ([#2294](https://github.com/authup/authup/issues/2294)) ([2c44a8d](https://github.com/authup/authup/commit/2c44a8daa9e50903dee146cb548500972287f209))
* policy check api endpoint ([#2330](https://github.com/authup/authup/issues/2330)) ([37e5389](https://github.com/authup/authup/commit/37e53891641b388d93d7eb23e9f55924ec245cce))
* refactor http controller validation ([#2177](https://github.com/authup/authup/issues/2177)) ([bea9db9](https://github.com/authup/authup/commit/bea9db902b7f1ed8f8b01e7342198d454cd6917c))
* refactored db-cache, aggregators & bump redis-extension ([#2198](https://github.com/authup/authup/issues/2198)) ([5736d5a](https://github.com/authup/authup/commit/5736d5ab0d52332ced1b92e60f7b109c706ca920))
* relocate subject & subject-kind helper fns ([e7a6ee0](https://github.com/authup/authup/commit/e7a6ee070728a37de6393b78e8d60acfec972072))
* remove isRealmResourceWritable checks where possible ([f1172f0](https://github.com/authup/authup/commit/f1172f082e43aafef4dbe22451bec0eeaab8b0af))
* remove plugin/adapter packages ([a3d4c96](https://github.com/authup/authup/commit/a3d4c966533865feaabb7b8ced16db1650b9d8ac))
* reogranised cli package ([#2343](https://github.com/authup/authup/issues/2343)) ([89acd59](https://github.com/authup/authup/commit/89acd59c6accfda1ece80af50e93f52a332c97c8))
* set default policy-/decision-strategy to unanimous ([d6448ab](https://github.com/authup/authup/commit/d6448ab606294e255431ca283fc08bcefb9cafa4))
* simplify permission manager & merge permissions of same realm ([#2133](https://github.com/authup/authup/issues/2133)) ([08c5cf7](https://github.com/authup/authup/commit/08c5cf7697f140663b6ffc396ec8028a3057c2e2))
* support multiple packages via start command ([817c253](https://github.com/authup/authup/commit/817c253f80744616ce69b90173477aead6f69b4a))
* use citty instead of yargs for server-core package ([#2293](https://github.com/authup/authup/issues/2293)) ([cade65d](https://github.com/authup/authup/commit/cade65d137f346fadc18b9ac0063ca635245bcf6))
* write handlers for controllers ([#2185](https://github.com/authup/authup/issues/2185)) ([ae8997a](https://github.com/authup/authup/commit/ae8997aae542ccb75dff03f7656c74d20f128e33))


### Bug Fixes

* add missing @ucast/mongojs dependency ([3a462fa](https://github.com/authup/authup/commit/3a462fae7b7f541e1edfaaa446b50ca604633f9d))
* auto generate robot secret if not defined via payload ([7bf3135](https://github.com/authup/authup/commit/7bf31354be4ea3a8ccb1312dcc40f4480678503b))
* **deps:** bump @routup/decorators from 3.4.0 to 3.4.1 ([#2337](https://github.com/authup/authup/issues/2337)) ([bf2ae8d](https://github.com/authup/authup/commit/bf2ae8d73b26b9b44a81bb037e68dc4488b34155))
* **deps:** bump @routup/swagger from 2.4.0 to 2.4.1 ([#2322](https://github.com/authup/authup/issues/2322)) ([ca6873e](https://github.com/authup/authup/commit/ca6873e23a2d39ab7a5d8286ff78358275866839))
* **deps:** bump @validup/adapter-routup from 0.1.6 to 0.1.7 ([#2272](https://github.com/authup/authup/issues/2272)) ([b08fac1](https://github.com/authup/authup/commit/b08fac14b45f9aa097ec066e39f95b66cad7ec37))
* **deps:** bump @validup/adapter-validator from 0.1.5 to 0.1.6 ([#2274](https://github.com/authup/authup/issues/2274)) ([5f6ca59](https://github.com/authup/authup/commit/5f6ca5930cec46bbf0cc6b341d61af1c2d86f159))
* **deps:** bump @validup/adapter-zod from 0.1.5 to 0.1.6 ([#2273](https://github.com/authup/authup/issues/2273)) ([eac473c](https://github.com/authup/authup/commit/eac473c49cb81b52cc5ae609ccd36957ed228c20))
* **deps:** bump @vueuse/integrations from 10.11.0 to 11.0.0 ([#2227](https://github.com/authup/authup/issues/2227)) ([3430a53](https://github.com/authup/authup/commit/3430a538f1d6e0d56ec8c70efbc63e22d6a2e25f))
* **deps:** bump @vueuse/integrations from 11.0.0 to 11.1.0 ([#2320](https://github.com/authup/authup/issues/2320)) ([9fc1d0b](https://github.com/authup/authup/commit/9fc1d0b24c4afd2210ad71be3223a8a37c7c9cd9))
* **deps:** bump better-sqlite3 from 11.1.2 to 11.2.1 ([#2246](https://github.com/authup/authup/issues/2246)) ([b63fcc4](https://github.com/authup/authup/commit/b63fcc411ee4bed68f99abfb320d1174a76b5c42))
* **deps:** bump better-sqlite3 from 11.2.1 to 11.3.0 ([#2302](https://github.com/authup/authup/issues/2302)) ([7072746](https://github.com/authup/authup/commit/7072746499f10f3c8b9759a349a8bb14b809a0df))
* **deps:** bump jose from 5.6.2 to 5.6.3 ([#2125](https://github.com/authup/authup/issues/2125)) ([c3ec178](https://github.com/authup/authup/commit/c3ec1780e842406aa88ba39cb6c22ba0aaac5988))
* **deps:** bump jose from 5.6.3 to 5.7.0 ([#2242](https://github.com/authup/authup/issues/2242)) ([aedfeb9](https://github.com/authup/authup/commit/aedfeb9c6fc4025c48ce3f9904c8fa13416c630e))
* **deps:** bump jose from 5.7.0 to 5.8.0 ([#2253](https://github.com/authup/authup/issues/2253)) ([aeb09d6](https://github.com/authup/authup/commit/aeb09d68ebe2b03b4d7783f9c5f327b5c9cf6190))
* **deps:** bump jose from 5.8.0 to 5.9.2 ([#2326](https://github.com/authup/authup/issues/2326)) ([2fb2180](https://github.com/authup/authup/commit/2fb21809998d044af7df9ff24078fe681f88fdd9))
* **deps:** bump locter from 2.1.0 to 2.1.1 ([#2252](https://github.com/authup/authup/issues/2252)) ([1b5b413](https://github.com/authup/authup/commit/1b5b4138a36337442f8246fe0f887bc7e761c01f))
* **deps:** bump locter from 2.1.1 to 2.1.2 ([#2362](https://github.com/authup/authup/issues/2362)) ([a439d1c](https://github.com/authup/authup/commit/a439d1c4fee377c908805e790b538078a5de73cd))
* **deps:** bump mysql2 from 3.10.0 to 3.10.1 ([#2065](https://github.com/authup/authup/issues/2065)) ([a9c7d44](https://github.com/authup/authup/commit/a9c7d44c8f3d4119f763d97ab5b59318923565df))
* **deps:** bump mysql2 from 3.10.2 to 3.11.0 ([#2184](https://github.com/authup/authup/issues/2184)) ([c6ea31e](https://github.com/authup/authup/commit/c6ea31e7be3de6c51a2d929e529d855a164b4290))
* **deps:** bump mysql2 from 3.11.0 to 3.11.3 ([#2328](https://github.com/authup/authup/issues/2328)) ([c710f04](https://github.com/authup/authup/commit/c710f04583df4b91c6ddfad3c62e531deaf9df94))
* **deps:** bump nodemailer and @types/nodemailer ([#2344](https://github.com/authup/authup/issues/2344)) ([6dd1adb](https://github.com/authup/authup/commit/6dd1adba8e87f857636eaeeab40012a4b501a6b2))
* **deps:** bump pg from 8.12.0 to 8.13.0 ([#2340](https://github.com/authup/authup/issues/2340)) ([997a0af](https://github.com/authup/authup/commit/997a0afae7624711b53ecb8e64354c5fdb6c35b6))
* **deps:** bump typeorm-extension from 3.6.0 to 3.6.1 ([#2219](https://github.com/authup/authup/issues/2219)) ([381e722](https://github.com/authup/authup/commit/381e72221a1099fcf19e7c41b5840e1bd212f903))
* **deps:** bump validup from 0.1.5 to 0.1.6 ([#2275](https://github.com/authup/authup/issues/2275)) ([8aac82f](https://github.com/authup/authup/commit/8aac82f8edcc955046ea42f410c937686390911d))
* **deps:** bump winston from 3.13.0 to 3.14.1 ([#2213](https://github.com/authup/authup/issues/2213)) ([c0a1120](https://github.com/authup/authup/commit/c0a112014f3b583c5a58bc8cfd9df8002ed8577a))
* **deps:** bump winston from 3.14.1 to 3.14.2 ([#2224](https://github.com/authup/authup/issues/2224)) ([6110ad2](https://github.com/authup/authup/commit/6110ad2185ce314da8f8a7c0e826e8c8811a755d))
* enforce uniqueness for all database types ([48cd4a7](https://github.com/authup/authup/commit/48cd4a70b62993ee99864aa68babbc29eacfa0a1))
* fallback to authorization header in token introspect endpoint handler ([4d08cc5](https://github.com/authup/authup/commit/4d08cc57c038cd5fccf5af482911f6b29ebffb52))
* rate-limit middleware & fix permission db provider ([66e43f3](https://github.com/authup/authup/commit/66e43f39d45cd1f6e0139d00bf9d16984c2b2b5a))
* remove permission-item aggregate fn helper ([66a1d92](https://github.com/authup/authup/commit/66a1d92fea12805e7fbb3dc386bf069e90fbeb94))
* renamed helper buildPolicyDataForRequest ([6810bc3](https://github.com/authup/authup/commit/6810bc3a65947e614be23ca0d68fd8daaabf1243))
* route access in page components ([1648b1d](https://github.com/authup/authup/commit/1648b1d7cb44933f742d8ad450d1fadbd9e4bab9))

## [1.0.0-beta.19](https://github.com/authup/authup/compare/v1.0.0-beta.18...v1.0.0-beta.19) (2024-06-30)


### Features

* add http api client for policy entity ([bee1f3a](https://github.com/authup/authup/commit/bee1f3a9d0acbf600f4f1b1f6b7dd89a3d9288fa))
* add policy (event context, domain type, subscriber, ...) ([42fbbb3](https://github.com/authup/authup/commit/42fbbb30211db0ad867a290d7571f2bcdd2118e6))
* reworked ability management and access ([#2102](https://github.com/authup/authup/issues/2102)) ([b3dc45c](https://github.com/authup/authup/commit/b3dc45c2a1d0cd403e8ab545bd87ce4e49738758))
* validate req id param + adjusted role repository ([#2109](https://github.com/authup/authup/issues/2109)) ([a05f1ad](https://github.com/authup/authup/commit/a05f1ad81b10f2b59b99d3e0b1d9a659a16fda6c))


### Bug Fixes

* cookie access in vue plugin & allow read on common attributes (realm/identity-provider) ([1cbb1a7](https://github.com/authup/authup/commit/1cbb1a7a08c1dce5aa7f7c60f776117e45dfdddc))
* **deps:** bump better-sqlite3 from 11.0.0 to 11.1.1 ([#2104](https://github.com/authup/authup/issues/2104)) ([6df6aee](https://github.com/authup/authup/commit/6df6aeef481a21d338d7e2e751e8864b08096229))
* **deps:** bump jose from 5.4.0 to 5.4.1 ([#2073](https://github.com/authup/authup/issues/2073)) ([ab4498a](https://github.com/authup/authup/commit/ab4498a26c29b7c9824a4c120770e5faea721da3))
* **deps:** bump jose from 5.4.1 to 5.6.2 ([#2103](https://github.com/authup/authup/issues/2103)) ([e60dd06](https://github.com/authup/authup/commit/e60dd06aadac1fc945a6f984950b71910cdcdb61))
* **deps:** bump nuxt to v3.12.2 ([86e9be4](https://github.com/authup/authup/commit/86e9be4d77128680cca58cb25be94f49ba0b9a7a))
* remove console.log statement ([8ffda96](https://github.com/authup/authup/commit/8ffda96a625ec810fcea2190de2a06cfd00e1000))


### Reverts

* "chore: remove release-please plugin" ([1716712](https://github.com/authup/authup/commit/171671273e5237b3e08c797ae1738cb67861f3bb))

## [1.0.0-beta.18](https://github.com/authup/authup/compare/v1.0.0-beta.18...v1.0.0-beta.18) (2024-06-24)


### Features

* add client_id column to permission entity ([47d2d63](https://github.com/authup/authup/commit/47d2d636707e910cd62485e368decabda2d5467c))
* add realm_id property to policy-attribute entity ([09ff4de](https://github.com/authup/authup/commit/09ff4ded550540e2a22838c4b19711df0bc2539e))
* allow {client,robot,user}-authentication via id or name ([2c06e42](https://github.com/authup/authup/commit/2c06e42c0b835e135af3c285ad4ac5f8a34a6421))
* allow defining custom policies ([#2088](https://github.com/authup/authup/issues/2088)) ([45496cf](https://github.com/authup/authup/commit/45496cfac3a9300ac1cf7fa587105dcc808158fd))
* allow filtering permissions by built_in attribute ([2ad788a](https://github.com/authup/authup/commit/2ad788aaa53c7d9f9ab4f68351750f389cb38c8b))
* allow passing pinia instance to client-web-kit package ([e664b37](https://github.com/authup/authup/commit/e664b373eb1aca54cb5b4104d2a8c106e98e22ca))
* apply stricter linting rules ([#1611](https://github.com/authup/authup/issues/1611)) ([af0774d](https://github.com/authup/authup/commit/af0774d72a91d52f92b4d51c8391feca0f76f540))
* better & consistent naming for configuration options ([#1773](https://github.com/authup/authup/issues/1773)) ([a4f966e](https://github.com/authup/authup/commit/a4f966e223181966b6bf3f63edd34d864ff5d29d))
* better control of token verifier cache ([3a7210f](https://github.com/authup/authup/commit/3a7210fb3179b5fd48e792f7874fab6c981224d0))
* better naming for policy evaluator methods ([1801bb9](https://github.com/authup/authup/commit/1801bb940dd2893286fde3c5a1ac9b932e3fd4e5))
* bind default role to robot instead of individual permissions ([#1781](https://github.com/authup/authup/issues/1781)) ([bcc51d2](https://github.com/authup/authup/commit/bcc51d241a38541a2dcd1c83f9f149b37fde44d9))
* check composite unique constraints on resource creation for sqlite ([#1870](https://github.com/authup/authup/issues/1870)) ([d07fcb9](https://github.com/authup/authup/commit/d07fcb9e30cfe8429aad007adcb75bed14894eff))
* configurable name of default robot account ([#1771](https://github.com/authup/authup/issues/1771)) ([4ec7cdc](https://github.com/authup/authup/commit/4ec7cdc23a5deb5f6019558f592909e60a1fd95d))
* enable condition validation for permission-relation entities ([#1733](https://github.com/authup/authup/issues/1733)) ([bb96e9a](https://github.com/authup/authup/commit/bb96e9aa10d825191b79e5971701ba8135acba55))
* enable local/global permissions & unqiueness by name + realm_id ([#1985](https://github.com/authup/authup/issues/1985)) ([56b366a](https://github.com/authup/authup/commit/56b366af26b63e41c75080800e8c8cf638f2813b))
* enhance logger formatting ([85011d5](https://github.com/authup/authup/commit/85011d53d8f27f733d4f6ef46b99112473efa3ee))
* enhance use toast composable ([07fb700](https://github.com/authup/authup/commit/07fb700b6c774eaa0f626a6ebe9241591037e9fd))
* guarantee hashed robot vault secret is equal to db secret ([#1767](https://github.com/authup/authup/issues/1767)) ([9928256](https://github.com/authup/authup/commit/99282569585632659161eb2e1053e068f19129cd))
* identity-provider-{attribute,role,permission}-mapping ([#2058](https://github.com/authup/authup/issues/2058)) ([b5c5f15](https://github.com/authup/authup/commit/b5c5f15a22242152a3a573e7cbf8a01b9a719773))
* implement interaction between timeago and ilingo library ([5b44aaf](https://github.com/authup/authup/commit/5b44aaf7bb3133d8ace60cb84a4affd4ff1c85bf))
* implemented ilingo v4 with reactive form rules translations ([#1913](https://github.com/authup/authup/issues/1913)) ([75aaa16](https://github.com/authup/authup/commit/75aaa169a0ea1db0ea7543a8baca434ad4154634))
* improve errror handling ([#1951](https://github.com/authup/authup/issues/1951)) ([607585e](https://github.com/authup/authup/commit/607585ee733b42b3a2cccf8d2812dafd7299cda3))
* initial core-socket-kit implementation ([#1907](https://github.com/authup/authup/issues/1907)) ([a7e02b2](https://github.com/authup/authup/commit/a7e02b2394dc886df8ff17e9671ac1043f59f287))
* initial policy implementation ([#2038](https://github.com/authup/authup/issues/2038)) ([deeaffc](https://github.com/authup/authup/commit/deeaffcf0b4a72d9e1d6cf99dbf70d582b98c257))
* ldap identity provider ([#1721](https://github.com/authup/authup/issues/1721)) ([3cf6858](https://github.com/authup/authup/commit/3cf68587b8ed44c3dbbf745fcbec6166e615f85b))
* ldap identity-provider {user,role}-filter attribute ([#1743](https://github.com/authup/authup/issues/1743)) ([f36f70e](https://github.com/authup/authup/commit/f36f70e67fddbe7c37c8dff82075598757e39599))
* manage {user,robot,client}-basic-auth by configuration ([#1768](https://github.com/authup/authup/issues/1768)) ([2b66063](https://github.com/authup/authup/commit/2b66063ba24ef33dcfe6470801de1413c2f2aa04))
* migrated from vue-layout to vuecs ([387e1e9](https://github.com/authup/authup/commit/387e1e940c3db69e84ef507df987d1fb84ffe96c))
* migrated to bootstrap-vue-next v0.17 ([7d32617](https://github.com/authup/authup/commit/7d32617db8d78665e952eb0601996b740e9dd195))
* optimized pinia based store + renamed ability manager ([f309e99](https://github.com/authup/authup/commit/f309e99c93c73e5b5a217e207e706768106f9442))
* parse/check connection string fns ([4e497b0](https://github.com/authup/authup/commit/4e497b03b4940ce6d93129cb11c69599c1ccad22))
* prefix & reogranize components ([#1610](https://github.com/authup/authup/issues/1610)) ([0e4c6ee](https://github.com/authup/authup/commit/0e4c6eeacad42f5a3ca96e3172546e442480047b))
* reenable defining pinia option for web-kit installation ([ca62249](https://github.com/authup/authup/commit/ca622491a2e03330d0377f6ae236f62564d04737))
* refacotring of http controller request validation ([#2082](https://github.com/authup/authup/issues/2082)) ([6be6ff8](https://github.com/authup/authup/commit/6be6ff858db9527651f8abacabe99280ce9a2a08))
* refactor & simplify global cli ([#1603](https://github.com/authup/authup/issues/1603)) ([890456b](https://github.com/authup/authup/commit/890456bf7ffb85b80ed20f1a8bfa2e480b18a9e4))
* refactored configuration management ([#1598](https://github.com/authup/authup/issues/1598)) ([9ff87a4](https://github.com/authup/authup/commit/9ff87a4256b5b3af6b3f5e00de2942d68683ecaf))
* refactored domain entities properties and controllers ([#2075](https://github.com/authup/authup/issues/2075)) ([9a237d8](https://github.com/authup/authup/commit/9a237d8fa8b8cd7eabeecb534906510d31cd28b8))
* refactored domain event publishing + fixed cache invalidation ([#1928](https://github.com/authup/authup/issues/1928)) ([53f2fba](https://github.com/authup/authup/commit/53f2fbaeeb4190a48bb920bc4595fef27a4cf2d5))
* refactored ea-repo implementation + use ea-repo for policy entity ([abd9cdb](https://github.com/authup/authup/commit/abd9cdb529e1d6ebab315abc1f2d2eae60dd7339))
* refactored service singleton usage ([#1933](https://github.com/authup/authup/issues/1933)) ([cbf2f58](https://github.com/authup/authup/commit/cbf2f5836d5f3bf4cd26ab0add44e78222d54602))
* reimplemented store,http-client,... installation & usage ([#1986](https://github.com/authup/authup/issues/1986)) ([ca5fc93](https://github.com/authup/authup/commit/ca5fc9395628a2a2bf1ea9b81265346ae6c603a2))
* remove permission name regex restriction ([#1754](https://github.com/authup/authup/issues/1754)) ([c81a249](https://github.com/authup/authup/commit/c81a2499fe48cdbe258cac89d6084cb777ac27fc))
* remove socket-client implementation ([#1915](https://github.com/authup/authup/issues/1915)) ([28f1cce](https://github.com/authup/authup/commit/28f1cce4190de8c429cee1f785300aa2868abfcd))
* renamed group-policy to composite-policy ([42e9702](https://github.com/authup/authup/commit/42e9702419824e459cb3311ae0766d0871a2d92a))
* reorganized code ([#1945](https://github.com/authup/authup/issues/1945)) ([f5622d3](https://github.com/authup/authup/commit/f5622d3d75c83bdbb5e89ef82ae5ce2aa56416e6))
* restrictions for role,permission-assignemnts ([#2071](https://github.com/authup/authup/issues/2071)) ([c851f76](https://github.com/authup/authup/commit/c851f76777cf0018d55f62511536b5f73a080868))
* serialize/deserialize {user,role,identity-provider}-attribute values ([#1731](https://github.com/authup/authup/issues/1731)) ([2283cca](https://github.com/authup/authup/commit/2283cca200ced41305f430c6a73e954dfd89bbf5))
* simplified and enhanced ability-manager ([#1758](https://github.com/authup/authup/issues/1758)) ([641be51](https://github.com/authup/authup/commit/641be51163afedb296301f16e2ee127121e46796))
* simplified client socket manager interaction ([d31ccf5](https://github.com/authup/authup/commit/d31ccf5e3ca87c68f0edc52b7335ddf5ef73f39a))
* simplified role-,permission-,scope-form ([7b5cb4a](https://github.com/authup/authup/commit/7b5cb4af8420f50a2cb4b84f83fd5acd1d64f59d))
* simplified validation handling in login.vue component ([320e049](https://github.com/authup/authup/commit/320e0497572f5b30219e41cbd67523260b23b8fa))
* store email of identity-provider flow & optimized account creation ([df97c1a](https://github.com/authup/authup/commit/df97c1ad4cb0502bfbf16cdad34edc833ca522c7))
* translations for components ([#1914](https://github.com/authup/authup/issues/1914)) ([e713752](https://github.com/authup/authup/commit/e71375241c01b66626dced01021bc974d9166fa4))
* updated bootstrap-vue & refactored toast usage ([1b3ca45](https://github.com/authup/authup/commit/1b3ca45f0bc839c4dd29868c7b5ab1bfc186fcdb))
* use envix for environment variable interaction ([8d5a8fc](https://github.com/authup/authup/commit/8d5a8fc261cd34caea2a9d42222118cc54cef55f))
* use mysql2 driver package to support mysql v8 ([#1831](https://github.com/authup/authup/issues/1831)) ([d8fd28b](https://github.com/authup/authup/commit/d8fd28b9302bbf77ece1fb2837e2ada9510721cf))
* use rust bindings to speed up bcrypt and jsonwebtokens ([#1784](https://github.com/authup/authup/issues/1784)) ([3a1fcf3](https://github.com/authup/authup/commit/3a1fcf3705acce2564e4d3692e3161c6f1c5021d))
* validaiton severity implementation ([0e4d0a0](https://github.com/authup/authup/commit/0e4d0a0fd75847754a9b769121ef0f6703913cfa))


### Bug Fixes

* accessing domain api in entity delete component ([67b830e](https://github.com/authup/authup/commit/67b830ec228224445d5f6054cd6469557f765432))
* add explicit vnode typings for form components ([0248e40](https://github.com/authup/authup/commit/0248e407e1e36e90b073be560c8f5ec4fb134bd9))
* allow authentication but not authorization with basic auth in production ([f8c9ac1](https://github.com/authup/authup/commit/f8c9ac1b7359ef7f7c632dfa59728bd64c2be8ff))
* bump locter to v2 & reset lock file ([d129f14](https://github.com/authup/authup/commit/d129f14fcfbd4e20b07d15dd87691452f0941842))
* client repository naming ([d213faa](https://github.com/authup/authup/commit/d213faaf6bee4b01ff36d149ad1b58f43c87e15d))
* client web scope list view ([b76cffb](https://github.com/authup/authup/commit/b76cffbe7f600cea2ca426e89112cf2247e210d0))
* column names for sqlite uniqueness enforcement should be based on property name ([5de8c5f](https://github.com/authup/authup/commit/5de8c5f27592e4b106dac7afda602a3c9fb43dd1))
* define key for action of relational resource assignments ([a7c3872](https://github.com/authup/authup/commit/a7c3872f8e1ed44a0d02a8a0f4162d201942b514))
* **deps:** bump @hapic/oauth2 from 2.4.0 to 2.4.1 ([#1628](https://github.com/authup/authup/issues/1628)) ([e963096](https://github.com/authup/authup/commit/e963096552ff0fca2e9685d6d7712d0d6f5202a7))
* **deps:** bump @hapic/oauth2 from 2.4.1 to 2.4.2 ([#1835](https://github.com/authup/authup/issues/1835)) ([d870a11](https://github.com/authup/authup/commit/d870a117850b1c0ccb3fbc988e43478d1d1cb826))
* **deps:** bump @hapic/vault from 2.3.1 to 2.3.2 ([#1629](https://github.com/authup/authup/issues/1629)) ([d9d3c25](https://github.com/authup/authup/commit/d9d3c25e46df759a34dbd393f01e0a84e8dfc9b9))
* **deps:** bump @hapic/vault from 2.3.2 to 2.3.3 ([#1836](https://github.com/authup/authup/issues/1836)) ([a51ef81](https://github.com/authup/authup/commit/a51ef81ccc04175cef233f1ea3836d6a3bca1b4d))
* **deps:** bump @node-rs/bcrypt from 1.10.0 to 1.10.1 ([#1810](https://github.com/authup/authup/issues/1810)) ([234deb1](https://github.com/authup/authup/commit/234deb191e60310c320018a33a0ed6cc43de98d7))
* **deps:** bump @node-rs/bcrypt from 1.10.2 to 1.10.4 ([#1925](https://github.com/authup/authup/issues/1925)) ([600c8fc](https://github.com/authup/authup/commit/600c8fce8c71a87ba88fed9c17ea1c4e3abfaa8c))
* **deps:** bump @node-rs/jsonwebtoken from 0.5.0 to 0.5.1 ([#1790](https://github.com/authup/authup/issues/1790)) ([fd1ceef](https://github.com/authup/authup/commit/fd1ceef63e8311becd8a4ed84950c652294d5d60))
* **deps:** bump @node-rs/jsonwebtoken from 0.5.1 to 0.5.2 ([#1809](https://github.com/authup/authup/issues/1809)) ([139c925](https://github.com/authup/authup/commit/139c925a6f9f5b44a9990c9118ced4323baab68a))
* **deps:** bump @node-rs/jsonwebtoken from 0.5.4 to 0.5.6 ([#1927](https://github.com/authup/authup/issues/1927)) ([afe82f6](https://github.com/authup/authup/commit/afe82f6babe4e9854b91534bf34d38c7a8ee21cc))
* **deps:** bump @routup/** dependencies ([63869b5](https://github.com/authup/authup/commit/63869b530c2859d9a19bbd77b80acdd1351c1a91))
* **deps:** bump @routup/basic from 1.3.0 to 1.3.1 ([#1636](https://github.com/authup/authup/issues/1636)) ([0e3acb1](https://github.com/authup/authup/commit/0e3acb146a984e795e63c32149862a0de14af2eb))
* **deps:** bump @routup/basic from 1.3.1 to 1.3.2 ([#1865](https://github.com/authup/authup/issues/1865)) ([7c00221](https://github.com/authup/authup/commit/7c0022156a488e4f9f9bef6cf12aa6d4e042a451))
* **deps:** bump @routup/decorators from 3.3.0 to 3.3.1 ([#1637](https://github.com/authup/authup/issues/1637)) ([4ee0314](https://github.com/authup/authup/commit/4ee031486e156b1def4e8dd887ce502552505f94))
* **deps:** bump @routup/decorators from 3.3.1 to 3.3.2 ([#1873](https://github.com/authup/authup/issues/1873)) ([0fdff25](https://github.com/authup/authup/commit/0fdff25b8dcf32ea7472983ca3795425b8d64993))
* **deps:** bump @routup/swagger from 2.3.0 to 2.3.1 ([#1581](https://github.com/authup/authup/issues/1581)) ([67416c6](https://github.com/authup/authup/commit/67416c69fe0c8839a855dbed3965c6e9aed6d200))
* **deps:** bump @routup/swagger from 2.3.1 to 2.3.2 ([#1635](https://github.com/authup/authup/issues/1635)) ([f889e38](https://github.com/authup/authup/commit/f889e3869b3cd8ddfa6c7329339de42a91d170d1))
* **deps:** bump @routup/swagger from 2.3.2 to 2.3.3 ([#1644](https://github.com/authup/authup/issues/1644)) ([c3dfa71](https://github.com/authup/authup/commit/c3dfa71509677b2dc368a721de311be7061ebe18))
* **deps:** bump @routup/swagger from 2.3.3 to 2.3.4 ([#1675](https://github.com/authup/authup/issues/1675)) ([5fb5373](https://github.com/authup/authup/commit/5fb537330b8113622b50989cdc736cead9841644))
* **deps:** bump @routup/swagger from 2.3.4 to 2.3.5 ([#1745](https://github.com/authup/authup/issues/1745)) ([0c8b7ab](https://github.com/authup/authup/commit/0c8b7ab35fd94f922d846539477cce5a3732c0b2))
* **deps:** bump @routup/swagger from 2.3.5 to 2.3.6 ([#1875](https://github.com/authup/authup/issues/1875)) ([cf13487](https://github.com/authup/authup/commit/cf134873f7c450e83b865620fdd65bc729089e78))
* **deps:** bump @types/jsonwebtoken from 9.0.4 to 9.0.5 ([#1507](https://github.com/authup/authup/issues/1507)) ([598b9af](https://github.com/authup/authup/commit/598b9af61e739e74ace804941dc05f1cc79e6e14))
* **deps:** bump @types/jsonwebtoken from 9.0.5 to 9.0.6 ([#1777](https://github.com/authup/authup/issues/1777)) ([bec999f](https://github.com/authup/authup/commit/bec999fd1a17c1dea3578b0961e0937b51e4deca))
* **deps:** bump @types/nodemailer from 6.4.13 to 6.4.14 ([#1543](https://github.com/authup/authup/issues/1543)) ([b67c556](https://github.com/authup/authup/commit/b67c556bd5ef799d97456b67de5cfcb57ddeca1d))
* **deps:** bump @types/nodemailer from 6.4.14 to 6.4.15 ([#1946](https://github.com/authup/authup/issues/1946)) ([e3c9f7c](https://github.com/authup/authup/commit/e3c9f7ce5893c16ebe5e8aa3071cd09b93110a4b))
* **deps:** bump @vueuse/integrations from 10.10.0 to 10.11.0 ([#2061](https://github.com/authup/authup/issues/2061)) ([95fa23b](https://github.com/authup/authup/commit/95fa23b02d08539f7e1e83d9387c815c6d8e7c61))
* **deps:** bump @vueuse/integrations from 10.9.0 to 10.10.0 ([#2017](https://github.com/authup/authup/issues/2017)) ([0c618b3](https://github.com/authup/authup/commit/0c618b3139a8becb14e8a9fe3e4ae274818ec5b2))
* **deps:** bump better-sqlite3 from 10.0.0 to 11.0.0 ([#2030](https://github.com/authup/authup/issues/2030)) ([0b65564](https://github.com/authup/authup/commit/0b65564c53357061e3f333ed906c13092e2a4d70))
* **deps:** bump better-sqlite3 from 9.0.0 to 9.1.1 ([#1547](https://github.com/authup/authup/issues/1547)) ([48e4c2a](https://github.com/authup/authup/commit/48e4c2aeb820928547eaed089e1497795b4e40a3))
* **deps:** bump better-sqlite3 from 9.2.2 to 9.3.0 ([#1662](https://github.com/authup/authup/issues/1662)) ([a1e8763](https://github.com/authup/authup/commit/a1e876332081e36b0b16fe7859cec2ba3463c7ab))
* **deps:** bump better-sqlite3 from 9.3.0 to 9.4.1 ([#1717](https://github.com/authup/authup/issues/1717)) ([6c587cc](https://github.com/authup/authup/commit/6c587cc31ad8c8476b3612891ed850d56202bbdc))
* **deps:** bump better-sqlite3 from 9.4.1 to 9.4.3 ([#1760](https://github.com/authup/authup/issues/1760)) ([fdfd877](https://github.com/authup/authup/commit/fdfd877364d7f86223f44504fb177b44769abc25))
* **deps:** bump better-sqlite3 from 9.4.3 to 9.4.5 ([#1868](https://github.com/authup/authup/issues/1868)) ([941324f](https://github.com/authup/authup/commit/941324f9b3cc2bfde7f2af816b681b5412618cd7))
* **deps:** bump better-sqlite3 from 9.5.0 to 9.6.0 ([#1935](https://github.com/authup/authup/issues/1935)) ([e835eff](https://github.com/authup/authup/commit/e835eff9e5de0a919cbb7117d7f5ce8cdc686916))
* **deps:** bump better-sqlite3 from 9.6.0 to 10.0.0 ([#2000](https://github.com/authup/authup/issues/2000)) ([776509c](https://github.com/authup/authup/commit/776509c702854326b9a75d43699503019530d247))
* **deps:** bump destr from 2.0.2 to 2.0.3 ([#1753](https://github.com/authup/authup/issues/1753)) ([b99ae15](https://github.com/authup/authup/commit/b99ae159d6eaae12985eb90d9fe74dfacf3d2d61))
* **deps:** bump dotenv from 16.3.1 to 16.4.1 ([#1678](https://github.com/authup/authup/issues/1678)) ([ba5421c](https://github.com/authup/authup/commit/ba5421c0226ead1660fbe70e7d1c1a642b5892bd))
* **deps:** bump dotenv from 16.4.1 to 16.4.4 ([#1728](https://github.com/authup/authup/issues/1728)) ([0952c01](https://github.com/authup/authup/commit/0952c013e5b26efece6f59974a5e584f64f97032))
* **deps:** bump dotenv from 16.4.4 to 16.4.5 ([#1750](https://github.com/authup/authup/issues/1750)) ([e19c93d](https://github.com/authup/authup/commit/e19c93da9757f9bdc9f3b93706545f5906c55271))
* **deps:** bump envix from 1.2.0 to 1.3.0 ([#1714](https://github.com/authup/authup/issues/1714)) ([c922704](https://github.com/authup/authup/commit/c9227042f021ac062fa7eeb36030d5aa9eda40ec))
* **deps:** bump envix from 1.3.0 to 1.5.0 ([#1718](https://github.com/authup/authup/issues/1718)) ([68158fe](https://github.com/authup/authup/commit/68158fe5d41cc710da780b7d558d6990e88e8936))
* **deps:** bump hapic from 2.4.0 to 2.5.0 ([#1627](https://github.com/authup/authup/issues/1627)) ([4adea8e](https://github.com/authup/authup/commit/4adea8e84bb0188cac35be82bca77379f32db7cd))
* **deps:** bump hapic from 2.5.0 to 2.5.1 ([#1834](https://github.com/authup/authup/issues/1834)) ([4f815b1](https://github.com/authup/authup/commit/4f815b1894e3fa793e6553cf04c710790ac730f1))
* **deps:** bump jose from 4.15.4 to 5.0.1 ([#1476](https://github.com/authup/authup/issues/1476)) ([980f794](https://github.com/authup/authup/commit/980f794bfc6fb438bd23c66ff64731ce4ae158ac))
* **deps:** bump jose from 5.0.1 to 5.1.0 ([#1490](https://github.com/authup/authup/issues/1490)) ([7017e1c](https://github.com/authup/authup/commit/7017e1c8dd56264835ed3d36ce9347201045f9d4))
* **deps:** bump jose from 5.1.0 to 5.1.1 ([#1524](https://github.com/authup/authup/issues/1524)) ([d4d2221](https://github.com/authup/authup/commit/d4d2221bd1f08e5a4c3d7401117b686e80ba08b4))
* **deps:** bump jose from 5.1.3 to 5.2.0 ([#1593](https://github.com/authup/authup/issues/1593)) ([b29f72d](https://github.com/authup/authup/commit/b29f72d1d89c87befb8efd5bd611d2dd78e165cf))
* **deps:** bump jose from 5.2.0 to 5.2.2 ([#1720](https://github.com/authup/authup/issues/1720)) ([30a5d75](https://github.com/authup/authup/commit/30a5d75316bb314e228449216084e9732773b53f))
* **deps:** bump jose from 5.2.2 to 5.2.3 ([#1802](https://github.com/authup/authup/issues/1802)) ([a7cf915](https://github.com/authup/authup/commit/a7cf915cfe7d7a8256f6641680068839df3c081a))
* **deps:** bump jose from 5.2.3 to 5.2.4 ([#1879](https://github.com/authup/authup/issues/1879)) ([0348eed](https://github.com/authup/authup/commit/0348eed14090255b4a4b5526fbd830c20cf7c71d))
* **deps:** bump jose from 5.2.4 to 5.3.0 ([#1979](https://github.com/authup/authup/issues/1979)) ([231f1b6](https://github.com/authup/authup/commit/231f1b6dde1e9567b2586ff77ab05867c51d416e))
* **deps:** bump jose from 5.3.0 to 5.4.0 ([#2032](https://github.com/authup/authup/issues/2032)) ([64a9737](https://github.com/authup/authup/commit/64a9737b7317e9dfb04d8b542dad29e495306289))
* **deps:** bump locter from 1.2.3 to 1.3.0 ([#1632](https://github.com/authup/authup/issues/1632)) ([6c1ced2](https://github.com/authup/authup/commit/6c1ced2a309a3719970a837c07459511a9084e48))
* **deps:** bump locter from 2.0.2 to 2.1.0 ([#1855](https://github.com/authup/authup/issues/1855)) ([3628d76](https://github.com/authup/authup/commit/3628d76c0f5e7722bb6809cd8cab7228b1509850))
* **deps:** bump mysql2 from 3.9.3 to 3.9.4 ([#1883](https://github.com/authup/authup/issues/1883)) ([c5118a7](https://github.com/authup/authup/commit/c5118a75a3ab154b3acc30fd4dca938f64091cdf))
* **deps:** bump mysql2 from 3.9.5 to 3.9.6 ([#1905](https://github.com/authup/authup/issues/1905)) ([5d9cbd3](https://github.com/authup/authup/commit/5d9cbd3219a32cd09284be62265b73396a5325e8))
* **deps:** bump mysql2 from 3.9.7 to 3.10.0 ([#2026](https://github.com/authup/authup/issues/2026)) ([168b9a2](https://github.com/authup/authup/commit/168b9a2a5a32922738b872e700362f8c13800abf))
* **deps:** bump node-cron and @types/node-cron ([#1505](https://github.com/authup/authup/issues/1505)) ([9ab22c6](https://github.com/authup/authup/commit/9ab22c6a3c9d895b6115b6075d5fcbc1594020a9))
* **deps:** bump nodemailer from 6.9.11 to 6.9.12 ([#1806](https://github.com/authup/authup/issues/1806)) ([fe74227](https://github.com/authup/authup/commit/fe74227be3ae7327a9fb56e947d5c0ff16c6a831))
* **deps:** bump nodemailer from 6.9.12 to 6.9.13 ([#1830](https://github.com/authup/authup/issues/1830)) ([665d29c](https://github.com/authup/authup/commit/665d29c35312bcb956698316fcee1b63500301cf))
* **deps:** bump nodemailer from 6.9.7 to 6.9.8 ([#1607](https://github.com/authup/authup/issues/1607)) ([e44fcfa](https://github.com/authup/authup/commit/e44fcfa4ce2658d54cf32b781b1290c8fdc4731a))
* **deps:** bump nodemailer from 6.9.8 to 6.9.9 ([#1694](https://github.com/authup/authup/issues/1694)) ([544553d](https://github.com/authup/authup/commit/544553d72eb7e369f05b0a471e3c55733923b129))
* **deps:** bump nodemailer from 6.9.9 to 6.9.10 ([#1759](https://github.com/authup/authup/issues/1759)) ([da57ff5](https://github.com/authup/authup/commit/da57ff5ffe82c98eef4669a697376d0600e3d38b))
* **deps:** bump pathe from 1.1.1 to 1.1.2 ([#1639](https://github.com/authup/authup/issues/1639)) ([50f631b](https://github.com/authup/authup/commit/50f631b600a7d774f212b9a67883d5a5b139555c))
* **deps:** bump pg from 8.11.3 to 8.11.5 ([#1856](https://github.com/authup/authup/issues/1856)) ([8cb11c7](https://github.com/authup/authup/commit/8cb11c77c6857e62dffebe30f643e97f60cfe783))
* **deps:** bump pg from 8.11.5 to 8.12.0 ([#2036](https://github.com/authup/authup/issues/2036)) ([db4f668](https://github.com/authup/authup/commit/db4f6686cc8893e75cf9bba150ffd9238fc6801d))
* **deps:** bump reflect-metadata from 0.1.14 to 0.2.1 ([#1575](https://github.com/authup/authup/issues/1575)) ([96e97de](https://github.com/authup/authup/commit/96e97de2382323658b231ce4e5051e14762ed796))
* **deps:** bump reflect-metadata from 0.2.1 to 0.2.2 ([#1841](https://github.com/authup/authup/issues/1841)) ([ee73bf7](https://github.com/authup/authup/commit/ee73bf792bd64e34474ac7c9e61df9047f96da2c))
* **deps:** bump routup from 3.1.0 to 3.2.0 ([#1498](https://github.com/authup/authup/issues/1498)) ([698bd3e](https://github.com/authup/authup/commit/698bd3e317fa768b1dbe6ac8607f2632168c5ca2))
* **deps:** bump routup from 3.2.0 to 3.3.0 ([#1847](https://github.com/authup/authup/issues/1847)) ([3f80b81](https://github.com/authup/authup/commit/3f80b8167906085a4d4ecf7002867c10215dc45f))
* **deps:** bump smob from 1.4.1 to 1.5.0 ([#1843](https://github.com/authup/authup/issues/1843)) ([4741a8a](https://github.com/authup/authup/commit/4741a8a93ea069fe4fcb7ab897d789414e372d69))
* **deps:** bump typeorm from 0.3.17 to 0.3.19 ([#1613](https://github.com/authup/authup/issues/1613)) ([34aaa01](https://github.com/authup/authup/commit/34aaa01ba9c5e6a9849c827875130cc3692888d6))
* **deps:** bump typeorm from 0.3.19 to 0.3.20 ([#1677](https://github.com/authup/authup/issues/1677)) ([e929396](https://github.com/authup/authup/commit/e929396712c0618353aff39cae3043ab9f0e585b))
* **deps:** bump typeorm-extension from 3.2.0 to 3.3.0 ([#1642](https://github.com/authup/authup/issues/1642)) ([55ee6a5](https://github.com/authup/authup/commit/55ee6a5cd62f890ffdb294ec38dfc75c36ec5a64))
* **deps:** bump typeorm-extension from 3.3.0 to 3.4.0 ([#1674](https://github.com/authup/authup/issues/1674)) ([87ca11b](https://github.com/authup/authup/commit/87ca11b0dbd5fa474cda0a61efaff60f30aec047))
* **deps:** bump typeorm-extension from 3.4.0 to 3.5.0 ([#1724](https://github.com/authup/authup/issues/1724)) ([b95f0bc](https://github.com/authup/authup/commit/b95f0bcb1261f444429919f0108afced24551a51))
* **deps:** bump typeorm-extension from 3.5.0 to 3.5.1 ([#1884](https://github.com/authup/authup/issues/1884)) ([f349c80](https://github.com/authup/authup/commit/f349c80dbd6d3b143041407d3c51c174470ac3cb))
* **deps:** bump winston from 3.11.0 to 3.12.0 ([#1794](https://github.com/authup/authup/issues/1794)) ([ab2a496](https://github.com/authup/authup/commit/ab2a4966577a662a68aa7caff813bb16e8c46301))
* **deps:** bump winston from 3.12.0 to 3.13.0 ([#1833](https://github.com/authup/authup/issues/1833)) ([7c9766c](https://github.com/authup/authup/commit/7c9766cef39343dff6276774166fef512333b62f))
* **deps:** bump zod from 3.22.4 to 3.22.5 ([#1912](https://github.com/authup/authup/issues/1912)) ([366b48e](https://github.com/authup/authup/commit/366b48e952f10b98ffe4f4885bf0b03bba185884))
* **deps:** bump zod from 3.23.0 to 3.23.7 ([#1958](https://github.com/authup/authup/issues/1958)) ([0cf64ca](https://github.com/authup/authup/commit/0cf64ca8f9a63e253e32c011c050e5c45b260f88))
* **deps:** bump zod from 3.23.7 to 3.23.8 ([#1962](https://github.com/authup/authup/issues/1962)) ([25f63cb](https://github.com/authup/authup/commit/25f63cb29e9bcd1f3e5a8eb0cfdd27f95f4912fc))
* docker entrypoint ([12b15e4](https://github.com/authup/authup/commit/12b15e4d89c42fc86f13e3804765c1d674f15e7f))
* don't bundle pinia in client-web-kit dist ([ba12cef](https://github.com/authup/authup/commit/ba12cef41dbe89c50572573a8422e13c6ad061fe))
* encforcing entity unique constraints on create/update operation ([a9680df](https://github.com/authup/authup/commit/a9680df90c7f24bc463051068f8afba3493c36b7))
* import utils form kit package ([15465b3](https://github.com/authup/authup/commit/15465b3a766cf66a9a5614aac181a307f1794025))
* keys in build config fn ([b8deb00](https://github.com/authup/authup/commit/b8deb0017b3b94c8bcf81402b60e077c5622c2ce))
* ldap identity-provider login flow + added idp ldap test suite ([bc78964](https://github.com/authup/authup/commit/bc7896472d4840a9197ef716ead1c4344c2f1679))
* log any server error with cause ([ba40d14](https://github.com/authup/authup/commit/ba40d141340a3a4bcab2e48002f4be1aa147cfc2))
* maxAge assignment of refresh- & access-token ([5f112a0](https://github.com/authup/authup/commit/5f112a001f484cc81b2af9ccc928791829777efd))
* minor changes to include package as release-candidate ([7b2da27](https://github.com/authup/authup/commit/7b2da274054c9ee2f722771739654ccc54c2001d))
* minor cleanup for jwt sign/verify & remove unnecessary dependencies ([8ca8600](https://github.com/authup/authup/commit/8ca8600b9ebf635b6cacd30ce246a640ed507c25))
* minor enhancement for vue installer ([166b912](https://github.com/authup/authup/commit/166b9121041c3cb2968475c92a0057c0a04022ad))
* minor optimization for client-manager ([e5dbf87](https://github.com/authup/authup/commit/e5dbf87cff294bc7562306a2fc4fe430391fbbf2))
* minor type enhancement for layout navigation class ([fd3b168](https://github.com/authup/authup/commit/fd3b1686acc38f42873070b80a3d9c0048207604))
* only log non 400/500 status code in dev and test env ([cff84e0](https://github.com/authup/authup/commit/cff84e0cc1900d827d3df5a80002851aa2a6a7f6))
* package name of plugin packages ([2c8a5ca](https://github.com/authup/authup/commit/2c8a5cab37b9483af57f94151e9a43b9d4decb10))
* paring of server core options ([ac5709f](https://github.com/authup/authup/commit/ac5709ffa867db28b4fdea0ebd0aef5d8a55c9f9))
* permission restriction in identity-provider routes ([18077d3](https://github.com/authup/authup/commit/18077d3c7684ec600da2d1b43fac0d1785d9def2))
* realm target in policy attribute entity ([03c5ec1](https://github.com/authup/authup/commit/03c5ec1a9b78d2ce918a0f4cac0619a26c544b0f))
* relational resource componentns slot rendering ([b28de46](https://github.com/authup/authup/commit/b28de468f87a73b5402ee113f5a3caa11283bf5e))
* remove env.ts~ ([e2d68df](https://github.com/authup/authup/commit/e2d68dfee5238f6a9311ad6adab8d0796fd42960))
* remove nuxt module for loading configuration file ([3ad5f8c](https://github.com/authup/authup/commit/3ad5f8ca00ecbefb79ba41ea0784e6a36e38492a))
* remove osbolete translatorLocale component property ([4ef5be9](https://github.com/authup/authup/commit/4ef5be998f7799c6daff4e1426352591d39ca521))
* remove proxy sub-module ([d52cd63](https://github.com/authup/authup/commit/d52cd63864ab32a3035ba803487de413ccad3df7))
* remove unnecessary pinia option parameter ([e2b9124](https://github.com/authup/authup/commit/e2b9124768c1077a816c47a93a3cb2b5843ff991))
* robot integrity http handler ([ba5e08e](https://github.com/authup/authup/commit/ba5e08e5aa725760b37033f2fdac0bf97ddcef5a))
* setting publicURL to swagger http middleware ([d5eabbd](https://github.com/authup/authup/commit/d5eabbd2c0fbf020ed0dd7c698e7be59f395feff))
* stricter implementation of ldap resolveDn fn ([135e66b](https://github.com/authup/authup/commit/135e66b6fecbbd312f23b9e337c95e7d60c1b169))
* throwing error on token decoding issue ([1617abe](https://github.com/authup/authup/commit/1617abe754d0dec9ad93867ffa0271a33f7c05dd))
* throwing token error ([35663eb](https://github.com/authup/authup/commit/35663eb994ee18980298b173afb31c2983a9c91d))
* typings in translator + updated vuelidate ([0e1a8e8](https://github.com/authup/authup/commit/0e1a8e8e0418324db43dc0e437c8b69af253f8bb))
* unset cookie for domain in production ([112031b](https://github.com/authup/authup/commit/112031bbb6acade41e1cb1d64f1a67a5f14f67ec))
* use consts for custom vuelidate rules ([4f1bb7c](https://github.com/authup/authup/commit/4f1bb7c3181827cd5c564cac8c5021e6f252e838))
* use read-int instead of read-number ([cb01c5e](https://github.com/authup/authup/commit/cb01c5e1fe59008fcd792f04ce581ec10254538d))
* use store access in page components ([8d75d0d](https://github.com/authup/authup/commit/8d75d0dca0614e099abf3ff6febd532b694c7643))
* using useCookie composable in kit plugin configuration ([e718bef](https://github.com/authup/authup/commit/e718befc373606a3981059c749e4b6d1fa7fb70b))
* version range in peer dependency section for internal packages ([ef95901](https://github.com/authup/authup/commit/ef9590163463f1cc8c230f12d315ecc44b9c3454))
* zod construct for attribute built-in policy ([2e964ec](https://github.com/authup/authup/commit/2e964ecaf859dfdf2565fc1be08c88739121b00b))


### Reverts

* "chore: remove node-workspace plugin" ([a890d63](https://github.com/authup/authup/commit/a890d6310b60d9c5777a93d6f2e5b3b7c5146986))

## [1.0.0-beta.18](https://github.com/authup/authup/compare/v1.0.0-beta.17...v1.0.0-beta.18) (2024-06-23)


### Features

* allow defining custom policies ([#2088](https://github.com/authup/authup/issues/2088)) ([45496cf](https://github.com/authup/authup/commit/45496cfac3a9300ac1cf7fa587105dcc808158fd))

## [1.0.0-beta.17](https://github.com/authup/authup/compare/v1.0.0-beta.17...v1.0.0-beta.17) (2024-06-23)


### Features

* add client_id column to permission entity ([47d2d63](https://github.com/authup/authup/commit/47d2d636707e910cd62485e368decabda2d5467c))
* add realm_id property to policy-attribute entity ([09ff4de](https://github.com/authup/authup/commit/09ff4ded550540e2a22838c4b19711df0bc2539e))
* allow {client,robot,user}-authentication via id or name ([2c06e42](https://github.com/authup/authup/commit/2c06e42c0b835e135af3c285ad4ac5f8a34a6421))
* allow filtering permissions by built_in attribute ([2ad788a](https://github.com/authup/authup/commit/2ad788aaa53c7d9f9ab4f68351750f389cb38c8b))
* allow passing pinia instance to client-web-kit package ([e664b37](https://github.com/authup/authup/commit/e664b373eb1aca54cb5b4104d2a8c106e98e22ca))
* apply stricter linting rules ([#1611](https://github.com/authup/authup/issues/1611)) ([af0774d](https://github.com/authup/authup/commit/af0774d72a91d52f92b4d51c8391feca0f76f540))
* better & consistent naming for configuration options ([#1773](https://github.com/authup/authup/issues/1773)) ([a4f966e](https://github.com/authup/authup/commit/a4f966e223181966b6bf3f63edd34d864ff5d29d))
* better control of token verifier cache ([3a7210f](https://github.com/authup/authup/commit/3a7210fb3179b5fd48e792f7874fab6c981224d0))
* better naming for policy evaluator methods ([1801bb9](https://github.com/authup/authup/commit/1801bb940dd2893286fde3c5a1ac9b932e3fd4e5))
* bind default role to robot instead of individual permissions ([#1781](https://github.com/authup/authup/issues/1781)) ([bcc51d2](https://github.com/authup/authup/commit/bcc51d241a38541a2dcd1c83f9f149b37fde44d9))
* check composite unique constraints on resource creation for sqlite ([#1870](https://github.com/authup/authup/issues/1870)) ([d07fcb9](https://github.com/authup/authup/commit/d07fcb9e30cfe8429aad007adcb75bed14894eff))
* configurable name of default robot account ([#1771](https://github.com/authup/authup/issues/1771)) ([4ec7cdc](https://github.com/authup/authup/commit/4ec7cdc23a5deb5f6019558f592909e60a1fd95d))
* enable condition validation for permission-relation entities ([#1733](https://github.com/authup/authup/issues/1733)) ([bb96e9a](https://github.com/authup/authup/commit/bb96e9aa10d825191b79e5971701ba8135acba55))
* enable local/global permissions & unqiueness by name + realm_id ([#1985](https://github.com/authup/authup/issues/1985)) ([56b366a](https://github.com/authup/authup/commit/56b366af26b63e41c75080800e8c8cf638f2813b))
* enhance logger formatting ([85011d5](https://github.com/authup/authup/commit/85011d53d8f27f733d4f6ef46b99112473efa3ee))
* enhance use toast composable ([07fb700](https://github.com/authup/authup/commit/07fb700b6c774eaa0f626a6ebe9241591037e9fd))
* guarantee hashed robot vault secret is equal to db secret ([#1767](https://github.com/authup/authup/issues/1767)) ([9928256](https://github.com/authup/authup/commit/99282569585632659161eb2e1053e068f19129cd))
* identity-provider-{attribute,role,permission}-mapping ([#2058](https://github.com/authup/authup/issues/2058)) ([b5c5f15](https://github.com/authup/authup/commit/b5c5f15a22242152a3a573e7cbf8a01b9a719773))
* implement interaction between timeago and ilingo library ([5b44aaf](https://github.com/authup/authup/commit/5b44aaf7bb3133d8ace60cb84a4affd4ff1c85bf))
* implemented ilingo v4 with reactive form rules translations ([#1913](https://github.com/authup/authup/issues/1913)) ([75aaa16](https://github.com/authup/authup/commit/75aaa169a0ea1db0ea7543a8baca434ad4154634))
* improve errror handling ([#1951](https://github.com/authup/authup/issues/1951)) ([607585e](https://github.com/authup/authup/commit/607585ee733b42b3a2cccf8d2812dafd7299cda3))
* initial core-socket-kit implementation ([#1907](https://github.com/authup/authup/issues/1907)) ([a7e02b2](https://github.com/authup/authup/commit/a7e02b2394dc886df8ff17e9671ac1043f59f287))
* initial policy implementation ([#2038](https://github.com/authup/authup/issues/2038)) ([deeaffc](https://github.com/authup/authup/commit/deeaffcf0b4a72d9e1d6cf99dbf70d582b98c257))
* ldap identity provider ([#1721](https://github.com/authup/authup/issues/1721)) ([3cf6858](https://github.com/authup/authup/commit/3cf68587b8ed44c3dbbf745fcbec6166e615f85b))
* ldap identity-provider {user,role}-filter attribute ([#1743](https://github.com/authup/authup/issues/1743)) ([f36f70e](https://github.com/authup/authup/commit/f36f70e67fddbe7c37c8dff82075598757e39599))
* manage {user,robot,client}-basic-auth by configuration ([#1768](https://github.com/authup/authup/issues/1768)) ([2b66063](https://github.com/authup/authup/commit/2b66063ba24ef33dcfe6470801de1413c2f2aa04))
* migrated from vue-layout to vuecs ([387e1e9](https://github.com/authup/authup/commit/387e1e940c3db69e84ef507df987d1fb84ffe96c))
* migrated to bootstrap-vue-next v0.17 ([7d32617](https://github.com/authup/authup/commit/7d32617db8d78665e952eb0601996b740e9dd195))
* optimized pinia based store + renamed ability manager ([f309e99](https://github.com/authup/authup/commit/f309e99c93c73e5b5a217e207e706768106f9442))
* parse/check connection string fns ([4e497b0](https://github.com/authup/authup/commit/4e497b03b4940ce6d93129cb11c69599c1ccad22))
* prefix & reogranize components ([#1610](https://github.com/authup/authup/issues/1610)) ([0e4c6ee](https://github.com/authup/authup/commit/0e4c6eeacad42f5a3ca96e3172546e442480047b))
* reenable defining pinia option for web-kit installation ([ca62249](https://github.com/authup/authup/commit/ca622491a2e03330d0377f6ae236f62564d04737))
* refacotring of http controller request validation ([#2082](https://github.com/authup/authup/issues/2082)) ([6be6ff8](https://github.com/authup/authup/commit/6be6ff858db9527651f8abacabe99280ce9a2a08))
* refactor & simplify global cli ([#1603](https://github.com/authup/authup/issues/1603)) ([890456b](https://github.com/authup/authup/commit/890456bf7ffb85b80ed20f1a8bfa2e480b18a9e4))
* refactored configuration management ([#1598](https://github.com/authup/authup/issues/1598)) ([9ff87a4](https://github.com/authup/authup/commit/9ff87a4256b5b3af6b3f5e00de2942d68683ecaf))
* refactored domain entities properties and controllers ([#2075](https://github.com/authup/authup/issues/2075)) ([9a237d8](https://github.com/authup/authup/commit/9a237d8fa8b8cd7eabeecb534906510d31cd28b8))
* refactored domain event publishing + fixed cache invalidation ([#1928](https://github.com/authup/authup/issues/1928)) ([53f2fba](https://github.com/authup/authup/commit/53f2fbaeeb4190a48bb920bc4595fef27a4cf2d5))
* refactored ea-repo implementation + use ea-repo for policy entity ([abd9cdb](https://github.com/authup/authup/commit/abd9cdb529e1d6ebab315abc1f2d2eae60dd7339))
* refactored service singleton usage ([#1933](https://github.com/authup/authup/issues/1933)) ([cbf2f58](https://github.com/authup/authup/commit/cbf2f5836d5f3bf4cd26ab0add44e78222d54602))
* reimplemented store,http-client,... installation & usage ([#1986](https://github.com/authup/authup/issues/1986)) ([ca5fc93](https://github.com/authup/authup/commit/ca5fc9395628a2a2bf1ea9b81265346ae6c603a2))
* remove permission name regex restriction ([#1754](https://github.com/authup/authup/issues/1754)) ([c81a249](https://github.com/authup/authup/commit/c81a2499fe48cdbe258cac89d6084cb777ac27fc))
* remove socket-client implementation ([#1915](https://github.com/authup/authup/issues/1915)) ([28f1cce](https://github.com/authup/authup/commit/28f1cce4190de8c429cee1f785300aa2868abfcd))
* renamed group-policy to composite-policy ([42e9702](https://github.com/authup/authup/commit/42e9702419824e459cb3311ae0766d0871a2d92a))
* reorganized code ([#1945](https://github.com/authup/authup/issues/1945)) ([f5622d3](https://github.com/authup/authup/commit/f5622d3d75c83bdbb5e89ef82ae5ce2aa56416e6))
* restrictions for role,permission-assignemnts ([#2071](https://github.com/authup/authup/issues/2071)) ([c851f76](https://github.com/authup/authup/commit/c851f76777cf0018d55f62511536b5f73a080868))
* serialize/deserialize {user,role,identity-provider}-attribute values ([#1731](https://github.com/authup/authup/issues/1731)) ([2283cca](https://github.com/authup/authup/commit/2283cca200ced41305f430c6a73e954dfd89bbf5))
* simplified and enhanced ability-manager ([#1758](https://github.com/authup/authup/issues/1758)) ([641be51](https://github.com/authup/authup/commit/641be51163afedb296301f16e2ee127121e46796))
* simplified client socket manager interaction ([d31ccf5](https://github.com/authup/authup/commit/d31ccf5e3ca87c68f0edc52b7335ddf5ef73f39a))
* simplified role-,permission-,scope-form ([7b5cb4a](https://github.com/authup/authup/commit/7b5cb4af8420f50a2cb4b84f83fd5acd1d64f59d))
* simplified validation handling in login.vue component ([320e049](https://github.com/authup/authup/commit/320e0497572f5b30219e41cbd67523260b23b8fa))
* store email of identity-provider flow & optimized account creation ([df97c1a](https://github.com/authup/authup/commit/df97c1ad4cb0502bfbf16cdad34edc833ca522c7))
* translations for components ([#1914](https://github.com/authup/authup/issues/1914)) ([e713752](https://github.com/authup/authup/commit/e71375241c01b66626dced01021bc974d9166fa4))
* updated bootstrap-vue & refactored toast usage ([1b3ca45](https://github.com/authup/authup/commit/1b3ca45f0bc839c4dd29868c7b5ab1bfc186fcdb))
* use envix for environment variable interaction ([8d5a8fc](https://github.com/authup/authup/commit/8d5a8fc261cd34caea2a9d42222118cc54cef55f))
* use mysql2 driver package to support mysql v8 ([#1831](https://github.com/authup/authup/issues/1831)) ([d8fd28b](https://github.com/authup/authup/commit/d8fd28b9302bbf77ece1fb2837e2ada9510721cf))
* use rust bindings to speed up bcrypt and jsonwebtokens ([#1784](https://github.com/authup/authup/issues/1784)) ([3a1fcf3](https://github.com/authup/authup/commit/3a1fcf3705acce2564e4d3692e3161c6f1c5021d))
* validaiton severity implementation ([0e4d0a0](https://github.com/authup/authup/commit/0e4d0a0fd75847754a9b769121ef0f6703913cfa))


### Bug Fixes

* accessing domain api in entity delete component ([67b830e](https://github.com/authup/authup/commit/67b830ec228224445d5f6054cd6469557f765432))
* add explicit vnode typings for form components ([0248e40](https://github.com/authup/authup/commit/0248e407e1e36e90b073be560c8f5ec4fb134bd9))
* allow authentication but not authorization with basic auth in production ([f8c9ac1](https://github.com/authup/authup/commit/f8c9ac1b7359ef7f7c632dfa59728bd64c2be8ff))
* bump locter to v2 & reset lock file ([d129f14](https://github.com/authup/authup/commit/d129f14fcfbd4e20b07d15dd87691452f0941842))
* client repository naming ([d213faa](https://github.com/authup/authup/commit/d213faaf6bee4b01ff36d149ad1b58f43c87e15d))
* client web scope list view ([b76cffb](https://github.com/authup/authup/commit/b76cffbe7f600cea2ca426e89112cf2247e210d0))
* column names for sqlite uniqueness enforcement should be based on property name ([5de8c5f](https://github.com/authup/authup/commit/5de8c5f27592e4b106dac7afda602a3c9fb43dd1))
* define key for action of relational resource assignments ([a7c3872](https://github.com/authup/authup/commit/a7c3872f8e1ed44a0d02a8a0f4162d201942b514))
* **deps:** bump @hapic/oauth2 from 2.4.0 to 2.4.1 ([#1628](https://github.com/authup/authup/issues/1628)) ([e963096](https://github.com/authup/authup/commit/e963096552ff0fca2e9685d6d7712d0d6f5202a7))
* **deps:** bump @hapic/oauth2 from 2.4.1 to 2.4.2 ([#1835](https://github.com/authup/authup/issues/1835)) ([d870a11](https://github.com/authup/authup/commit/d870a117850b1c0ccb3fbc988e43478d1d1cb826))
* **deps:** bump @hapic/vault from 2.3.1 to 2.3.2 ([#1629](https://github.com/authup/authup/issues/1629)) ([d9d3c25](https://github.com/authup/authup/commit/d9d3c25e46df759a34dbd393f01e0a84e8dfc9b9))
* **deps:** bump @hapic/vault from 2.3.2 to 2.3.3 ([#1836](https://github.com/authup/authup/issues/1836)) ([a51ef81](https://github.com/authup/authup/commit/a51ef81ccc04175cef233f1ea3836d6a3bca1b4d))
* **deps:** bump @node-rs/bcrypt from 1.10.0 to 1.10.1 ([#1810](https://github.com/authup/authup/issues/1810)) ([234deb1](https://github.com/authup/authup/commit/234deb191e60310c320018a33a0ed6cc43de98d7))
* **deps:** bump @node-rs/bcrypt from 1.10.2 to 1.10.4 ([#1925](https://github.com/authup/authup/issues/1925)) ([600c8fc](https://github.com/authup/authup/commit/600c8fce8c71a87ba88fed9c17ea1c4e3abfaa8c))
* **deps:** bump @node-rs/jsonwebtoken from 0.5.0 to 0.5.1 ([#1790](https://github.com/authup/authup/issues/1790)) ([fd1ceef](https://github.com/authup/authup/commit/fd1ceef63e8311becd8a4ed84950c652294d5d60))
* **deps:** bump @node-rs/jsonwebtoken from 0.5.1 to 0.5.2 ([#1809](https://github.com/authup/authup/issues/1809)) ([139c925](https://github.com/authup/authup/commit/139c925a6f9f5b44a9990c9118ced4323baab68a))
* **deps:** bump @node-rs/jsonwebtoken from 0.5.4 to 0.5.6 ([#1927](https://github.com/authup/authup/issues/1927)) ([afe82f6](https://github.com/authup/authup/commit/afe82f6babe4e9854b91534bf34d38c7a8ee21cc))
* **deps:** bump @routup/** dependencies ([63869b5](https://github.com/authup/authup/commit/63869b530c2859d9a19bbd77b80acdd1351c1a91))
* **deps:** bump @routup/basic from 1.3.0 to 1.3.1 ([#1636](https://github.com/authup/authup/issues/1636)) ([0e3acb1](https://github.com/authup/authup/commit/0e3acb146a984e795e63c32149862a0de14af2eb))
* **deps:** bump @routup/basic from 1.3.1 to 1.3.2 ([#1865](https://github.com/authup/authup/issues/1865)) ([7c00221](https://github.com/authup/authup/commit/7c0022156a488e4f9f9bef6cf12aa6d4e042a451))
* **deps:** bump @routup/decorators from 3.3.0 to 3.3.1 ([#1637](https://github.com/authup/authup/issues/1637)) ([4ee0314](https://github.com/authup/authup/commit/4ee031486e156b1def4e8dd887ce502552505f94))
* **deps:** bump @routup/decorators from 3.3.1 to 3.3.2 ([#1873](https://github.com/authup/authup/issues/1873)) ([0fdff25](https://github.com/authup/authup/commit/0fdff25b8dcf32ea7472983ca3795425b8d64993))
* **deps:** bump @routup/swagger from 2.3.0 to 2.3.1 ([#1581](https://github.com/authup/authup/issues/1581)) ([67416c6](https://github.com/authup/authup/commit/67416c69fe0c8839a855dbed3965c6e9aed6d200))
* **deps:** bump @routup/swagger from 2.3.1 to 2.3.2 ([#1635](https://github.com/authup/authup/issues/1635)) ([f889e38](https://github.com/authup/authup/commit/f889e3869b3cd8ddfa6c7329339de42a91d170d1))
* **deps:** bump @routup/swagger from 2.3.2 to 2.3.3 ([#1644](https://github.com/authup/authup/issues/1644)) ([c3dfa71](https://github.com/authup/authup/commit/c3dfa71509677b2dc368a721de311be7061ebe18))
* **deps:** bump @routup/swagger from 2.3.3 to 2.3.4 ([#1675](https://github.com/authup/authup/issues/1675)) ([5fb5373](https://github.com/authup/authup/commit/5fb537330b8113622b50989cdc736cead9841644))
* **deps:** bump @routup/swagger from 2.3.4 to 2.3.5 ([#1745](https://github.com/authup/authup/issues/1745)) ([0c8b7ab](https://github.com/authup/authup/commit/0c8b7ab35fd94f922d846539477cce5a3732c0b2))
* **deps:** bump @routup/swagger from 2.3.5 to 2.3.6 ([#1875](https://github.com/authup/authup/issues/1875)) ([cf13487](https://github.com/authup/authup/commit/cf134873f7c450e83b865620fdd65bc729089e78))
* **deps:** bump @types/jsonwebtoken from 9.0.4 to 9.0.5 ([#1507](https://github.com/authup/authup/issues/1507)) ([598b9af](https://github.com/authup/authup/commit/598b9af61e739e74ace804941dc05f1cc79e6e14))
* **deps:** bump @types/jsonwebtoken from 9.0.5 to 9.0.6 ([#1777](https://github.com/authup/authup/issues/1777)) ([bec999f](https://github.com/authup/authup/commit/bec999fd1a17c1dea3578b0961e0937b51e4deca))
* **deps:** bump @types/nodemailer from 6.4.13 to 6.4.14 ([#1543](https://github.com/authup/authup/issues/1543)) ([b67c556](https://github.com/authup/authup/commit/b67c556bd5ef799d97456b67de5cfcb57ddeca1d))
* **deps:** bump @types/nodemailer from 6.4.14 to 6.4.15 ([#1946](https://github.com/authup/authup/issues/1946)) ([e3c9f7c](https://github.com/authup/authup/commit/e3c9f7ce5893c16ebe5e8aa3071cd09b93110a4b))
* **deps:** bump @vueuse/integrations from 10.10.0 to 10.11.0 ([#2061](https://github.com/authup/authup/issues/2061)) ([95fa23b](https://github.com/authup/authup/commit/95fa23b02d08539f7e1e83d9387c815c6d8e7c61))
* **deps:** bump @vueuse/integrations from 10.9.0 to 10.10.0 ([#2017](https://github.com/authup/authup/issues/2017)) ([0c618b3](https://github.com/authup/authup/commit/0c618b3139a8becb14e8a9fe3e4ae274818ec5b2))
* **deps:** bump better-sqlite3 from 10.0.0 to 11.0.0 ([#2030](https://github.com/authup/authup/issues/2030)) ([0b65564](https://github.com/authup/authup/commit/0b65564c53357061e3f333ed906c13092e2a4d70))
* **deps:** bump better-sqlite3 from 9.0.0 to 9.1.1 ([#1547](https://github.com/authup/authup/issues/1547)) ([48e4c2a](https://github.com/authup/authup/commit/48e4c2aeb820928547eaed089e1497795b4e40a3))
* **deps:** bump better-sqlite3 from 9.2.2 to 9.3.0 ([#1662](https://github.com/authup/authup/issues/1662)) ([a1e8763](https://github.com/authup/authup/commit/a1e876332081e36b0b16fe7859cec2ba3463c7ab))
* **deps:** bump better-sqlite3 from 9.3.0 to 9.4.1 ([#1717](https://github.com/authup/authup/issues/1717)) ([6c587cc](https://github.com/authup/authup/commit/6c587cc31ad8c8476b3612891ed850d56202bbdc))
* **deps:** bump better-sqlite3 from 9.4.1 to 9.4.3 ([#1760](https://github.com/authup/authup/issues/1760)) ([fdfd877](https://github.com/authup/authup/commit/fdfd877364d7f86223f44504fb177b44769abc25))
* **deps:** bump better-sqlite3 from 9.4.3 to 9.4.5 ([#1868](https://github.com/authup/authup/issues/1868)) ([941324f](https://github.com/authup/authup/commit/941324f9b3cc2bfde7f2af816b681b5412618cd7))
* **deps:** bump better-sqlite3 from 9.5.0 to 9.6.0 ([#1935](https://github.com/authup/authup/issues/1935)) ([e835eff](https://github.com/authup/authup/commit/e835eff9e5de0a919cbb7117d7f5ce8cdc686916))
* **deps:** bump better-sqlite3 from 9.6.0 to 10.0.0 ([#2000](https://github.com/authup/authup/issues/2000)) ([776509c](https://github.com/authup/authup/commit/776509c702854326b9a75d43699503019530d247))
* **deps:** bump destr from 2.0.2 to 2.0.3 ([#1753](https://github.com/authup/authup/issues/1753)) ([b99ae15](https://github.com/authup/authup/commit/b99ae159d6eaae12985eb90d9fe74dfacf3d2d61))
* **deps:** bump dotenv from 16.3.1 to 16.4.1 ([#1678](https://github.com/authup/authup/issues/1678)) ([ba5421c](https://github.com/authup/authup/commit/ba5421c0226ead1660fbe70e7d1c1a642b5892bd))
* **deps:** bump dotenv from 16.4.1 to 16.4.4 ([#1728](https://github.com/authup/authup/issues/1728)) ([0952c01](https://github.com/authup/authup/commit/0952c013e5b26efece6f59974a5e584f64f97032))
* **deps:** bump dotenv from 16.4.4 to 16.4.5 ([#1750](https://github.com/authup/authup/issues/1750)) ([e19c93d](https://github.com/authup/authup/commit/e19c93da9757f9bdc9f3b93706545f5906c55271))
* **deps:** bump envix from 1.2.0 to 1.3.0 ([#1714](https://github.com/authup/authup/issues/1714)) ([c922704](https://github.com/authup/authup/commit/c9227042f021ac062fa7eeb36030d5aa9eda40ec))
* **deps:** bump envix from 1.3.0 to 1.5.0 ([#1718](https://github.com/authup/authup/issues/1718)) ([68158fe](https://github.com/authup/authup/commit/68158fe5d41cc710da780b7d558d6990e88e8936))
* **deps:** bump hapic from 2.4.0 to 2.5.0 ([#1627](https://github.com/authup/authup/issues/1627)) ([4adea8e](https://github.com/authup/authup/commit/4adea8e84bb0188cac35be82bca77379f32db7cd))
* **deps:** bump hapic from 2.5.0 to 2.5.1 ([#1834](https://github.com/authup/authup/issues/1834)) ([4f815b1](https://github.com/authup/authup/commit/4f815b1894e3fa793e6553cf04c710790ac730f1))
* **deps:** bump jose from 4.15.4 to 5.0.1 ([#1476](https://github.com/authup/authup/issues/1476)) ([980f794](https://github.com/authup/authup/commit/980f794bfc6fb438bd23c66ff64731ce4ae158ac))
* **deps:** bump jose from 5.0.1 to 5.1.0 ([#1490](https://github.com/authup/authup/issues/1490)) ([7017e1c](https://github.com/authup/authup/commit/7017e1c8dd56264835ed3d36ce9347201045f9d4))
* **deps:** bump jose from 5.1.0 to 5.1.1 ([#1524](https://github.com/authup/authup/issues/1524)) ([d4d2221](https://github.com/authup/authup/commit/d4d2221bd1f08e5a4c3d7401117b686e80ba08b4))
* **deps:** bump jose from 5.1.3 to 5.2.0 ([#1593](https://github.com/authup/authup/issues/1593)) ([b29f72d](https://github.com/authup/authup/commit/b29f72d1d89c87befb8efd5bd611d2dd78e165cf))
* **deps:** bump jose from 5.2.0 to 5.2.2 ([#1720](https://github.com/authup/authup/issues/1720)) ([30a5d75](https://github.com/authup/authup/commit/30a5d75316bb314e228449216084e9732773b53f))
* **deps:** bump jose from 5.2.2 to 5.2.3 ([#1802](https://github.com/authup/authup/issues/1802)) ([a7cf915](https://github.com/authup/authup/commit/a7cf915cfe7d7a8256f6641680068839df3c081a))
* **deps:** bump jose from 5.2.3 to 5.2.4 ([#1879](https://github.com/authup/authup/issues/1879)) ([0348eed](https://github.com/authup/authup/commit/0348eed14090255b4a4b5526fbd830c20cf7c71d))
* **deps:** bump jose from 5.2.4 to 5.3.0 ([#1979](https://github.com/authup/authup/issues/1979)) ([231f1b6](https://github.com/authup/authup/commit/231f1b6dde1e9567b2586ff77ab05867c51d416e))
* **deps:** bump jose from 5.3.0 to 5.4.0 ([#2032](https://github.com/authup/authup/issues/2032)) ([64a9737](https://github.com/authup/authup/commit/64a9737b7317e9dfb04d8b542dad29e495306289))
* **deps:** bump locter from 1.2.3 to 1.3.0 ([#1632](https://github.com/authup/authup/issues/1632)) ([6c1ced2](https://github.com/authup/authup/commit/6c1ced2a309a3719970a837c07459511a9084e48))
* **deps:** bump locter from 2.0.2 to 2.1.0 ([#1855](https://github.com/authup/authup/issues/1855)) ([3628d76](https://github.com/authup/authup/commit/3628d76c0f5e7722bb6809cd8cab7228b1509850))
* **deps:** bump mysql2 from 3.9.3 to 3.9.4 ([#1883](https://github.com/authup/authup/issues/1883)) ([c5118a7](https://github.com/authup/authup/commit/c5118a75a3ab154b3acc30fd4dca938f64091cdf))
* **deps:** bump mysql2 from 3.9.5 to 3.9.6 ([#1905](https://github.com/authup/authup/issues/1905)) ([5d9cbd3](https://github.com/authup/authup/commit/5d9cbd3219a32cd09284be62265b73396a5325e8))
* **deps:** bump mysql2 from 3.9.7 to 3.10.0 ([#2026](https://github.com/authup/authup/issues/2026)) ([168b9a2](https://github.com/authup/authup/commit/168b9a2a5a32922738b872e700362f8c13800abf))
* **deps:** bump node-cron and @types/node-cron ([#1505](https://github.com/authup/authup/issues/1505)) ([9ab22c6](https://github.com/authup/authup/commit/9ab22c6a3c9d895b6115b6075d5fcbc1594020a9))
* **deps:** bump nodemailer from 6.9.11 to 6.9.12 ([#1806](https://github.com/authup/authup/issues/1806)) ([fe74227](https://github.com/authup/authup/commit/fe74227be3ae7327a9fb56e947d5c0ff16c6a831))
* **deps:** bump nodemailer from 6.9.12 to 6.9.13 ([#1830](https://github.com/authup/authup/issues/1830)) ([665d29c](https://github.com/authup/authup/commit/665d29c35312bcb956698316fcee1b63500301cf))
* **deps:** bump nodemailer from 6.9.7 to 6.9.8 ([#1607](https://github.com/authup/authup/issues/1607)) ([e44fcfa](https://github.com/authup/authup/commit/e44fcfa4ce2658d54cf32b781b1290c8fdc4731a))
* **deps:** bump nodemailer from 6.9.8 to 6.9.9 ([#1694](https://github.com/authup/authup/issues/1694)) ([544553d](https://github.com/authup/authup/commit/544553d72eb7e369f05b0a471e3c55733923b129))
* **deps:** bump nodemailer from 6.9.9 to 6.9.10 ([#1759](https://github.com/authup/authup/issues/1759)) ([da57ff5](https://github.com/authup/authup/commit/da57ff5ffe82c98eef4669a697376d0600e3d38b))
* **deps:** bump pathe from 1.1.1 to 1.1.2 ([#1639](https://github.com/authup/authup/issues/1639)) ([50f631b](https://github.com/authup/authup/commit/50f631b600a7d774f212b9a67883d5a5b139555c))
* **deps:** bump pg from 8.11.3 to 8.11.5 ([#1856](https://github.com/authup/authup/issues/1856)) ([8cb11c7](https://github.com/authup/authup/commit/8cb11c77c6857e62dffebe30f643e97f60cfe783))
* **deps:** bump pg from 8.11.5 to 8.12.0 ([#2036](https://github.com/authup/authup/issues/2036)) ([db4f668](https://github.com/authup/authup/commit/db4f6686cc8893e75cf9bba150ffd9238fc6801d))
* **deps:** bump reflect-metadata from 0.1.14 to 0.2.1 ([#1575](https://github.com/authup/authup/issues/1575)) ([96e97de](https://github.com/authup/authup/commit/96e97de2382323658b231ce4e5051e14762ed796))
* **deps:** bump reflect-metadata from 0.2.1 to 0.2.2 ([#1841](https://github.com/authup/authup/issues/1841)) ([ee73bf7](https://github.com/authup/authup/commit/ee73bf792bd64e34474ac7c9e61df9047f96da2c))
* **deps:** bump routup from 3.1.0 to 3.2.0 ([#1498](https://github.com/authup/authup/issues/1498)) ([698bd3e](https://github.com/authup/authup/commit/698bd3e317fa768b1dbe6ac8607f2632168c5ca2))
* **deps:** bump routup from 3.2.0 to 3.3.0 ([#1847](https://github.com/authup/authup/issues/1847)) ([3f80b81](https://github.com/authup/authup/commit/3f80b8167906085a4d4ecf7002867c10215dc45f))
* **deps:** bump smob from 1.4.1 to 1.5.0 ([#1843](https://github.com/authup/authup/issues/1843)) ([4741a8a](https://github.com/authup/authup/commit/4741a8a93ea069fe4fcb7ab897d789414e372d69))
* **deps:** bump typeorm from 0.3.17 to 0.3.19 ([#1613](https://github.com/authup/authup/issues/1613)) ([34aaa01](https://github.com/authup/authup/commit/34aaa01ba9c5e6a9849c827875130cc3692888d6))
* **deps:** bump typeorm from 0.3.19 to 0.3.20 ([#1677](https://github.com/authup/authup/issues/1677)) ([e929396](https://github.com/authup/authup/commit/e929396712c0618353aff39cae3043ab9f0e585b))
* **deps:** bump typeorm-extension from 3.2.0 to 3.3.0 ([#1642](https://github.com/authup/authup/issues/1642)) ([55ee6a5](https://github.com/authup/authup/commit/55ee6a5cd62f890ffdb294ec38dfc75c36ec5a64))
* **deps:** bump typeorm-extension from 3.3.0 to 3.4.0 ([#1674](https://github.com/authup/authup/issues/1674)) ([87ca11b](https://github.com/authup/authup/commit/87ca11b0dbd5fa474cda0a61efaff60f30aec047))
* **deps:** bump typeorm-extension from 3.4.0 to 3.5.0 ([#1724](https://github.com/authup/authup/issues/1724)) ([b95f0bc](https://github.com/authup/authup/commit/b95f0bcb1261f444429919f0108afced24551a51))
* **deps:** bump typeorm-extension from 3.5.0 to 3.5.1 ([#1884](https://github.com/authup/authup/issues/1884)) ([f349c80](https://github.com/authup/authup/commit/f349c80dbd6d3b143041407d3c51c174470ac3cb))
* **deps:** bump winston from 3.11.0 to 3.12.0 ([#1794](https://github.com/authup/authup/issues/1794)) ([ab2a496](https://github.com/authup/authup/commit/ab2a4966577a662a68aa7caff813bb16e8c46301))
* **deps:** bump winston from 3.12.0 to 3.13.0 ([#1833](https://github.com/authup/authup/issues/1833)) ([7c9766c](https://github.com/authup/authup/commit/7c9766cef39343dff6276774166fef512333b62f))
* **deps:** bump zod from 3.22.4 to 3.22.5 ([#1912](https://github.com/authup/authup/issues/1912)) ([366b48e](https://github.com/authup/authup/commit/366b48e952f10b98ffe4f4885bf0b03bba185884))
* **deps:** bump zod from 3.23.0 to 3.23.7 ([#1958](https://github.com/authup/authup/issues/1958)) ([0cf64ca](https://github.com/authup/authup/commit/0cf64ca8f9a63e253e32c011c050e5c45b260f88))
* **deps:** bump zod from 3.23.7 to 3.23.8 ([#1962](https://github.com/authup/authup/issues/1962)) ([25f63cb](https://github.com/authup/authup/commit/25f63cb29e9bcd1f3e5a8eb0cfdd27f95f4912fc))
* docker entrypoint ([12b15e4](https://github.com/authup/authup/commit/12b15e4d89c42fc86f13e3804765c1d674f15e7f))
* don't bundle pinia in client-web-kit dist ([ba12cef](https://github.com/authup/authup/commit/ba12cef41dbe89c50572573a8422e13c6ad061fe))
* encforcing entity unique constraints on create/update operation ([a9680df](https://github.com/authup/authup/commit/a9680df90c7f24bc463051068f8afba3493c36b7))
* import utils form kit package ([15465b3](https://github.com/authup/authup/commit/15465b3a766cf66a9a5614aac181a307f1794025))
* keys in build config fn ([b8deb00](https://github.com/authup/authup/commit/b8deb0017b3b94c8bcf81402b60e077c5622c2ce))
* ldap identity-provider login flow + added idp ldap test suite ([bc78964](https://github.com/authup/authup/commit/bc7896472d4840a9197ef716ead1c4344c2f1679))
* log any server error with cause ([ba40d14](https://github.com/authup/authup/commit/ba40d141340a3a4bcab2e48002f4be1aa147cfc2))
* maxAge assignment of refresh- & access-token ([5f112a0](https://github.com/authup/authup/commit/5f112a001f484cc81b2af9ccc928791829777efd))
* minor changes to include package as release-candidate ([7b2da27](https://github.com/authup/authup/commit/7b2da274054c9ee2f722771739654ccc54c2001d))
* minor cleanup for jwt sign/verify & remove unnecessary dependencies ([8ca8600](https://github.com/authup/authup/commit/8ca8600b9ebf635b6cacd30ce246a640ed507c25))
* minor enhancement for vue installer ([166b912](https://github.com/authup/authup/commit/166b9121041c3cb2968475c92a0057c0a04022ad))
* minor optimization for client-manager ([e5dbf87](https://github.com/authup/authup/commit/e5dbf87cff294bc7562306a2fc4fe430391fbbf2))
* minor type enhancement for layout navigation class ([fd3b168](https://github.com/authup/authup/commit/fd3b1686acc38f42873070b80a3d9c0048207604))
* only log non 400/500 status code in dev and test env ([cff84e0](https://github.com/authup/authup/commit/cff84e0cc1900d827d3df5a80002851aa2a6a7f6))
* package name of plugin packages ([2c8a5ca](https://github.com/authup/authup/commit/2c8a5cab37b9483af57f94151e9a43b9d4decb10))
* paring of server core options ([ac5709f](https://github.com/authup/authup/commit/ac5709ffa867db28b4fdea0ebd0aef5d8a55c9f9))
* permission restriction in identity-provider routes ([18077d3](https://github.com/authup/authup/commit/18077d3c7684ec600da2d1b43fac0d1785d9def2))
* realm target in policy attribute entity ([03c5ec1](https://github.com/authup/authup/commit/03c5ec1a9b78d2ce918a0f4cac0619a26c544b0f))
* relational resource componentns slot rendering ([b28de46](https://github.com/authup/authup/commit/b28de468f87a73b5402ee113f5a3caa11283bf5e))
* remove env.ts~ ([e2d68df](https://github.com/authup/authup/commit/e2d68dfee5238f6a9311ad6adab8d0796fd42960))
* remove nuxt module for loading configuration file ([3ad5f8c](https://github.com/authup/authup/commit/3ad5f8ca00ecbefb79ba41ea0784e6a36e38492a))
* remove osbolete translatorLocale component property ([4ef5be9](https://github.com/authup/authup/commit/4ef5be998f7799c6daff4e1426352591d39ca521))
* remove proxy sub-module ([d52cd63](https://github.com/authup/authup/commit/d52cd63864ab32a3035ba803487de413ccad3df7))
* remove unnecessary pinia option parameter ([e2b9124](https://github.com/authup/authup/commit/e2b9124768c1077a816c47a93a3cb2b5843ff991))
* robot integrity http handler ([ba5e08e](https://github.com/authup/authup/commit/ba5e08e5aa725760b37033f2fdac0bf97ddcef5a))
* setting publicURL to swagger http middleware ([d5eabbd](https://github.com/authup/authup/commit/d5eabbd2c0fbf020ed0dd7c698e7be59f395feff))
* stricter implementation of ldap resolveDn fn ([135e66b](https://github.com/authup/authup/commit/135e66b6fecbbd312f23b9e337c95e7d60c1b169))
* throwing error on token decoding issue ([1617abe](https://github.com/authup/authup/commit/1617abe754d0dec9ad93867ffa0271a33f7c05dd))
* throwing token error ([35663eb](https://github.com/authup/authup/commit/35663eb994ee18980298b173afb31c2983a9c91d))
* typings in translator + updated vuelidate ([0e1a8e8](https://github.com/authup/authup/commit/0e1a8e8e0418324db43dc0e437c8b69af253f8bb))
* unset cookie for domain in production ([112031b](https://github.com/authup/authup/commit/112031bbb6acade41e1cb1d64f1a67a5f14f67ec))
* use consts for custom vuelidate rules ([4f1bb7c](https://github.com/authup/authup/commit/4f1bb7c3181827cd5c564cac8c5021e6f252e838))
* use read-int instead of read-number ([cb01c5e](https://github.com/authup/authup/commit/cb01c5e1fe59008fcd792f04ce581ec10254538d))
* use store access in page components ([8d75d0d](https://github.com/authup/authup/commit/8d75d0dca0614e099abf3ff6febd532b694c7643))
* using useCookie composable in kit plugin configuration ([e718bef](https://github.com/authup/authup/commit/e718befc373606a3981059c749e4b6d1fa7fb70b))
* version range in peer dependency section for internal packages ([ef95901](https://github.com/authup/authup/commit/ef9590163463f1cc8c230f12d315ecc44b9c3454))
* zod construct for attribute built-in policy ([2e964ec](https://github.com/authup/authup/commit/2e964ecaf859dfdf2565fc1be08c88739121b00b))


### Reverts

* "chore: remove node-workspace plugin" ([a890d63](https://github.com/authup/authup/commit/a890d6310b60d9c5777a93d6f2e5b3b7c5146986))

## [1.0.0-beta.17](https://github.com/authup/authup/compare/v1.0.0-beta.16...v1.0.0-beta.17) (2024-06-23)


### Features

* add client_id column to permission entity ([47d2d63](https://github.com/authup/authup/commit/47d2d636707e910cd62485e368decabda2d5467c))
* add realm_id property to policy-attribute entity ([09ff4de](https://github.com/authup/authup/commit/09ff4ded550540e2a22838c4b19711df0bc2539e))
* allow {client,robot,user}-authentication via id or name ([2c06e42](https://github.com/authup/authup/commit/2c06e42c0b835e135af3c285ad4ac5f8a34a6421))
* allow filtering permissions by built_in attribute ([2ad788a](https://github.com/authup/authup/commit/2ad788aaa53c7d9f9ab4f68351750f389cb38c8b))
* allow passing pinia instance to client-web-kit package ([e664b37](https://github.com/authup/authup/commit/e664b373eb1aca54cb5b4104d2a8c106e98e22ca))
* apply stricter linting rules ([#1611](https://github.com/authup/authup/issues/1611)) ([af0774d](https://github.com/authup/authup/commit/af0774d72a91d52f92b4d51c8391feca0f76f540))
* better & consistent naming for configuration options ([#1773](https://github.com/authup/authup/issues/1773)) ([a4f966e](https://github.com/authup/authup/commit/a4f966e223181966b6bf3f63edd34d864ff5d29d))
* better control of token verifier cache ([3a7210f](https://github.com/authup/authup/commit/3a7210fb3179b5fd48e792f7874fab6c981224d0))
* better naming for policy evaluator methods ([1801bb9](https://github.com/authup/authup/commit/1801bb940dd2893286fde3c5a1ac9b932e3fd4e5))
* bind default role to robot instead of individual permissions ([#1781](https://github.com/authup/authup/issues/1781)) ([bcc51d2](https://github.com/authup/authup/commit/bcc51d241a38541a2dcd1c83f9f149b37fde44d9))
* check composite unique constraints on resource creation for sqlite ([#1870](https://github.com/authup/authup/issues/1870)) ([d07fcb9](https://github.com/authup/authup/commit/d07fcb9e30cfe8429aad007adcb75bed14894eff))
* configurable name of default robot account ([#1771](https://github.com/authup/authup/issues/1771)) ([4ec7cdc](https://github.com/authup/authup/commit/4ec7cdc23a5deb5f6019558f592909e60a1fd95d))
* enable condition validation for permission-relation entities ([#1733](https://github.com/authup/authup/issues/1733)) ([bb96e9a](https://github.com/authup/authup/commit/bb96e9aa10d825191b79e5971701ba8135acba55))
* enable local/global permissions & unqiueness by name + realm_id ([#1985](https://github.com/authup/authup/issues/1985)) ([56b366a](https://github.com/authup/authup/commit/56b366af26b63e41c75080800e8c8cf638f2813b))
* enhance logger formatting ([85011d5](https://github.com/authup/authup/commit/85011d53d8f27f733d4f6ef46b99112473efa3ee))
* enhance use toast composable ([07fb700](https://github.com/authup/authup/commit/07fb700b6c774eaa0f626a6ebe9241591037e9fd))
* guarantee hashed robot vault secret is equal to db secret ([#1767](https://github.com/authup/authup/issues/1767)) ([9928256](https://github.com/authup/authup/commit/99282569585632659161eb2e1053e068f19129cd))
* identity-provider-{attribute,role,permission}-mapping ([#2058](https://github.com/authup/authup/issues/2058)) ([b5c5f15](https://github.com/authup/authup/commit/b5c5f15a22242152a3a573e7cbf8a01b9a719773))
* implement interaction between timeago and ilingo library ([5b44aaf](https://github.com/authup/authup/commit/5b44aaf7bb3133d8ace60cb84a4affd4ff1c85bf))
* implemented ilingo v4 with reactive form rules translations ([#1913](https://github.com/authup/authup/issues/1913)) ([75aaa16](https://github.com/authup/authup/commit/75aaa169a0ea1db0ea7543a8baca434ad4154634))
* improve errror handling ([#1951](https://github.com/authup/authup/issues/1951)) ([607585e](https://github.com/authup/authup/commit/607585ee733b42b3a2cccf8d2812dafd7299cda3))
* initial core-socket-kit implementation ([#1907](https://github.com/authup/authup/issues/1907)) ([a7e02b2](https://github.com/authup/authup/commit/a7e02b2394dc886df8ff17e9671ac1043f59f287))
* initial policy implementation ([#2038](https://github.com/authup/authup/issues/2038)) ([deeaffc](https://github.com/authup/authup/commit/deeaffcf0b4a72d9e1d6cf99dbf70d582b98c257))
* ldap identity provider ([#1721](https://github.com/authup/authup/issues/1721)) ([3cf6858](https://github.com/authup/authup/commit/3cf68587b8ed44c3dbbf745fcbec6166e615f85b))
* ldap identity-provider {user,role}-filter attribute ([#1743](https://github.com/authup/authup/issues/1743)) ([f36f70e](https://github.com/authup/authup/commit/f36f70e67fddbe7c37c8dff82075598757e39599))
* manage {user,robot,client}-basic-auth by configuration ([#1768](https://github.com/authup/authup/issues/1768)) ([2b66063](https://github.com/authup/authup/commit/2b66063ba24ef33dcfe6470801de1413c2f2aa04))
* migrated from vue-layout to vuecs ([387e1e9](https://github.com/authup/authup/commit/387e1e940c3db69e84ef507df987d1fb84ffe96c))
* migrated to bootstrap-vue-next v0.17 ([7d32617](https://github.com/authup/authup/commit/7d32617db8d78665e952eb0601996b740e9dd195))
* optimized pinia based store + renamed ability manager ([f309e99](https://github.com/authup/authup/commit/f309e99c93c73e5b5a217e207e706768106f9442))
* parse/check connection string fns ([4e497b0](https://github.com/authup/authup/commit/4e497b03b4940ce6d93129cb11c69599c1ccad22))
* prefix & reogranize components ([#1610](https://github.com/authup/authup/issues/1610)) ([0e4c6ee](https://github.com/authup/authup/commit/0e4c6eeacad42f5a3ca96e3172546e442480047b))
* reenable defining pinia option for web-kit installation ([ca62249](https://github.com/authup/authup/commit/ca622491a2e03330d0377f6ae236f62564d04737))
* refacotring of http controller request validation ([#2082](https://github.com/authup/authup/issues/2082)) ([6be6ff8](https://github.com/authup/authup/commit/6be6ff858db9527651f8abacabe99280ce9a2a08))
* refactor & simplify global cli ([#1603](https://github.com/authup/authup/issues/1603)) ([890456b](https://github.com/authup/authup/commit/890456bf7ffb85b80ed20f1a8bfa2e480b18a9e4))
* refactored configuration management ([#1598](https://github.com/authup/authup/issues/1598)) ([9ff87a4](https://github.com/authup/authup/commit/9ff87a4256b5b3af6b3f5e00de2942d68683ecaf))
* refactored domain entities properties and controllers ([#2075](https://github.com/authup/authup/issues/2075)) ([9a237d8](https://github.com/authup/authup/commit/9a237d8fa8b8cd7eabeecb534906510d31cd28b8))
* refactored domain event publishing + fixed cache invalidation ([#1928](https://github.com/authup/authup/issues/1928)) ([53f2fba](https://github.com/authup/authup/commit/53f2fbaeeb4190a48bb920bc4595fef27a4cf2d5))
* refactored ea-repo implementation + use ea-repo for policy entity ([abd9cdb](https://github.com/authup/authup/commit/abd9cdb529e1d6ebab315abc1f2d2eae60dd7339))
* refactored service singleton usage ([#1933](https://github.com/authup/authup/issues/1933)) ([cbf2f58](https://github.com/authup/authup/commit/cbf2f5836d5f3bf4cd26ab0add44e78222d54602))
* reimplemented store,http-client,... installation & usage ([#1986](https://github.com/authup/authup/issues/1986)) ([ca5fc93](https://github.com/authup/authup/commit/ca5fc9395628a2a2bf1ea9b81265346ae6c603a2))
* remove permission name regex restriction ([#1754](https://github.com/authup/authup/issues/1754)) ([c81a249](https://github.com/authup/authup/commit/c81a2499fe48cdbe258cac89d6084cb777ac27fc))
* remove socket-client implementation ([#1915](https://github.com/authup/authup/issues/1915)) ([28f1cce](https://github.com/authup/authup/commit/28f1cce4190de8c429cee1f785300aa2868abfcd))
* renamed group-policy to composite-policy ([42e9702](https://github.com/authup/authup/commit/42e9702419824e459cb3311ae0766d0871a2d92a))
* reorganized code ([#1945](https://github.com/authup/authup/issues/1945)) ([f5622d3](https://github.com/authup/authup/commit/f5622d3d75c83bdbb5e89ef82ae5ce2aa56416e6))
* restrictions for role,permission-assignemnts ([#2071](https://github.com/authup/authup/issues/2071)) ([c851f76](https://github.com/authup/authup/commit/c851f76777cf0018d55f62511536b5f73a080868))
* serialize/deserialize {user,role,identity-provider}-attribute values ([#1731](https://github.com/authup/authup/issues/1731)) ([2283cca](https://github.com/authup/authup/commit/2283cca200ced41305f430c6a73e954dfd89bbf5))
* simplified and enhanced ability-manager ([#1758](https://github.com/authup/authup/issues/1758)) ([641be51](https://github.com/authup/authup/commit/641be51163afedb296301f16e2ee127121e46796))
* simplified client socket manager interaction ([d31ccf5](https://github.com/authup/authup/commit/d31ccf5e3ca87c68f0edc52b7335ddf5ef73f39a))
* simplified role-,permission-,scope-form ([7b5cb4a](https://github.com/authup/authup/commit/7b5cb4af8420f50a2cb4b84f83fd5acd1d64f59d))
* simplified validation handling in login.vue component ([320e049](https://github.com/authup/authup/commit/320e0497572f5b30219e41cbd67523260b23b8fa))
* store email of identity-provider flow & optimized account creation ([df97c1a](https://github.com/authup/authup/commit/df97c1ad4cb0502bfbf16cdad34edc833ca522c7))
* translations for components ([#1914](https://github.com/authup/authup/issues/1914)) ([e713752](https://github.com/authup/authup/commit/e71375241c01b66626dced01021bc974d9166fa4))
* updated bootstrap-vue & refactored toast usage ([1b3ca45](https://github.com/authup/authup/commit/1b3ca45f0bc839c4dd29868c7b5ab1bfc186fcdb))
* use envix for environment variable interaction ([8d5a8fc](https://github.com/authup/authup/commit/8d5a8fc261cd34caea2a9d42222118cc54cef55f))
* use mysql2 driver package to support mysql v8 ([#1831](https://github.com/authup/authup/issues/1831)) ([d8fd28b](https://github.com/authup/authup/commit/d8fd28b9302bbf77ece1fb2837e2ada9510721cf))
* use rust bindings to speed up bcrypt and jsonwebtokens ([#1784](https://github.com/authup/authup/issues/1784)) ([3a1fcf3](https://github.com/authup/authup/commit/3a1fcf3705acce2564e4d3692e3161c6f1c5021d))
* validaiton severity implementation ([0e4d0a0](https://github.com/authup/authup/commit/0e4d0a0fd75847754a9b769121ef0f6703913cfa))


### Bug Fixes

* accessing domain api in entity delete component ([67b830e](https://github.com/authup/authup/commit/67b830ec228224445d5f6054cd6469557f765432))
* add explicit vnode typings for form components ([0248e40](https://github.com/authup/authup/commit/0248e407e1e36e90b073be560c8f5ec4fb134bd9))
* allow authentication but not authorization with basic auth in production ([f8c9ac1](https://github.com/authup/authup/commit/f8c9ac1b7359ef7f7c632dfa59728bd64c2be8ff))
* bump locter to v2 & reset lock file ([d129f14](https://github.com/authup/authup/commit/d129f14fcfbd4e20b07d15dd87691452f0941842))
* client repository naming ([d213faa](https://github.com/authup/authup/commit/d213faaf6bee4b01ff36d149ad1b58f43c87e15d))
* client web scope list view ([b76cffb](https://github.com/authup/authup/commit/b76cffbe7f600cea2ca426e89112cf2247e210d0))
* column names for sqlite uniqueness enforcement should be based on property name ([5de8c5f](https://github.com/authup/authup/commit/5de8c5f27592e4b106dac7afda602a3c9fb43dd1))
* define key for action of relational resource assignments ([a7c3872](https://github.com/authup/authup/commit/a7c3872f8e1ed44a0d02a8a0f4162d201942b514))
* **deps:** bump @hapic/oauth2 from 2.4.0 to 2.4.1 ([#1628](https://github.com/authup/authup/issues/1628)) ([e963096](https://github.com/authup/authup/commit/e963096552ff0fca2e9685d6d7712d0d6f5202a7))
* **deps:** bump @hapic/oauth2 from 2.4.1 to 2.4.2 ([#1835](https://github.com/authup/authup/issues/1835)) ([d870a11](https://github.com/authup/authup/commit/d870a117850b1c0ccb3fbc988e43478d1d1cb826))
* **deps:** bump @hapic/vault from 2.3.1 to 2.3.2 ([#1629](https://github.com/authup/authup/issues/1629)) ([d9d3c25](https://github.com/authup/authup/commit/d9d3c25e46df759a34dbd393f01e0a84e8dfc9b9))
* **deps:** bump @hapic/vault from 2.3.2 to 2.3.3 ([#1836](https://github.com/authup/authup/issues/1836)) ([a51ef81](https://github.com/authup/authup/commit/a51ef81ccc04175cef233f1ea3836d6a3bca1b4d))
* **deps:** bump @node-rs/bcrypt from 1.10.0 to 1.10.1 ([#1810](https://github.com/authup/authup/issues/1810)) ([234deb1](https://github.com/authup/authup/commit/234deb191e60310c320018a33a0ed6cc43de98d7))
* **deps:** bump @node-rs/bcrypt from 1.10.2 to 1.10.4 ([#1925](https://github.com/authup/authup/issues/1925)) ([600c8fc](https://github.com/authup/authup/commit/600c8fce8c71a87ba88fed9c17ea1c4e3abfaa8c))
* **deps:** bump @node-rs/jsonwebtoken from 0.5.0 to 0.5.1 ([#1790](https://github.com/authup/authup/issues/1790)) ([fd1ceef](https://github.com/authup/authup/commit/fd1ceef63e8311becd8a4ed84950c652294d5d60))
* **deps:** bump @node-rs/jsonwebtoken from 0.5.1 to 0.5.2 ([#1809](https://github.com/authup/authup/issues/1809)) ([139c925](https://github.com/authup/authup/commit/139c925a6f9f5b44a9990c9118ced4323baab68a))
* **deps:** bump @node-rs/jsonwebtoken from 0.5.4 to 0.5.6 ([#1927](https://github.com/authup/authup/issues/1927)) ([afe82f6](https://github.com/authup/authup/commit/afe82f6babe4e9854b91534bf34d38c7a8ee21cc))
* **deps:** bump @routup/** dependencies ([63869b5](https://github.com/authup/authup/commit/63869b530c2859d9a19bbd77b80acdd1351c1a91))
* **deps:** bump @routup/basic from 1.3.0 to 1.3.1 ([#1636](https://github.com/authup/authup/issues/1636)) ([0e3acb1](https://github.com/authup/authup/commit/0e3acb146a984e795e63c32149862a0de14af2eb))
* **deps:** bump @routup/basic from 1.3.1 to 1.3.2 ([#1865](https://github.com/authup/authup/issues/1865)) ([7c00221](https://github.com/authup/authup/commit/7c0022156a488e4f9f9bef6cf12aa6d4e042a451))
* **deps:** bump @routup/decorators from 3.3.0 to 3.3.1 ([#1637](https://github.com/authup/authup/issues/1637)) ([4ee0314](https://github.com/authup/authup/commit/4ee031486e156b1def4e8dd887ce502552505f94))
* **deps:** bump @routup/decorators from 3.3.1 to 3.3.2 ([#1873](https://github.com/authup/authup/issues/1873)) ([0fdff25](https://github.com/authup/authup/commit/0fdff25b8dcf32ea7472983ca3795425b8d64993))
* **deps:** bump @routup/swagger from 2.3.0 to 2.3.1 ([#1581](https://github.com/authup/authup/issues/1581)) ([67416c6](https://github.com/authup/authup/commit/67416c69fe0c8839a855dbed3965c6e9aed6d200))
* **deps:** bump @routup/swagger from 2.3.1 to 2.3.2 ([#1635](https://github.com/authup/authup/issues/1635)) ([f889e38](https://github.com/authup/authup/commit/f889e3869b3cd8ddfa6c7329339de42a91d170d1))
* **deps:** bump @routup/swagger from 2.3.2 to 2.3.3 ([#1644](https://github.com/authup/authup/issues/1644)) ([c3dfa71](https://github.com/authup/authup/commit/c3dfa71509677b2dc368a721de311be7061ebe18))
* **deps:** bump @routup/swagger from 2.3.3 to 2.3.4 ([#1675](https://github.com/authup/authup/issues/1675)) ([5fb5373](https://github.com/authup/authup/commit/5fb537330b8113622b50989cdc736cead9841644))
* **deps:** bump @routup/swagger from 2.3.4 to 2.3.5 ([#1745](https://github.com/authup/authup/issues/1745)) ([0c8b7ab](https://github.com/authup/authup/commit/0c8b7ab35fd94f922d846539477cce5a3732c0b2))
* **deps:** bump @routup/swagger from 2.3.5 to 2.3.6 ([#1875](https://github.com/authup/authup/issues/1875)) ([cf13487](https://github.com/authup/authup/commit/cf134873f7c450e83b865620fdd65bc729089e78))
* **deps:** bump @types/jsonwebtoken from 9.0.4 to 9.0.5 ([#1507](https://github.com/authup/authup/issues/1507)) ([598b9af](https://github.com/authup/authup/commit/598b9af61e739e74ace804941dc05f1cc79e6e14))
* **deps:** bump @types/jsonwebtoken from 9.0.5 to 9.0.6 ([#1777](https://github.com/authup/authup/issues/1777)) ([bec999f](https://github.com/authup/authup/commit/bec999fd1a17c1dea3578b0961e0937b51e4deca))
* **deps:** bump @types/nodemailer from 6.4.13 to 6.4.14 ([#1543](https://github.com/authup/authup/issues/1543)) ([b67c556](https://github.com/authup/authup/commit/b67c556bd5ef799d97456b67de5cfcb57ddeca1d))
* **deps:** bump @types/nodemailer from 6.4.14 to 6.4.15 ([#1946](https://github.com/authup/authup/issues/1946)) ([e3c9f7c](https://github.com/authup/authup/commit/e3c9f7ce5893c16ebe5e8aa3071cd09b93110a4b))
* **deps:** bump @vueuse/integrations from 10.10.0 to 10.11.0 ([#2061](https://github.com/authup/authup/issues/2061)) ([95fa23b](https://github.com/authup/authup/commit/95fa23b02d08539f7e1e83d9387c815c6d8e7c61))
* **deps:** bump @vueuse/integrations from 10.9.0 to 10.10.0 ([#2017](https://github.com/authup/authup/issues/2017)) ([0c618b3](https://github.com/authup/authup/commit/0c618b3139a8becb14e8a9fe3e4ae274818ec5b2))
* **deps:** bump better-sqlite3 from 10.0.0 to 11.0.0 ([#2030](https://github.com/authup/authup/issues/2030)) ([0b65564](https://github.com/authup/authup/commit/0b65564c53357061e3f333ed906c13092e2a4d70))
* **deps:** bump better-sqlite3 from 9.0.0 to 9.1.1 ([#1547](https://github.com/authup/authup/issues/1547)) ([48e4c2a](https://github.com/authup/authup/commit/48e4c2aeb820928547eaed089e1497795b4e40a3))
* **deps:** bump better-sqlite3 from 9.2.2 to 9.3.0 ([#1662](https://github.com/authup/authup/issues/1662)) ([a1e8763](https://github.com/authup/authup/commit/a1e876332081e36b0b16fe7859cec2ba3463c7ab))
* **deps:** bump better-sqlite3 from 9.3.0 to 9.4.1 ([#1717](https://github.com/authup/authup/issues/1717)) ([6c587cc](https://github.com/authup/authup/commit/6c587cc31ad8c8476b3612891ed850d56202bbdc))
* **deps:** bump better-sqlite3 from 9.4.1 to 9.4.3 ([#1760](https://github.com/authup/authup/issues/1760)) ([fdfd877](https://github.com/authup/authup/commit/fdfd877364d7f86223f44504fb177b44769abc25))
* **deps:** bump better-sqlite3 from 9.4.3 to 9.4.5 ([#1868](https://github.com/authup/authup/issues/1868)) ([941324f](https://github.com/authup/authup/commit/941324f9b3cc2bfde7f2af816b681b5412618cd7))
* **deps:** bump better-sqlite3 from 9.5.0 to 9.6.0 ([#1935](https://github.com/authup/authup/issues/1935)) ([e835eff](https://github.com/authup/authup/commit/e835eff9e5de0a919cbb7117d7f5ce8cdc686916))
* **deps:** bump better-sqlite3 from 9.6.0 to 10.0.0 ([#2000](https://github.com/authup/authup/issues/2000)) ([776509c](https://github.com/authup/authup/commit/776509c702854326b9a75d43699503019530d247))
* **deps:** bump destr from 2.0.2 to 2.0.3 ([#1753](https://github.com/authup/authup/issues/1753)) ([b99ae15](https://github.com/authup/authup/commit/b99ae159d6eaae12985eb90d9fe74dfacf3d2d61))
* **deps:** bump dotenv from 16.3.1 to 16.4.1 ([#1678](https://github.com/authup/authup/issues/1678)) ([ba5421c](https://github.com/authup/authup/commit/ba5421c0226ead1660fbe70e7d1c1a642b5892bd))
* **deps:** bump dotenv from 16.4.1 to 16.4.4 ([#1728](https://github.com/authup/authup/issues/1728)) ([0952c01](https://github.com/authup/authup/commit/0952c013e5b26efece6f59974a5e584f64f97032))
* **deps:** bump dotenv from 16.4.4 to 16.4.5 ([#1750](https://github.com/authup/authup/issues/1750)) ([e19c93d](https://github.com/authup/authup/commit/e19c93da9757f9bdc9f3b93706545f5906c55271))
* **deps:** bump envix from 1.2.0 to 1.3.0 ([#1714](https://github.com/authup/authup/issues/1714)) ([c922704](https://github.com/authup/authup/commit/c9227042f021ac062fa7eeb36030d5aa9eda40ec))
* **deps:** bump envix from 1.3.0 to 1.5.0 ([#1718](https://github.com/authup/authup/issues/1718)) ([68158fe](https://github.com/authup/authup/commit/68158fe5d41cc710da780b7d558d6990e88e8936))
* **deps:** bump hapic from 2.4.0 to 2.5.0 ([#1627](https://github.com/authup/authup/issues/1627)) ([4adea8e](https://github.com/authup/authup/commit/4adea8e84bb0188cac35be82bca77379f32db7cd))
* **deps:** bump hapic from 2.5.0 to 2.5.1 ([#1834](https://github.com/authup/authup/issues/1834)) ([4f815b1](https://github.com/authup/authup/commit/4f815b1894e3fa793e6553cf04c710790ac730f1))
* **deps:** bump jose from 4.15.4 to 5.0.1 ([#1476](https://github.com/authup/authup/issues/1476)) ([980f794](https://github.com/authup/authup/commit/980f794bfc6fb438bd23c66ff64731ce4ae158ac))
* **deps:** bump jose from 5.0.1 to 5.1.0 ([#1490](https://github.com/authup/authup/issues/1490)) ([7017e1c](https://github.com/authup/authup/commit/7017e1c8dd56264835ed3d36ce9347201045f9d4))
* **deps:** bump jose from 5.1.0 to 5.1.1 ([#1524](https://github.com/authup/authup/issues/1524)) ([d4d2221](https://github.com/authup/authup/commit/d4d2221bd1f08e5a4c3d7401117b686e80ba08b4))
* **deps:** bump jose from 5.1.3 to 5.2.0 ([#1593](https://github.com/authup/authup/issues/1593)) ([b29f72d](https://github.com/authup/authup/commit/b29f72d1d89c87befb8efd5bd611d2dd78e165cf))
* **deps:** bump jose from 5.2.0 to 5.2.2 ([#1720](https://github.com/authup/authup/issues/1720)) ([30a5d75](https://github.com/authup/authup/commit/30a5d75316bb314e228449216084e9732773b53f))
* **deps:** bump jose from 5.2.2 to 5.2.3 ([#1802](https://github.com/authup/authup/issues/1802)) ([a7cf915](https://github.com/authup/authup/commit/a7cf915cfe7d7a8256f6641680068839df3c081a))
* **deps:** bump jose from 5.2.3 to 5.2.4 ([#1879](https://github.com/authup/authup/issues/1879)) ([0348eed](https://github.com/authup/authup/commit/0348eed14090255b4a4b5526fbd830c20cf7c71d))
* **deps:** bump jose from 5.2.4 to 5.3.0 ([#1979](https://github.com/authup/authup/issues/1979)) ([231f1b6](https://github.com/authup/authup/commit/231f1b6dde1e9567b2586ff77ab05867c51d416e))
* **deps:** bump jose from 5.3.0 to 5.4.0 ([#2032](https://github.com/authup/authup/issues/2032)) ([64a9737](https://github.com/authup/authup/commit/64a9737b7317e9dfb04d8b542dad29e495306289))
* **deps:** bump locter from 1.2.3 to 1.3.0 ([#1632](https://github.com/authup/authup/issues/1632)) ([6c1ced2](https://github.com/authup/authup/commit/6c1ced2a309a3719970a837c07459511a9084e48))
* **deps:** bump locter from 2.0.2 to 2.1.0 ([#1855](https://github.com/authup/authup/issues/1855)) ([3628d76](https://github.com/authup/authup/commit/3628d76c0f5e7722bb6809cd8cab7228b1509850))
* **deps:** bump mysql2 from 3.9.3 to 3.9.4 ([#1883](https://github.com/authup/authup/issues/1883)) ([c5118a7](https://github.com/authup/authup/commit/c5118a75a3ab154b3acc30fd4dca938f64091cdf))
* **deps:** bump mysql2 from 3.9.5 to 3.9.6 ([#1905](https://github.com/authup/authup/issues/1905)) ([5d9cbd3](https://github.com/authup/authup/commit/5d9cbd3219a32cd09284be62265b73396a5325e8))
* **deps:** bump mysql2 from 3.9.7 to 3.10.0 ([#2026](https://github.com/authup/authup/issues/2026)) ([168b9a2](https://github.com/authup/authup/commit/168b9a2a5a32922738b872e700362f8c13800abf))
* **deps:** bump node-cron and @types/node-cron ([#1505](https://github.com/authup/authup/issues/1505)) ([9ab22c6](https://github.com/authup/authup/commit/9ab22c6a3c9d895b6115b6075d5fcbc1594020a9))
* **deps:** bump nodemailer from 6.9.11 to 6.9.12 ([#1806](https://github.com/authup/authup/issues/1806)) ([fe74227](https://github.com/authup/authup/commit/fe74227be3ae7327a9fb56e947d5c0ff16c6a831))
* **deps:** bump nodemailer from 6.9.12 to 6.9.13 ([#1830](https://github.com/authup/authup/issues/1830)) ([665d29c](https://github.com/authup/authup/commit/665d29c35312bcb956698316fcee1b63500301cf))
* **deps:** bump nodemailer from 6.9.7 to 6.9.8 ([#1607](https://github.com/authup/authup/issues/1607)) ([e44fcfa](https://github.com/authup/authup/commit/e44fcfa4ce2658d54cf32b781b1290c8fdc4731a))
* **deps:** bump nodemailer from 6.9.8 to 6.9.9 ([#1694](https://github.com/authup/authup/issues/1694)) ([544553d](https://github.com/authup/authup/commit/544553d72eb7e369f05b0a471e3c55733923b129))
* **deps:** bump nodemailer from 6.9.9 to 6.9.10 ([#1759](https://github.com/authup/authup/issues/1759)) ([da57ff5](https://github.com/authup/authup/commit/da57ff5ffe82c98eef4669a697376d0600e3d38b))
* **deps:** bump pathe from 1.1.1 to 1.1.2 ([#1639](https://github.com/authup/authup/issues/1639)) ([50f631b](https://github.com/authup/authup/commit/50f631b600a7d774f212b9a67883d5a5b139555c))
* **deps:** bump pg from 8.11.3 to 8.11.5 ([#1856](https://github.com/authup/authup/issues/1856)) ([8cb11c7](https://github.com/authup/authup/commit/8cb11c77c6857e62dffebe30f643e97f60cfe783))
* **deps:** bump pg from 8.11.5 to 8.12.0 ([#2036](https://github.com/authup/authup/issues/2036)) ([db4f668](https://github.com/authup/authup/commit/db4f6686cc8893e75cf9bba150ffd9238fc6801d))
* **deps:** bump reflect-metadata from 0.1.14 to 0.2.1 ([#1575](https://github.com/authup/authup/issues/1575)) ([96e97de](https://github.com/authup/authup/commit/96e97de2382323658b231ce4e5051e14762ed796))
* **deps:** bump reflect-metadata from 0.2.1 to 0.2.2 ([#1841](https://github.com/authup/authup/issues/1841)) ([ee73bf7](https://github.com/authup/authup/commit/ee73bf792bd64e34474ac7c9e61df9047f96da2c))
* **deps:** bump routup from 3.1.0 to 3.2.0 ([#1498](https://github.com/authup/authup/issues/1498)) ([698bd3e](https://github.com/authup/authup/commit/698bd3e317fa768b1dbe6ac8607f2632168c5ca2))
* **deps:** bump routup from 3.2.0 to 3.3.0 ([#1847](https://github.com/authup/authup/issues/1847)) ([3f80b81](https://github.com/authup/authup/commit/3f80b8167906085a4d4ecf7002867c10215dc45f))
* **deps:** bump smob from 1.4.1 to 1.5.0 ([#1843](https://github.com/authup/authup/issues/1843)) ([4741a8a](https://github.com/authup/authup/commit/4741a8a93ea069fe4fcb7ab897d789414e372d69))
* **deps:** bump typeorm from 0.3.17 to 0.3.19 ([#1613](https://github.com/authup/authup/issues/1613)) ([34aaa01](https://github.com/authup/authup/commit/34aaa01ba9c5e6a9849c827875130cc3692888d6))
* **deps:** bump typeorm from 0.3.19 to 0.3.20 ([#1677](https://github.com/authup/authup/issues/1677)) ([e929396](https://github.com/authup/authup/commit/e929396712c0618353aff39cae3043ab9f0e585b))
* **deps:** bump typeorm-extension from 3.2.0 to 3.3.0 ([#1642](https://github.com/authup/authup/issues/1642)) ([55ee6a5](https://github.com/authup/authup/commit/55ee6a5cd62f890ffdb294ec38dfc75c36ec5a64))
* **deps:** bump typeorm-extension from 3.3.0 to 3.4.0 ([#1674](https://github.com/authup/authup/issues/1674)) ([87ca11b](https://github.com/authup/authup/commit/87ca11b0dbd5fa474cda0a61efaff60f30aec047))
* **deps:** bump typeorm-extension from 3.4.0 to 3.5.0 ([#1724](https://github.com/authup/authup/issues/1724)) ([b95f0bc](https://github.com/authup/authup/commit/b95f0bcb1261f444429919f0108afced24551a51))
* **deps:** bump typeorm-extension from 3.5.0 to 3.5.1 ([#1884](https://github.com/authup/authup/issues/1884)) ([f349c80](https://github.com/authup/authup/commit/f349c80dbd6d3b143041407d3c51c174470ac3cb))
* **deps:** bump winston from 3.11.0 to 3.12.0 ([#1794](https://github.com/authup/authup/issues/1794)) ([ab2a496](https://github.com/authup/authup/commit/ab2a4966577a662a68aa7caff813bb16e8c46301))
* **deps:** bump winston from 3.12.0 to 3.13.0 ([#1833](https://github.com/authup/authup/issues/1833)) ([7c9766c](https://github.com/authup/authup/commit/7c9766cef39343dff6276774166fef512333b62f))
* **deps:** bump zod from 3.22.4 to 3.22.5 ([#1912](https://github.com/authup/authup/issues/1912)) ([366b48e](https://github.com/authup/authup/commit/366b48e952f10b98ffe4f4885bf0b03bba185884))
* **deps:** bump zod from 3.23.0 to 3.23.7 ([#1958](https://github.com/authup/authup/issues/1958)) ([0cf64ca](https://github.com/authup/authup/commit/0cf64ca8f9a63e253e32c011c050e5c45b260f88))
* **deps:** bump zod from 3.23.7 to 3.23.8 ([#1962](https://github.com/authup/authup/issues/1962)) ([25f63cb](https://github.com/authup/authup/commit/25f63cb29e9bcd1f3e5a8eb0cfdd27f95f4912fc))
* docker entrypoint ([12b15e4](https://github.com/authup/authup/commit/12b15e4d89c42fc86f13e3804765c1d674f15e7f))
* don't bundle pinia in client-web-kit dist ([ba12cef](https://github.com/authup/authup/commit/ba12cef41dbe89c50572573a8422e13c6ad061fe))
* encforcing entity unique constraints on create/update operation ([a9680df](https://github.com/authup/authup/commit/a9680df90c7f24bc463051068f8afba3493c36b7))
* import utils form kit package ([15465b3](https://github.com/authup/authup/commit/15465b3a766cf66a9a5614aac181a307f1794025))
* keys in build config fn ([b8deb00](https://github.com/authup/authup/commit/b8deb0017b3b94c8bcf81402b60e077c5622c2ce))
* ldap identity-provider login flow + added idp ldap test suite ([bc78964](https://github.com/authup/authup/commit/bc7896472d4840a9197ef716ead1c4344c2f1679))
* log any server error with cause ([ba40d14](https://github.com/authup/authup/commit/ba40d141340a3a4bcab2e48002f4be1aa147cfc2))
* maxAge assignment of refresh- & access-token ([5f112a0](https://github.com/authup/authup/commit/5f112a001f484cc81b2af9ccc928791829777efd))
* minor changes to include package as release-candidate ([7b2da27](https://github.com/authup/authup/commit/7b2da274054c9ee2f722771739654ccc54c2001d))
* minor cleanup for jwt sign/verify & remove unnecessary dependencies ([8ca8600](https://github.com/authup/authup/commit/8ca8600b9ebf635b6cacd30ce246a640ed507c25))
* minor enhancement for vue installer ([166b912](https://github.com/authup/authup/commit/166b9121041c3cb2968475c92a0057c0a04022ad))
* minor optimization for client-manager ([e5dbf87](https://github.com/authup/authup/commit/e5dbf87cff294bc7562306a2fc4fe430391fbbf2))
* minor type enhancement for layout navigation class ([fd3b168](https://github.com/authup/authup/commit/fd3b1686acc38f42873070b80a3d9c0048207604))
* only log non 400/500 status code in dev and test env ([cff84e0](https://github.com/authup/authup/commit/cff84e0cc1900d827d3df5a80002851aa2a6a7f6))
* package name of plugin packages ([2c8a5ca](https://github.com/authup/authup/commit/2c8a5cab37b9483af57f94151e9a43b9d4decb10))
* paring of server core options ([ac5709f](https://github.com/authup/authup/commit/ac5709ffa867db28b4fdea0ebd0aef5d8a55c9f9))
* permission restriction in identity-provider routes ([18077d3](https://github.com/authup/authup/commit/18077d3c7684ec600da2d1b43fac0d1785d9def2))
* realm target in policy attribute entity ([03c5ec1](https://github.com/authup/authup/commit/03c5ec1a9b78d2ce918a0f4cac0619a26c544b0f))
* relational resource componentns slot rendering ([b28de46](https://github.com/authup/authup/commit/b28de468f87a73b5402ee113f5a3caa11283bf5e))
* remove env.ts~ ([e2d68df](https://github.com/authup/authup/commit/e2d68dfee5238f6a9311ad6adab8d0796fd42960))
* remove nuxt module for loading configuration file ([3ad5f8c](https://github.com/authup/authup/commit/3ad5f8ca00ecbefb79ba41ea0784e6a36e38492a))
* remove osbolete translatorLocale component property ([4ef5be9](https://github.com/authup/authup/commit/4ef5be998f7799c6daff4e1426352591d39ca521))
* remove proxy sub-module ([d52cd63](https://github.com/authup/authup/commit/d52cd63864ab32a3035ba803487de413ccad3df7))
* remove unnecessary pinia option parameter ([e2b9124](https://github.com/authup/authup/commit/e2b9124768c1077a816c47a93a3cb2b5843ff991))
* robot integrity http handler ([ba5e08e](https://github.com/authup/authup/commit/ba5e08e5aa725760b37033f2fdac0bf97ddcef5a))
* setting publicURL to swagger http middleware ([d5eabbd](https://github.com/authup/authup/commit/d5eabbd2c0fbf020ed0dd7c698e7be59f395feff))
* stricter implementation of ldap resolveDn fn ([135e66b](https://github.com/authup/authup/commit/135e66b6fecbbd312f23b9e337c95e7d60c1b169))
* throwing error on token decoding issue ([1617abe](https://github.com/authup/authup/commit/1617abe754d0dec9ad93867ffa0271a33f7c05dd))
* throwing token error ([35663eb](https://github.com/authup/authup/commit/35663eb994ee18980298b173afb31c2983a9c91d))
* typings in translator + updated vuelidate ([0e1a8e8](https://github.com/authup/authup/commit/0e1a8e8e0418324db43dc0e437c8b69af253f8bb))
* unset cookie for domain in production ([112031b](https://github.com/authup/authup/commit/112031bbb6acade41e1cb1d64f1a67a5f14f67ec))
* use consts for custom vuelidate rules ([4f1bb7c](https://github.com/authup/authup/commit/4f1bb7c3181827cd5c564cac8c5021e6f252e838))
* use read-int instead of read-number ([cb01c5e](https://github.com/authup/authup/commit/cb01c5e1fe59008fcd792f04ce581ec10254538d))
* use store access in page components ([8d75d0d](https://github.com/authup/authup/commit/8d75d0dca0614e099abf3ff6febd532b694c7643))
* using useCookie composable in kit plugin configuration ([e718bef](https://github.com/authup/authup/commit/e718befc373606a3981059c749e4b6d1fa7fb70b))
* version range in peer dependency section for internal packages ([ef95901](https://github.com/authup/authup/commit/ef9590163463f1cc8c230f12d315ecc44b9c3454))
* zod construct for attribute built-in policy ([2e964ec](https://github.com/authup/authup/commit/2e964ecaf859dfdf2565fc1be08c88739121b00b))


### Reverts

* "chore: remove node-workspace plugin" ([a890d63](https://github.com/authup/authup/commit/a890d6310b60d9c5777a93d6f2e5b3b7c5146986))

## [1.0.0-beta.16](https://github.com/authup/authup/compare/v1.0.0-beta.15...v1.0.0-beta.16) (2024-06-07)


### Features

* allow {client,robot,user}-authentication via id or name ([2c06e42](https://github.com/authup/authup/commit/2c06e42c0b835e135af3c285ad4ac5f8a34a6421))
* allow filtering permissions by built_in attribute ([2ad788a](https://github.com/authup/authup/commit/2ad788aaa53c7d9f9ab4f68351750f389cb38c8b))
* allow passing pinia instance to client-web-kit package ([e664b37](https://github.com/authup/authup/commit/e664b373eb1aca54cb5b4104d2a8c106e98e22ca))
* apply stricter linting rules ([#1611](https://github.com/authup/authup/issues/1611)) ([af0774d](https://github.com/authup/authup/commit/af0774d72a91d52f92b4d51c8391feca0f76f540))
* better & consistent naming for configuration options ([#1773](https://github.com/authup/authup/issues/1773)) ([a4f966e](https://github.com/authup/authup/commit/a4f966e223181966b6bf3f63edd34d864ff5d29d))
* better control of token verifier cache ([3a7210f](https://github.com/authup/authup/commit/3a7210fb3179b5fd48e792f7874fab6c981224d0))
* bind default role to robot instead of individual permissions ([#1781](https://github.com/authup/authup/issues/1781)) ([bcc51d2](https://github.com/authup/authup/commit/bcc51d241a38541a2dcd1c83f9f149b37fde44d9))
* check composite unique constraints on resource creation for sqlite ([#1870](https://github.com/authup/authup/issues/1870)) ([d07fcb9](https://github.com/authup/authup/commit/d07fcb9e30cfe8429aad007adcb75bed14894eff))
* configurable name of default robot account ([#1771](https://github.com/authup/authup/issues/1771)) ([4ec7cdc](https://github.com/authup/authup/commit/4ec7cdc23a5deb5f6019558f592909e60a1fd95d))
* enable condition validation for permission-relation entities ([#1733](https://github.com/authup/authup/issues/1733)) ([bb96e9a](https://github.com/authup/authup/commit/bb96e9aa10d825191b79e5971701ba8135acba55))
* enable local/global permissions & unqiueness by name + realm_id ([#1985](https://github.com/authup/authup/issues/1985)) ([56b366a](https://github.com/authup/authup/commit/56b366af26b63e41c75080800e8c8cf638f2813b))
* enhance logger formatting ([85011d5](https://github.com/authup/authup/commit/85011d53d8f27f733d4f6ef46b99112473efa3ee))
* enhance use toast composable ([07fb700](https://github.com/authup/authup/commit/07fb700b6c774eaa0f626a6ebe9241591037e9fd))
* guarantee hashed robot vault secret is equal to db secret ([#1767](https://github.com/authup/authup/issues/1767)) ([9928256](https://github.com/authup/authup/commit/99282569585632659161eb2e1053e068f19129cd))
* implement interaction between timeago and ilingo library ([5b44aaf](https://github.com/authup/authup/commit/5b44aaf7bb3133d8ace60cb84a4affd4ff1c85bf))
* implemented ilingo v4 with reactive form rules translations ([#1913](https://github.com/authup/authup/issues/1913)) ([75aaa16](https://github.com/authup/authup/commit/75aaa169a0ea1db0ea7543a8baca434ad4154634))
* improve errror handling ([#1951](https://github.com/authup/authup/issues/1951)) ([607585e](https://github.com/authup/authup/commit/607585ee733b42b3a2cccf8d2812dafd7299cda3))
* initial core-socket-kit implementation ([#1907](https://github.com/authup/authup/issues/1907)) ([a7e02b2](https://github.com/authup/authup/commit/a7e02b2394dc886df8ff17e9671ac1043f59f287))
* ldap identity provider ([#1721](https://github.com/authup/authup/issues/1721)) ([3cf6858](https://github.com/authup/authup/commit/3cf68587b8ed44c3dbbf745fcbec6166e615f85b))
* ldap identity-provider {user,role}-filter attribute ([#1743](https://github.com/authup/authup/issues/1743)) ([f36f70e](https://github.com/authup/authup/commit/f36f70e67fddbe7c37c8dff82075598757e39599))
* manage {user,robot,client}-basic-auth by configuration ([#1768](https://github.com/authup/authup/issues/1768)) ([2b66063](https://github.com/authup/authup/commit/2b66063ba24ef33dcfe6470801de1413c2f2aa04))
* migrated from vue-layout to vuecs ([387e1e9](https://github.com/authup/authup/commit/387e1e940c3db69e84ef507df987d1fb84ffe96c))
* migrated to bootstrap-vue-next v0.17 ([7d32617](https://github.com/authup/authup/commit/7d32617db8d78665e952eb0601996b740e9dd195))
* optimized pinia based store + renamed ability manager ([f309e99](https://github.com/authup/authup/commit/f309e99c93c73e5b5a217e207e706768106f9442))
* parse/check connection string fns ([4e497b0](https://github.com/authup/authup/commit/4e497b03b4940ce6d93129cb11c69599c1ccad22))
* prefix & reogranize components ([#1610](https://github.com/authup/authup/issues/1610)) ([0e4c6ee](https://github.com/authup/authup/commit/0e4c6eeacad42f5a3ca96e3172546e442480047b))
* refactor & simplify global cli ([#1603](https://github.com/authup/authup/issues/1603)) ([890456b](https://github.com/authup/authup/commit/890456bf7ffb85b80ed20f1a8bfa2e480b18a9e4))
* refactored configuration management ([#1598](https://github.com/authup/authup/issues/1598)) ([9ff87a4](https://github.com/authup/authup/commit/9ff87a4256b5b3af6b3f5e00de2942d68683ecaf))
* refactored domain event publishing + fixed cache invalidation ([#1928](https://github.com/authup/authup/issues/1928)) ([53f2fba](https://github.com/authup/authup/commit/53f2fbaeeb4190a48bb920bc4595fef27a4cf2d5))
* refactored service singleton usage ([#1933](https://github.com/authup/authup/issues/1933)) ([cbf2f58](https://github.com/authup/authup/commit/cbf2f5836d5f3bf4cd26ab0add44e78222d54602))
* reimplemented store,http-client,... installation & usage ([#1986](https://github.com/authup/authup/issues/1986)) ([ca5fc93](https://github.com/authup/authup/commit/ca5fc9395628a2a2bf1ea9b81265346ae6c603a2))
* remove permission name regex restriction ([#1754](https://github.com/authup/authup/issues/1754)) ([c81a249](https://github.com/authup/authup/commit/c81a2499fe48cdbe258cac89d6084cb777ac27fc))
* remove socket-client implementation ([#1915](https://github.com/authup/authup/issues/1915)) ([28f1cce](https://github.com/authup/authup/commit/28f1cce4190de8c429cee1f785300aa2868abfcd))
* reorganized code ([#1945](https://github.com/authup/authup/issues/1945)) ([f5622d3](https://github.com/authup/authup/commit/f5622d3d75c83bdbb5e89ef82ae5ce2aa56416e6))
* serialize/deserialize {user,role,identity-provider}-attribute values ([#1731](https://github.com/authup/authup/issues/1731)) ([2283cca](https://github.com/authup/authup/commit/2283cca200ced41305f430c6a73e954dfd89bbf5))
* simplified and enhanced ability-manager ([#1758](https://github.com/authup/authup/issues/1758)) ([641be51](https://github.com/authup/authup/commit/641be51163afedb296301f16e2ee127121e46796))
* simplified client socket manager interaction ([d31ccf5](https://github.com/authup/authup/commit/d31ccf5e3ca87c68f0edc52b7335ddf5ef73f39a))
* simplified role-,permission-,scope-form ([7b5cb4a](https://github.com/authup/authup/commit/7b5cb4af8420f50a2cb4b84f83fd5acd1d64f59d))
* simplified validation handling in login.vue component ([320e049](https://github.com/authup/authup/commit/320e0497572f5b30219e41cbd67523260b23b8fa))
* split log in access and error & adjust log levels for console transport ([4d291cb](https://github.com/authup/authup/commit/4d291cb80f04fae313a7151b3257e7b54af7e0a4))
* store email of identity-provider flow & optimized account creation ([df97c1a](https://github.com/authup/authup/commit/df97c1ad4cb0502bfbf16cdad34edc833ca522c7))
* translations for components ([#1914](https://github.com/authup/authup/issues/1914)) ([e713752](https://github.com/authup/authup/commit/e71375241c01b66626dced01021bc974d9166fa4))
* updated bootstrap-vue & refactored toast usage ([1b3ca45](https://github.com/authup/authup/commit/1b3ca45f0bc839c4dd29868c7b5ab1bfc186fcdb))
* use envix for environment variable interaction ([8d5a8fc](https://github.com/authup/authup/commit/8d5a8fc261cd34caea2a9d42222118cc54cef55f))
* use mysql2 driver package to support mysql v8 ([#1831](https://github.com/authup/authup/issues/1831)) ([d8fd28b](https://github.com/authup/authup/commit/d8fd28b9302bbf77ece1fb2837e2ada9510721cf))
* use rust bindings to speed up bcrypt and jsonwebtokens ([#1784](https://github.com/authup/authup/issues/1784)) ([3a1fcf3](https://github.com/authup/authup/commit/3a1fcf3705acce2564e4d3692e3161c6f1c5021d))
* validaiton severity implementation ([0e4d0a0](https://github.com/authup/authup/commit/0e4d0a0fd75847754a9b769121ef0f6703913cfa))


### Bug Fixes

* add explicit vnode typings for form components ([0248e40](https://github.com/authup/authup/commit/0248e407e1e36e90b073be560c8f5ec4fb134bd9))
* add prepublish build hook for ui package ([212dff0](https://github.com/authup/authup/commit/212dff031bb19ab908ebd9f26d17ea0e2e050103))
* allow authentication but not authorization with basic auth in production ([f8c9ac1](https://github.com/authup/authup/commit/f8c9ac1b7359ef7f7c632dfa59728bd64c2be8ff))
* bump locter to v2 & reset lock file ([d129f14](https://github.com/authup/authup/commit/d129f14fcfbd4e20b07d15dd87691452f0941842))
* client repository naming ([d213faa](https://github.com/authup/authup/commit/d213faaf6bee4b01ff36d149ad1b58f43c87e15d))
* client web scope list view ([b76cffb](https://github.com/authup/authup/commit/b76cffbe7f600cea2ca426e89112cf2247e210d0))
* column names for sqlite uniqueness enforcement should be based on property name ([5de8c5f](https://github.com/authup/authup/commit/5de8c5f27592e4b106dac7afda602a3c9fb43dd1))
* define key for action of relational resource assignments ([a7c3872](https://github.com/authup/authup/commit/a7c3872f8e1ed44a0d02a8a0f4162d201942b514))
* **deps:** bump @hapic/oauth2 from 2.4.0 to 2.4.1 ([#1628](https://github.com/authup/authup/issues/1628)) ([e963096](https://github.com/authup/authup/commit/e963096552ff0fca2e9685d6d7712d0d6f5202a7))
* **deps:** bump @hapic/oauth2 from 2.4.1 to 2.4.2 ([#1835](https://github.com/authup/authup/issues/1835)) ([d870a11](https://github.com/authup/authup/commit/d870a117850b1c0ccb3fbc988e43478d1d1cb826))
* **deps:** bump @hapic/vault from 2.3.1 to 2.3.2 ([#1629](https://github.com/authup/authup/issues/1629)) ([d9d3c25](https://github.com/authup/authup/commit/d9d3c25e46df759a34dbd393f01e0a84e8dfc9b9))
* **deps:** bump @hapic/vault from 2.3.2 to 2.3.3 ([#1836](https://github.com/authup/authup/issues/1836)) ([a51ef81](https://github.com/authup/authup/commit/a51ef81ccc04175cef233f1ea3836d6a3bca1b4d))
* **deps:** bump @node-rs/bcrypt from 1.10.0 to 1.10.1 ([#1810](https://github.com/authup/authup/issues/1810)) ([234deb1](https://github.com/authup/authup/commit/234deb191e60310c320018a33a0ed6cc43de98d7))
* **deps:** bump @node-rs/bcrypt from 1.10.2 to 1.10.4 ([#1925](https://github.com/authup/authup/issues/1925)) ([600c8fc](https://github.com/authup/authup/commit/600c8fce8c71a87ba88fed9c17ea1c4e3abfaa8c))
* **deps:** bump @node-rs/jsonwebtoken from 0.5.0 to 0.5.1 ([#1790](https://github.com/authup/authup/issues/1790)) ([fd1ceef](https://github.com/authup/authup/commit/fd1ceef63e8311becd8a4ed84950c652294d5d60))
* **deps:** bump @node-rs/jsonwebtoken from 0.5.1 to 0.5.2 ([#1809](https://github.com/authup/authup/issues/1809)) ([139c925](https://github.com/authup/authup/commit/139c925a6f9f5b44a9990c9118ced4323baab68a))
* **deps:** bump @node-rs/jsonwebtoken from 0.5.4 to 0.5.6 ([#1927](https://github.com/authup/authup/issues/1927)) ([afe82f6](https://github.com/authup/authup/commit/afe82f6babe4e9854b91534bf34d38c7a8ee21cc))
* **deps:** bump @routup/** dependencies ([63869b5](https://github.com/authup/authup/commit/63869b530c2859d9a19bbd77b80acdd1351c1a91))
* **deps:** bump @routup/basic from 1.3.0 to 1.3.1 ([#1636](https://github.com/authup/authup/issues/1636)) ([0e3acb1](https://github.com/authup/authup/commit/0e3acb146a984e795e63c32149862a0de14af2eb))
* **deps:** bump @routup/basic from 1.3.1 to 1.3.2 ([#1865](https://github.com/authup/authup/issues/1865)) ([7c00221](https://github.com/authup/authup/commit/7c0022156a488e4f9f9bef6cf12aa6d4e042a451))
* **deps:** bump @routup/decorators from 3.3.0 to 3.3.1 ([#1637](https://github.com/authup/authup/issues/1637)) ([4ee0314](https://github.com/authup/authup/commit/4ee031486e156b1def4e8dd887ce502552505f94))
* **deps:** bump @routup/decorators from 3.3.1 to 3.3.2 ([#1873](https://github.com/authup/authup/issues/1873)) ([0fdff25](https://github.com/authup/authup/commit/0fdff25b8dcf32ea7472983ca3795425b8d64993))
* **deps:** bump @routup/swagger from 2.3.0 to 2.3.1 ([#1581](https://github.com/authup/authup/issues/1581)) ([67416c6](https://github.com/authup/authup/commit/67416c69fe0c8839a855dbed3965c6e9aed6d200))
* **deps:** bump @routup/swagger from 2.3.1 to 2.3.2 ([#1635](https://github.com/authup/authup/issues/1635)) ([f889e38](https://github.com/authup/authup/commit/f889e3869b3cd8ddfa6c7329339de42a91d170d1))
* **deps:** bump @routup/swagger from 2.3.2 to 2.3.3 ([#1644](https://github.com/authup/authup/issues/1644)) ([c3dfa71](https://github.com/authup/authup/commit/c3dfa71509677b2dc368a721de311be7061ebe18))
* **deps:** bump @routup/swagger from 2.3.3 to 2.3.4 ([#1675](https://github.com/authup/authup/issues/1675)) ([5fb5373](https://github.com/authup/authup/commit/5fb537330b8113622b50989cdc736cead9841644))
* **deps:** bump @routup/swagger from 2.3.4 to 2.3.5 ([#1745](https://github.com/authup/authup/issues/1745)) ([0c8b7ab](https://github.com/authup/authup/commit/0c8b7ab35fd94f922d846539477cce5a3732c0b2))
* **deps:** bump @routup/swagger from 2.3.5 to 2.3.6 ([#1875](https://github.com/authup/authup/issues/1875)) ([cf13487](https://github.com/authup/authup/commit/cf134873f7c450e83b865620fdd65bc729089e78))
* **deps:** bump @types/jsonwebtoken from 9.0.3 to 9.0.4 ([#1444](https://github.com/authup/authup/issues/1444)) ([185bee1](https://github.com/authup/authup/commit/185bee120615e5c51a9d643b9af03d73c35e56d0))
* **deps:** bump @types/jsonwebtoken from 9.0.4 to 9.0.5 ([#1507](https://github.com/authup/authup/issues/1507)) ([598b9af](https://github.com/authup/authup/commit/598b9af61e739e74ace804941dc05f1cc79e6e14))
* **deps:** bump @types/jsonwebtoken from 9.0.5 to 9.0.6 ([#1777](https://github.com/authup/authup/issues/1777)) ([bec999f](https://github.com/authup/authup/commit/bec999fd1a17c1dea3578b0961e0937b51e4deca))
* **deps:** bump @types/nodemailer from 6.4.13 to 6.4.14 ([#1543](https://github.com/authup/authup/issues/1543)) ([b67c556](https://github.com/authup/authup/commit/b67c556bd5ef799d97456b67de5cfcb57ddeca1d))
* **deps:** bump @types/nodemailer from 6.4.14 to 6.4.15 ([#1946](https://github.com/authup/authup/issues/1946)) ([e3c9f7c](https://github.com/authup/authup/commit/e3c9f7ce5893c16ebe5e8aa3071cd09b93110a4b))
* **deps:** bump better-sqlite3 from 10.0.0 to 11.0.0 ([#2030](https://github.com/authup/authup/issues/2030)) ([0b65564](https://github.com/authup/authup/commit/0b65564c53357061e3f333ed906c13092e2a4d70))
* **deps:** bump better-sqlite3 from 9.0.0 to 9.1.1 ([#1547](https://github.com/authup/authup/issues/1547)) ([48e4c2a](https://github.com/authup/authup/commit/48e4c2aeb820928547eaed089e1497795b4e40a3))
* **deps:** bump better-sqlite3 from 9.2.2 to 9.3.0 ([#1662](https://github.com/authup/authup/issues/1662)) ([a1e8763](https://github.com/authup/authup/commit/a1e876332081e36b0b16fe7859cec2ba3463c7ab))
* **deps:** bump better-sqlite3 from 9.3.0 to 9.4.1 ([#1717](https://github.com/authup/authup/issues/1717)) ([6c587cc](https://github.com/authup/authup/commit/6c587cc31ad8c8476b3612891ed850d56202bbdc))
* **deps:** bump better-sqlite3 from 9.4.1 to 9.4.3 ([#1760](https://github.com/authup/authup/issues/1760)) ([fdfd877](https://github.com/authup/authup/commit/fdfd877364d7f86223f44504fb177b44769abc25))
* **deps:** bump better-sqlite3 from 9.4.3 to 9.4.5 ([#1868](https://github.com/authup/authup/issues/1868)) ([941324f](https://github.com/authup/authup/commit/941324f9b3cc2bfde7f2af816b681b5412618cd7))
* **deps:** bump better-sqlite3 from 9.5.0 to 9.6.0 ([#1935](https://github.com/authup/authup/issues/1935)) ([e835eff](https://github.com/authup/authup/commit/e835eff9e5de0a919cbb7117d7f5ce8cdc686916))
* **deps:** bump better-sqlite3 from 9.6.0 to 10.0.0 ([#2000](https://github.com/authup/authup/issues/2000)) ([776509c](https://github.com/authup/authup/commit/776509c702854326b9a75d43699503019530d247))
* **deps:** bump destr from 2.0.2 to 2.0.3 ([#1753](https://github.com/authup/authup/issues/1753)) ([b99ae15](https://github.com/authup/authup/commit/b99ae159d6eaae12985eb90d9fe74dfacf3d2d61))
* **deps:** bump dotenv from 16.3.1 to 16.4.1 ([#1678](https://github.com/authup/authup/issues/1678)) ([ba5421c](https://github.com/authup/authup/commit/ba5421c0226ead1660fbe70e7d1c1a642b5892bd))
* **deps:** bump dotenv from 16.4.1 to 16.4.4 ([#1728](https://github.com/authup/authup/issues/1728)) ([0952c01](https://github.com/authup/authup/commit/0952c013e5b26efece6f59974a5e584f64f97032))
* **deps:** bump dotenv from 16.4.4 to 16.4.5 ([#1750](https://github.com/authup/authup/issues/1750)) ([e19c93d](https://github.com/authup/authup/commit/e19c93da9757f9bdc9f3b93706545f5906c55271))
* **deps:** bump envix from 1.2.0 to 1.3.0 ([#1714](https://github.com/authup/authup/issues/1714)) ([c922704](https://github.com/authup/authup/commit/c9227042f021ac062fa7eeb36030d5aa9eda40ec))
* **deps:** bump envix from 1.3.0 to 1.5.0 ([#1718](https://github.com/authup/authup/issues/1718)) ([68158fe](https://github.com/authup/authup/commit/68158fe5d41cc710da780b7d558d6990e88e8936))
* **deps:** bump hapic from 2.4.0 to 2.5.0 ([#1627](https://github.com/authup/authup/issues/1627)) ([4adea8e](https://github.com/authup/authup/commit/4adea8e84bb0188cac35be82bca77379f32db7cd))
* **deps:** bump hapic from 2.5.0 to 2.5.1 ([#1834](https://github.com/authup/authup/issues/1834)) ([4f815b1](https://github.com/authup/authup/commit/4f815b1894e3fa793e6553cf04c710790ac730f1))
* **deps:** bump jose from 4.15.4 to 5.0.1 ([#1476](https://github.com/authup/authup/issues/1476)) ([980f794](https://github.com/authup/authup/commit/980f794bfc6fb438bd23c66ff64731ce4ae158ac))
* **deps:** bump jose from 5.0.1 to 5.1.0 ([#1490](https://github.com/authup/authup/issues/1490)) ([7017e1c](https://github.com/authup/authup/commit/7017e1c8dd56264835ed3d36ce9347201045f9d4))
* **deps:** bump jose from 5.1.0 to 5.1.1 ([#1524](https://github.com/authup/authup/issues/1524)) ([d4d2221](https://github.com/authup/authup/commit/d4d2221bd1f08e5a4c3d7401117b686e80ba08b4))
* **deps:** bump jose from 5.1.3 to 5.2.0 ([#1593](https://github.com/authup/authup/issues/1593)) ([b29f72d](https://github.com/authup/authup/commit/b29f72d1d89c87befb8efd5bd611d2dd78e165cf))
* **deps:** bump jose from 5.2.0 to 5.2.2 ([#1720](https://github.com/authup/authup/issues/1720)) ([30a5d75](https://github.com/authup/authup/commit/30a5d75316bb314e228449216084e9732773b53f))
* **deps:** bump jose from 5.2.2 to 5.2.3 ([#1802](https://github.com/authup/authup/issues/1802)) ([a7cf915](https://github.com/authup/authup/commit/a7cf915cfe7d7a8256f6641680068839df3c081a))
* **deps:** bump jose from 5.2.3 to 5.2.4 ([#1879](https://github.com/authup/authup/issues/1879)) ([0348eed](https://github.com/authup/authup/commit/0348eed14090255b4a4b5526fbd830c20cf7c71d))
* **deps:** bump jose from 5.2.4 to 5.3.0 ([#1979](https://github.com/authup/authup/issues/1979)) ([231f1b6](https://github.com/authup/authup/commit/231f1b6dde1e9567b2586ff77ab05867c51d416e))
* **deps:** bump jose from 5.3.0 to 5.4.0 ([#2032](https://github.com/authup/authup/issues/2032)) ([64a9737](https://github.com/authup/authup/commit/64a9737b7317e9dfb04d8b542dad29e495306289))
* **deps:** bump locter from 1.2.3 to 1.3.0 ([#1632](https://github.com/authup/authup/issues/1632)) ([6c1ced2](https://github.com/authup/authup/commit/6c1ced2a309a3719970a837c07459511a9084e48))
* **deps:** bump locter from 2.0.2 to 2.1.0 ([#1855](https://github.com/authup/authup/issues/1855)) ([3628d76](https://github.com/authup/authup/commit/3628d76c0f5e7722bb6809cd8cab7228b1509850))
* **deps:** bump mysql2 from 3.9.3 to 3.9.4 ([#1883](https://github.com/authup/authup/issues/1883)) ([c5118a7](https://github.com/authup/authup/commit/c5118a75a3ab154b3acc30fd4dca938f64091cdf))
* **deps:** bump mysql2 from 3.9.5 to 3.9.6 ([#1905](https://github.com/authup/authup/issues/1905)) ([5d9cbd3](https://github.com/authup/authup/commit/5d9cbd3219a32cd09284be62265b73396a5325e8))
* **deps:** bump node-cron and @types/node-cron ([#1505](https://github.com/authup/authup/issues/1505)) ([9ab22c6](https://github.com/authup/authup/commit/9ab22c6a3c9d895b6115b6075d5fcbc1594020a9))
* **deps:** bump nodemailer and @types/nodemailer ([#1448](https://github.com/authup/authup/issues/1448)) ([026830c](https://github.com/authup/authup/commit/026830c71255d400ba24584b390012cc79cd136a))
* **deps:** bump nodemailer from 6.9.11 to 6.9.12 ([#1806](https://github.com/authup/authup/issues/1806)) ([fe74227](https://github.com/authup/authup/commit/fe74227be3ae7327a9fb56e947d5c0ff16c6a831))
* **deps:** bump nodemailer from 6.9.12 to 6.9.13 ([#1830](https://github.com/authup/authup/issues/1830)) ([665d29c](https://github.com/authup/authup/commit/665d29c35312bcb956698316fcee1b63500301cf))
* **deps:** bump nodemailer from 6.9.7 to 6.9.8 ([#1607](https://github.com/authup/authup/issues/1607)) ([e44fcfa](https://github.com/authup/authup/commit/e44fcfa4ce2658d54cf32b781b1290c8fdc4731a))
* **deps:** bump nodemailer from 6.9.8 to 6.9.9 ([#1694](https://github.com/authup/authup/issues/1694)) ([544553d](https://github.com/authup/authup/commit/544553d72eb7e369f05b0a471e3c55733923b129))
* **deps:** bump nodemailer from 6.9.9 to 6.9.10 ([#1759](https://github.com/authup/authup/issues/1759)) ([da57ff5](https://github.com/authup/authup/commit/da57ff5ffe82c98eef4669a697376d0600e3d38b))
* **deps:** bump pathe from 1.1.1 to 1.1.2 ([#1639](https://github.com/authup/authup/issues/1639)) ([50f631b](https://github.com/authup/authup/commit/50f631b600a7d774f212b9a67883d5a5b139555c))
* **deps:** bump pg from 8.11.3 to 8.11.5 ([#1856](https://github.com/authup/authup/issues/1856)) ([8cb11c7](https://github.com/authup/authup/commit/8cb11c77c6857e62dffebe30f643e97f60cfe783))
* **deps:** bump reflect-metadata from 0.1.14 to 0.2.1 ([#1575](https://github.com/authup/authup/issues/1575)) ([96e97de](https://github.com/authup/authup/commit/96e97de2382323658b231ce4e5051e14762ed796))
* **deps:** bump reflect-metadata from 0.2.1 to 0.2.2 ([#1841](https://github.com/authup/authup/issues/1841)) ([ee73bf7](https://github.com/authup/authup/commit/ee73bf792bd64e34474ac7c9e61df9047f96da2c))
* **deps:** bump routup from 3.1.0 to 3.2.0 ([#1498](https://github.com/authup/authup/issues/1498)) ([698bd3e](https://github.com/authup/authup/commit/698bd3e317fa768b1dbe6ac8607f2632168c5ca2))
* **deps:** bump routup from 3.2.0 to 3.3.0 ([#1847](https://github.com/authup/authup/issues/1847)) ([3f80b81](https://github.com/authup/authup/commit/3f80b8167906085a4d4ecf7002867c10215dc45f))
* **deps:** bump smob from 1.4.1 to 1.5.0 ([#1843](https://github.com/authup/authup/issues/1843)) ([4741a8a](https://github.com/authup/authup/commit/4741a8a93ea069fe4fcb7ab897d789414e372d69))
* **deps:** bump typeorm from 0.3.17 to 0.3.19 ([#1613](https://github.com/authup/authup/issues/1613)) ([34aaa01](https://github.com/authup/authup/commit/34aaa01ba9c5e6a9849c827875130cc3692888d6))
* **deps:** bump typeorm from 0.3.19 to 0.3.20 ([#1677](https://github.com/authup/authup/issues/1677)) ([e929396](https://github.com/authup/authup/commit/e929396712c0618353aff39cae3043ab9f0e585b))
* **deps:** bump typeorm-extension from 3.0.2 to 3.1.0 ([#1447](https://github.com/authup/authup/issues/1447)) ([1325522](https://github.com/authup/authup/commit/13255222e9859362977e31f7abc29ec25df7acc2))
* **deps:** bump typeorm-extension from 3.1.0 to 3.1.1 ([#1458](https://github.com/authup/authup/issues/1458)) ([4b18e48](https://github.com/authup/authup/commit/4b18e481c604fa4517db7aa61d618ae91ce95e9a))
* **deps:** bump typeorm-extension from 3.2.0 to 3.3.0 ([#1642](https://github.com/authup/authup/issues/1642)) ([55ee6a5](https://github.com/authup/authup/commit/55ee6a5cd62f890ffdb294ec38dfc75c36ec5a64))
* **deps:** bump typeorm-extension from 3.3.0 to 3.4.0 ([#1674](https://github.com/authup/authup/issues/1674)) ([87ca11b](https://github.com/authup/authup/commit/87ca11b0dbd5fa474cda0a61efaff60f30aec047))
* **deps:** bump typeorm-extension from 3.4.0 to 3.5.0 ([#1724](https://github.com/authup/authup/issues/1724)) ([b95f0bc](https://github.com/authup/authup/commit/b95f0bcb1261f444429919f0108afced24551a51))
* **deps:** bump typeorm-extension from 3.5.0 to 3.5.1 ([#1884](https://github.com/authup/authup/issues/1884)) ([f349c80](https://github.com/authup/authup/commit/f349c80dbd6d3b143041407d3c51c174470ac3cb))
* **deps:** bump winston from 3.11.0 to 3.12.0 ([#1794](https://github.com/authup/authup/issues/1794)) ([ab2a496](https://github.com/authup/authup/commit/ab2a4966577a662a68aa7caff813bb16e8c46301))
* **deps:** bump winston from 3.12.0 to 3.13.0 ([#1833](https://github.com/authup/authup/issues/1833)) ([7c9766c](https://github.com/authup/authup/commit/7c9766cef39343dff6276774166fef512333b62f))
* **deps:** bump zod from 3.22.4 to 3.22.5 ([#1912](https://github.com/authup/authup/issues/1912)) ([366b48e](https://github.com/authup/authup/commit/366b48e952f10b98ffe4f4885bf0b03bba185884))
* **deps:** bump zod from 3.23.0 to 3.23.7 ([#1958](https://github.com/authup/authup/issues/1958)) ([0cf64ca](https://github.com/authup/authup/commit/0cf64ca8f9a63e253e32c011c050e5c45b260f88))
* **deps:** bump zod from 3.23.7 to 3.23.8 ([#1962](https://github.com/authup/authup/issues/1962)) ([25f63cb](https://github.com/authup/authup/commit/25f63cb29e9bcd1f3e5a8eb0cfdd27f95f4912fc))
* docker entrypoint ([12b15e4](https://github.com/authup/authup/commit/12b15e4d89c42fc86f13e3804765c1d674f15e7f))
* don't bundle pinia in client-web-kit dist ([ba12cef](https://github.com/authup/authup/commit/ba12cef41dbe89c50572573a8422e13c6ad061fe))
* encforcing entity unique constraints on create/update operation ([a9680df](https://github.com/authup/authup/commit/a9680df90c7f24bc463051068f8afba3493c36b7))
* import utils form kit package ([15465b3](https://github.com/authup/authup/commit/15465b3a766cf66a9a5614aac181a307f1794025))
* include .nuxt directory for publishing ([adc8101](https://github.com/authup/authup/commit/adc8101f91da1a12aceb22a8964df7241fda086b))
* keys in build config fn ([b8deb00](https://github.com/authup/authup/commit/b8deb0017b3b94c8bcf81402b60e077c5622c2ce))
* ldap identity-provider login flow + added idp ldap test suite ([bc78964](https://github.com/authup/authup/commit/bc7896472d4840a9197ef716ead1c4344c2f1679))
* log any server error with cause ([ba40d14](https://github.com/authup/authup/commit/ba40d141340a3a4bcab2e48002f4be1aa147cfc2))
* maxAge assignment of refresh- & access-token ([5f112a0](https://github.com/authup/authup/commit/5f112a001f484cc81b2af9ccc928791829777efd))
* minor changes to include package as release-candidate ([7b2da27](https://github.com/authup/authup/commit/7b2da274054c9ee2f722771739654ccc54c2001d))
* minor cleanup for jwt sign/verify & remove unnecessary dependencies ([8ca8600](https://github.com/authup/authup/commit/8ca8600b9ebf635b6cacd30ce246a640ed507c25))
* minor enhancement for vue installer ([166b912](https://github.com/authup/authup/commit/166b9121041c3cb2968475c92a0057c0a04022ad))
* minor optimization for client-manager ([e5dbf87](https://github.com/authup/authup/commit/e5dbf87cff294bc7562306a2fc4fe430391fbbf2))
* minor type enhancement for layout navigation class ([fd3b168](https://github.com/authup/authup/commit/fd3b1686acc38f42873070b80a3d9c0048207604))
* only log non 400/500 status code in dev and test env ([cff84e0](https://github.com/authup/authup/commit/cff84e0cc1900d827d3df5a80002851aa2a6a7f6))
* package name of plugin packages ([2c8a5ca](https://github.com/authup/authup/commit/2c8a5cab37b9483af57f94151e9a43b9d4decb10))
* paring of server core options ([ac5709f](https://github.com/authup/authup/commit/ac5709ffa867db28b4fdea0ebd0aef5d8a55c9f9))
* permission restriction in identity-provider routes ([18077d3](https://github.com/authup/authup/commit/18077d3c7684ec600da2d1b43fac0d1785d9def2))
* relational resource componentns slot rendering ([b28de46](https://github.com/authup/authup/commit/b28de468f87a73b5402ee113f5a3caa11283bf5e))
* remove env.ts~ ([e2d68df](https://github.com/authup/authup/commit/e2d68dfee5238f6a9311ad6adab8d0796fd42960))
* remove nuxt module for loading configuration file ([3ad5f8c](https://github.com/authup/authup/commit/3ad5f8ca00ecbefb79ba41ea0784e6a36e38492a))
* remove osbolete translatorLocale component property ([4ef5be9](https://github.com/authup/authup/commit/4ef5be998f7799c6daff4e1426352591d39ca521))
* remove proxy sub-module ([d52cd63](https://github.com/authup/authup/commit/d52cd63864ab32a3035ba803487de413ccad3df7))
* remove unnecessary pinia option parameter ([e2b9124](https://github.com/authup/authup/commit/e2b9124768c1077a816c47a93a3cb2b5843ff991))
* robot integrity http handler ([ba5e08e](https://github.com/authup/authup/commit/ba5e08e5aa725760b37033f2fdac0bf97ddcef5a))
* setting publicURL to swagger http middleware ([d5eabbd](https://github.com/authup/authup/commit/d5eabbd2c0fbf020ed0dd7c698e7be59f395feff))
* stricter implementation of ldap resolveDn fn ([135e66b](https://github.com/authup/authup/commit/135e66b6fecbbd312f23b9e337c95e7d60c1b169))
* throwing error on token decoding issue ([1617abe](https://github.com/authup/authup/commit/1617abe754d0dec9ad93867ffa0271a33f7c05dd))
* throwing token error ([35663eb](https://github.com/authup/authup/commit/35663eb994ee18980298b173afb31c2983a9c91d))
* typings in translator + updated vuelidate ([0e1a8e8](https://github.com/authup/authup/commit/0e1a8e8e0418324db43dc0e437c8b69af253f8bb))
* unset cookie for domain in production ([112031b](https://github.com/authup/authup/commit/112031bbb6acade41e1cb1d64f1a67a5f14f67ec))
* use consts for custom vuelidate rules ([4f1bb7c](https://github.com/authup/authup/commit/4f1bb7c3181827cd5c564cac8c5021e6f252e838))
* use read-int instead of read-number ([cb01c5e](https://github.com/authup/authup/commit/cb01c5e1fe59008fcd792f04ce581ec10254538d))
* use store access in page components ([8d75d0d](https://github.com/authup/authup/commit/8d75d0dca0614e099abf3ff6febd532b694c7643))
* version range in peer dependency section for internal packages ([ef95901](https://github.com/authup/authup/commit/ef9590163463f1cc8c230f12d315ecc44b9c3454))


### Reverts

* "chore: remove node-workspace plugin" ([a890d63](https://github.com/authup/authup/commit/a890d6310b60d9c5777a93d6f2e5b3b7c5146986))

## [1.0.0-beta.15](https://github.com/authup/authup/compare/v1.0.0-beta.14...v1.0.0-beta.15) (2024-05-13)


### Bug Fixes

* don't bundle pinia in client-web-kit dist ([ba12cef](https://github.com/authup/authup/commit/ba12cef41dbe89c50572573a8422e13c6ad061fe))

## [1.0.0-beta.14](https://github.com/authup/authup/compare/v1.0.0-beta.13...v1.0.0-beta.14) (2024-05-13)


### Features

* allow passing pinia instance to client-web-kit package ([e664b37](https://github.com/authup/authup/commit/e664b373eb1aca54cb5b4104d2a8c106e98e22ca))


### Bug Fixes

* import utils form kit package ([15465b3](https://github.com/authup/authup/commit/15465b3a766cf66a9a5614aac181a307f1794025))

## [1.0.0-beta.13](https://github.com/authup/authup/compare/v1.0.0-beta.12...v1.0.0-beta.13) (2024-05-13)


### Features

* enable local/global permissions & unqiueness by name + realm_id ([#1985](https://github.com/authup/authup/issues/1985)) ([56b366a](https://github.com/authup/authup/commit/56b366af26b63e41c75080800e8c8cf638f2813b))
* enhance logger formatting ([85011d5](https://github.com/authup/authup/commit/85011d53d8f27f733d4f6ef46b99112473efa3ee))
* optimized pinia based store + renamed ability manager ([f309e99](https://github.com/authup/authup/commit/f309e99c93c73e5b5a217e207e706768106f9442))
* reimplemented store,http-client,... installation & usage ([#1986](https://github.com/authup/authup/issues/1986)) ([ca5fc93](https://github.com/authup/authup/commit/ca5fc9395628a2a2bf1ea9b81265346ae6c603a2))
* simplified role-,permission-,scope-form ([7b5cb4a](https://github.com/authup/authup/commit/7b5cb4af8420f50a2cb4b84f83fd5acd1d64f59d))


### Bug Fixes

* **deps:** bump jose from 5.2.4 to 5.3.0 ([#1979](https://github.com/authup/authup/issues/1979)) ([231f1b6](https://github.com/authup/authup/commit/231f1b6dde1e9567b2586ff77ab05867c51d416e))
* encforcing entity unique constraints on create/update operation ([a9680df](https://github.com/authup/authup/commit/a9680df90c7f24bc463051068f8afba3493c36b7))
* minor changes to include package as release-candidate ([7b2da27](https://github.com/authup/authup/commit/7b2da274054c9ee2f722771739654ccc54c2001d))


### Reverts

* "chore: remove node-workspace plugin" ([a890d63](https://github.com/authup/authup/commit/a890d6310b60d9c5777a93d6f2e5b3b7c5146986))

## [0.45.1](https://github.com/authup/authup/compare/v0.45.0...v0.45.1) (2023-10-23)


### Bug Fixes

* include .nuxt directory for publishing ([adc8101](https://github.com/authup/authup/commit/adc8101f91da1a12aceb22a8964df7241fda086b))





# [0.45.0](https://github.com/authup/authup/compare/v0.44.0...v0.45.0) (2023-10-23)


### Bug Fixes

* **deps:** bump @types/jsonwebtoken from 9.0.3 to 9.0.4 ([#1444](https://github.com/authup/authup/issues/1444)) ([185bee1](https://github.com/authup/authup/commit/185bee120615e5c51a9d643b9af03d73c35e56d0))
* **deps:** bump better-sqlite3 from 8.7.0 to 9.0.0 ([#1422](https://github.com/authup/authup/issues/1422)) ([ad64135](https://github.com/authup/authup/commit/ad64135aadfb4c08166de5aac75dfd4f34a5fc6f))
* **deps:** bump jose from 4.15.2 to 4.15.4 ([#1431](https://github.com/authup/authup/issues/1431)) ([26d5835](https://github.com/authup/authup/commit/26d58351c10e0c795f1aaca700ea193cdcbc1e72))
* **deps:** bump nodemailer and @types/nodemailer ([#1448](https://github.com/authup/authup/issues/1448)) ([026830c](https://github.com/authup/authup/commit/026830c71255d400ba24584b390012cc79cd136a))
* **deps:** bump nodemailer from 6.9.5 to 6.9.6 ([#1418](https://github.com/authup/authup/issues/1418)) ([bf4eb3d](https://github.com/authup/authup/commit/bf4eb3de649e89b1585bdced3af5a81bdd3eb365))
* **deps:** bump typeorm-extension from 3.0.2 to 3.1.0 ([#1447](https://github.com/authup/authup/issues/1447)) ([1325522](https://github.com/authup/authup/commit/13255222e9859362977e31f7abc29ec25df7acc2))
* **deps:** bump winston from 3.10.0 to 3.11.0 ([#1420](https://github.com/authup/authup/issues/1420)) ([834e4f1](https://github.com/authup/authup/commit/834e4f19601ea5aa918378aeb8371c5f54e1f556))


### Features

* bump routup and plugins ([d44c33e](https://github.com/authup/authup/commit/d44c33e8cebd6bed0f5414774aa02e632a327e73))





# [0.44.0](https://github.com/authup/authup/compare/v0.42.0...v0.44.0) (2023-10-07)


### Bug Fixes

* add missing build step in release job ([25f93e6](https://github.com/authup/authup/commit/25f93e640d111b79cad966938df4783cca63ac08))
* error status code comparision range ([9013350](https://github.com/authup/authup/commit/9013350e8dd04d6bb9ce57c1a5ca96d42f317059))
* exposing client errors via API ([00098fb](https://github.com/authup/authup/commit/00098fb0971247f2748b928942d0aa169190e7b9))


### Features

* enhance removing duplicte slashes ([9dd17b2](https://github.com/authup/authup/commit/9dd17b26ebf0ab9e7a776dedc6736069e4221fd7))





# [0.43.0](https://github.com/authup/authup/compare/v0.42.0...v0.43.0) (2023-10-05)


### Bug Fixes

* add missing build step in release job ([25f93e6](https://github.com/authup/authup/commit/25f93e640d111b79cad966938df4783cca63ac08))


### Features

* enhance removing duplicte slashes ([ee3302b](https://github.com/authup/authup/commit/ee3302b019c4c87e21fc9fb377e08d0ef8020a55))





# [0.42.0](https://github.com/authup/authup/compare/v0.41.0...v0.42.0) (2023-10-05)


### Bug Fixes

* **deps:** bump @types/jsonwebtoken from 9.0.2 to 9.0.3 ([#1387](https://github.com/authup/authup/issues/1387)) ([67869f4](https://github.com/authup/authup/commit/67869f4fa471bc4a983ba12803a086fb09c60555))
* **deps:** bump @types/nodemailer from 6.4.10 to 6.4.11 ([#1395](https://github.com/authup/authup/issues/1395)) ([21151e6](https://github.com/authup/authup/commit/21151e6d22365032c8e7f73eaa500f290f3e35af))
* **deps:** bump better-sqlite3 from 8.6.0 to 8.7.0 ([#1403](https://github.com/authup/authup/issues/1403)) ([477802e](https://github.com/authup/authup/commit/477802e7a1463ffee0b5183ccae390e30d446f3e))
* **deps:** bump jose from 4.14.6 to 4.15.2 ([#1399](https://github.com/authup/authup/issues/1399)) ([1c34f29](https://github.com/authup/authup/commit/1c34f29d2ce942a57b1902483ffed976a029d436))
* **deps:** bump routup to v2.0 ([aff4988](https://github.com/authup/authup/commit/aff49883ff3ee0c728a34f5ecf9fc6b7d1cbef64))
* **deps:** bump typeorm-extension from 3.0.1 to 3.0.2 ([#1367](https://github.com/authup/authup/issues/1367)) ([02f8743](https://github.com/authup/authup/commit/02f8743ebde1b6db07150fb7b2ca56c55540aaa4))
* **deps:** bump zod from 3.22.2 to 3.22.3 ([#1386](https://github.com/authup/authup/issues/1386)) ([1663dc8](https://github.com/authup/authup/commit/1663dc845aa8235db9f73aaa9c5dd1324da87f03))
* **deps:** bump zod from 3.22.3 to 3.22.4 ([#1404](https://github.com/authup/authup/issues/1404)) ([abcedb9](https://github.com/authup/authup/commit/abcedb929cff68c3c6105b023563fd30d7c4119d))


### Features

* bump routup to v3.0 ([f46f066](https://github.com/authup/authup/commit/f46f0661923a64b392fd62a845a5bab9a2f0891c))





# [0.41.0](https://github.com/authup/authup/compare/v0.40.3...v0.41.0) (2023-09-01)


### Bug Fixes

* allways set migrations folder for datasource options ([e49199c](https://github.com/authup/authup/commit/e49199c9f996bfb8e72a73809837d2e8eb23cf17))
* data-source options migration path ([582f8c6](https://github.com/authup/authup/commit/582f8c62e379b7ce0097ab4a857722c012746c85))
* **deps:** bump @ebec/http from 1.1.0 to 1.1.1 ([#1343](https://github.com/authup/authup/issues/1343)) ([2e92c03](https://github.com/authup/authup/commit/2e92c03836b087e3a4499951f5e6f1032f5bb113))
* **deps:** bump better-sqlite3 from 8.5.1 to 8.5.2 ([#1352](https://github.com/authup/authup/issues/1352)) ([1216567](https://github.com/authup/authup/commit/121656768c349141466e78066048bc55d10124cc))
* **deps:** bump hapic to v2.3.0 ([23d59bd](https://github.com/authup/authup/commit/23d59bd02f09ffbdfbae7534914b7004894b1b52))
* **deps:** bump jsonwebtoken from 9.0.1 to 9.0.2 ([#1349](https://github.com/authup/authup/issues/1349)) ([deb63e5](https://github.com/authup/authup/commit/deb63e58a11c3be190fad399039e04136b752131))
* **deps:** bump zod from 3.22.1 to 3.22.2 ([#1346](https://github.com/authup/authup/issues/1346)) ([584e804](https://github.com/authup/authup/commit/584e804fb2f6ac4288297ccf2814abff82dce328))
* keep original argument order of provide pattern ([13b6f05](https://github.com/authup/authup/commit/13b6f05e18bb87d2ef15424e640321002c308a99))
* move translator sub module ([93f0b37](https://github.com/authup/authup/commit/93f0b37519b7a9508334a0abe7805e4b61081865))


### Features

* ensure singleton instance is not injected yet ([31d0e31](https://github.com/authup/authup/commit/31d0e3115d0feedc3a0cc4f097835cd52b2f44a8))





## [0.40.3](https://github.com/authup/authup/compare/v0.40.2...v0.40.3) (2023-08-21)


### Bug Fixes

* renamed socket-manager utility functions ([cce9584](https://github.com/authup/authup/commit/cce95848120cfa7b35d7829c9cda69c1157d48d5))
* set busy as list-meta property ([69af5f1](https://github.com/authup/authup/commit/69af5f14bc5a8a931f7c7fab9c5a8e235d0e9602))





## [0.40.2](https://github.com/authup/authup/compare/v0.40.1...v0.40.2) (2023-08-20)


### Bug Fixes

* cleanup list sub-module ([132bcbf](https://github.com/authup/authup/commit/132bcbff2387b6eefe7afd729be4cc90358067db))
* **deps:** bump better-sqlite3 from 8.5.0 to 8.5.1 ([#1318](https://github.com/authup/authup/issues/1318)) ([f70d222](https://github.com/authup/authup/commit/f70d22243a405c6417cc0f6b0f6808b9e852a2c7))
* **deps:** bump pg from 8.11.2 to 8.11.3 ([#1321](https://github.com/authup/authup/issues/1321)) ([8907b24](https://github.com/authup/authup/commit/8907b24609478fa5bdc063f78bbc3bff5dd050ea))
* list total entries incr/decr ([fbf0a17](https://github.com/authup/authup/commit/fbf0a17a5c2eb931e501eb58d7d38a317a0c8706))
* module exports + simplified applying pagination meta ([7f233e5](https://github.com/authup/authup/commit/7f233e50029ca74be5c4dd804ac5b99067ed4f76))
* remove unnecessary watcher ([2f6beef](https://github.com/authup/authup/commit/2f6beef89d4dc4ab40a6afd47cfc0d241cf36b07))
* renamed list-query to list-meta + restructured meta type ([6abb3fd](https://github.com/authup/authup/commit/6abb3fd9122244de0e84afb9094d04e1f35bf0fd))





## [0.40.1](https://github.com/authup/authup/compare/v0.40.0...v0.40.1) (2023-08-16)


### Bug Fixes

* **deps:** bump bcrypt from 5.1.0 to 5.1.1 ([#1314](https://github.com/authup/authup/issues/1314)) ([d0f6068](https://github.com/authup/authup/commit/d0f6068f7599d788e5ec1ede924ffe0d9089bbb0))
* **deps:** bump pg from 8.11.1 to 8.11.2 ([#1315](https://github.com/authup/authup/issues/1315)) ([7120c9c](https://github.com/authup/authup/commit/7120c9c3ed3157ce5466ab1e24aa4ecb101baa53))
* **deps:** bump typeorm-extension from 3.0.0 to 3.0.1 ([#1309](https://github.com/authup/authup/issues/1309)) ([f188501](https://github.com/authup/authup/commit/f188501116f6312e60dbb96167cb6f257461b54f))
* **deps:** bump zod from 3.21.4 to 3.22.1 ([#1312](https://github.com/authup/authup/issues/1312)) ([976bdf5](https://github.com/authup/authup/commit/976bdf54059da4d47d10eab2402ac5abced77f84))
* remove explicit dependency to pinia ([0e26dd7](https://github.com/authup/authup/commit/0e26dd7fa6a97caee1428ebd9b82ecc363030641))
* vue type imports ([93d8ada](https://github.com/authup/authup/commit/93d8ada1b85659bc9de3ec621fb69fb7c60ebb24))





# [0.40.0](https://github.com/authup/authup/compare/v0.39.1...v0.40.0) (2023-08-15)


### Bug Fixes

* api-client/store usage with provide & inject ([779a0ff](https://github.com/authup/authup/commit/779a0ff6a0ef143b11e6e4b155d2a0928724d01f))
* **deps:** bump @types/nodemailer from 6.4.8 to 6.4.9 ([#1284](https://github.com/authup/authup/issues/1284)) ([29c2a2d](https://github.com/authup/authup/commit/29c2a2dfc209ddcf9718572b77caed7f69c3c747))
* **deps:** bump locter from 1.2.0 to 1.2.1 ([#1283](https://github.com/authup/authup/issues/1283)) ([c490e3e](https://github.com/authup/authup/commit/c490e3e7bc3292dfaf88a39508ef5a3dc21654ce))
* **deps:** bump typeorm-extension to v3 ([8bf3d9a](https://github.com/authup/authup/commit/8bf3d9a6ba9fc79c5e9cffca08b336603d82dc73))
* minor cleanup + enhance vue install fn ([5c6eb53](https://github.com/authup/authup/commit/5c6eb537ecdd65c17c460217263edaa450ef9cfc))
* remove explicit component naming + proper renderError usage for entity-manager ([71d3e0b](https://github.com/authup/authup/commit/71d3e0bf3f87fa9698d3f80cea8cbaa51617e5a0))


### Features

* implemmented socket manager + refactored entiy-{list,manager} ([b6ddb51](https://github.com/authup/authup/commit/b6ddb513a89d495e7a86dc9e5a41eabc23db44a8))
* simplified entity assign actions ([c22ab45](https://github.com/authup/authup/commit/c22ab4528b1df0e81500bfdc59ab6bcf08517a08))





## [0.39.1](https://github.com/authup/authup/compare/v0.39.0...v0.39.1) (2023-07-22)


### Bug Fixes

* **deps:** bump better-sqlite3 from 8.4.0 to 8.5.0 ([#1275](https://github.com/authup/authup/issues/1275)) ([f7ea369](https://github.com/authup/authup/commit/f7ea36936dd4058a2761cffa024d182c07f4e7ce))
* **deps:** bump locter from 1.1.2 to 1.2.0 ([#1274](https://github.com/authup/authup/issues/1274)) ([e17da05](https://github.com/authup/authup/commit/e17da057d7c612654ddc7c333f0a8daec0a2d488))
* **deps:** bump nodemailer from 6.9.3 to 6.9.4 ([#1276](https://github.com/authup/authup/issues/1276)) ([3d9c686](https://github.com/authup/authup/commit/3d9c6864c88ccb5c01801fb7a2d9680c6103d218))
* **deps:** bump routup from 1.0.1 to 1.0.2 ([#1270](https://github.com/authup/authup/issues/1270)) ([ddc541b](https://github.com/authup/authup/commit/ddc541b8196719cfb39fb3c60d99f185569d22e6))
* **deps:** bump typeorm-extension to v3.0.0-alpha.8 ([f77c239](https://github.com/authup/authup/commit/f77c239424ce41193c0099d9733aec32480273bb))
* migration location for non lazy execution ([4663b58](https://github.com/authup/authup/commit/4663b584c682daf38606b350a8970d86cabe8cb1))





# [0.39.0](https://github.com/authup/authup/compare/v0.38.0...v0.39.0) (2023-07-18)


### Bug Fixes

* **deps:** bump consola from 3.2.2 to 3.2.3 ([#1242](https://github.com/authup/authup/issues/1242)) ([ca7dc53](https://github.com/authup/authup/commit/ca7dc53d41416e25db9aaee671653b026a011951))
* **deps:** bump jsonwebtoken from 9.0.0 to 9.0.1 ([#1251](https://github.com/authup/authup/issues/1251)) ([5774121](https://github.com/authup/authup/commit/5774121066c4b41b1362f2fdbdea87c2161192e2))
* **deps:** bump semver and @commitlint/is-ignored ([#1268](https://github.com/authup/authup/issues/1268)) ([0f193a1](https://github.com/authup/authup/commit/0f193a1d3c3446f1c7cbe93c9f4ff659f79b9ec3))
* **deps:** bump semver from 5.7.1 to 5.7.2 ([#1254](https://github.com/authup/authup/issues/1254)) ([f0eec90](https://github.com/authup/authup/commit/f0eec9089e790effd8f89f069f016f7aadfbbd00))
* **deps:** bump winston from 3.9.0 to 3.10.0 ([#1252](https://github.com/authup/authup/issues/1252)) ([865d44d](https://github.com/authup/authup/commit/865d44deaebb66f9357f4f5ca1b3dca247bba1dd))
* env parse and apply for client-ui via cli service ([135f85c](https://github.com/authup/authup/commit/135f85c7abbad39d67ee0eb600503bb90d32becf))
* identity-provider fields components ([8682424](https://github.com/authup/authup/commit/8682424187a473198041f9188b75e5284ae68258))
* oauth2 github identity-provider workflow ([f6843e2](https://github.com/authup/authup/commit/f6843e2957224f87ff8cd2dc44a94623afc84016))
* only require identity-provider protocol or protocol-config ([5caacf4](https://github.com/authup/authup/commit/5caacf4abcefe701805bf22f5b36d5488fe5c9ce))
* rename identity-provider protocol_config column to preset ([bf4020e](https://github.com/authup/authup/commit/bf4020e7033de7584fb3f27a4b58452afd8a6eeb))
* rename realm column drop_able to built_in ([dd93239](https://github.com/authup/authup/commit/dd932393ba7391b9b0196dc3bbb63718a1f89ec0))
* simplify imports + better defaults for list-controls ([870cd0b](https://github.com/authup/authup/commit/870cd0b5a5a6925a059d29748d844b4e544ca20b))


### Features

* better typing and structure for entity-{list,manager} ([abbfe43](https://github.com/authup/authup/commit/abbfe43587a02e8b0a6c4b3fd5ad10379a24acc4))
* extended identity-provider form to manage protocols and protocol-configs ([0d01e7f](https://github.com/authup/authup/commit/0d01e7f49510722ec3fdd32050c22d64f931e478))
* implemented (social)login flow for identity provider authorization & redirect ([8db22c9](https://github.com/authup/authup/commit/8db22c9ef7adb29487c3bb6068ed34c53a7670b9))
* implemented entity-manager + created domain entity components ([391969d](https://github.com/authup/authup/commit/391969d4c4ba0abd325a2fbc032da4eef0eab66c))
* initial social login provider configuration ([5a17ebf](https://github.com/authup/authup/commit/5a17ebf24e6fb4339f8ba96f95924ab3a4e944ab))
* renamed and restructured domain-list to entity-list ([fa75fd8](https://github.com/authup/authup/commit/fa75fd881894af1abccb2d27fc7594b89bb8e228))
* split identity-provider form fields + additional utitlity components ([a50a695](https://github.com/authup/authup/commit/a50a695614f8261083776e1d0d34418dba2ceeec))
* updated migration files for mysql,postgres & sqlite3 ([af6fa0f](https://github.com/authup/authup/commit/af6fa0f54e4e4c1271fd4b30bc522d349786dbbc))
* use timeago component for {updated,created}-at columns ([af92236](https://github.com/authup/authup/commit/af92236231d064d25969ce07996ef5586ab671f8))





# [0.38.0](https://github.com/authup/authup/compare/v0.37.1...v0.38.0) (2023-06-29)


### Bug Fixes

* **deps:** bump consola from 3.1.0 to 3.2.2 ([#1214](https://github.com/authup/authup/issues/1214)) ([0ff89ef](https://github.com/authup/authup/commit/0ff89ef4bcf44973131880b8b987be710845686f))
* **deps:** bump dotenv from 16.1.4 to 16.3.1 ([#1185](https://github.com/authup/authup/issues/1185)) ([9e79d23](https://github.com/authup/authup/commit/9e79d23c9205e9194d779fecf6b220de79d629af))
* **deps:** bump pg from 8.11.0 to 8.11.1 ([#1218](https://github.com/authup/authup/issues/1218)) ([eaec72b](https://github.com/authup/authup/commit/eaec72b4c859b17d62b4965c8aed484dd2272785))
* **deps:** bump typeorm from 0.3.16 to 0.3.17 ([#1188](https://github.com/authup/authup/issues/1188)) ([e645a97](https://github.com/authup/authup/commit/e645a97ec98466316ae20f873697653ab43a98ae))
* extended status endpoint information ([b889f68](https://github.com/authup/authup/commit/b889f688d8d9a92c950c8b167bc752ea7c807d37))


### Features

* enhanced and unified slot- & prop-typing and capabilities ([6d4caa6](https://github.com/authup/authup/commit/6d4caa6202349e7ea0f431da56a7e6881b49f41c))





## [0.37.1](https://github.com/authup/authup/compare/v0.37.0...v0.37.1) (2023-06-14)


### Bug Fixes

* bump hapic to v2.x ([2dd66ed](https://github.com/authup/authup/commit/2dd66ed87e89338be682a93bec4fe12ca86be712))
* bump minimatch to v9.x ([0c63d48](https://github.com/authup/authup/commit/0c63d481d20dbae273130595bde4453b476eca37))
* bump vue-layout dependencies + rename validation create fn ([ea0c679](https://github.com/authup/authup/commit/ea0c679207cd0d3cd6503d80779a825fdb6091d5))
* **deps:** bump @hapic/oauth2 from 2.0.0-alpha.10 to 2.0.0-alpha.11 ([#1162](https://github.com/authup/authup/issues/1162)) ([f54db63](https://github.com/authup/authup/commit/f54db63b1a4bf31ea7c7931ed96158ec62e5d2f8))
* **deps:** bump @hapic/vault from 2.0.0-alpha.10 to 2.0.0-alpha.11 ([#1166](https://github.com/authup/authup/issues/1166)) ([d17254d](https://github.com/authup/authup/commit/d17254deacdce5523993df25296e2dcfcc0ede03))
* **deps:** bump dotenv from 16.1.1 to 16.1.3 ([#1151](https://github.com/authup/authup/issues/1151)) ([a96cb80](https://github.com/authup/authup/commit/a96cb80a81abd3caf3a67131afcdabc45419dd36))
* **deps:** bump dotenv from 16.1.3 to 16.1.4 ([#1157](https://github.com/authup/authup/issues/1157)) ([1a91140](https://github.com/authup/authup/commit/1a91140f1779555d53d74b2a412fef9e9ade9179))
* **deps:** bump hapic from 2.0.0-alpha.10 to 2.0.0-alpha.11 ([#1164](https://github.com/authup/authup/issues/1164)) ([5d5dbe6](https://github.com/authup/authup/commit/5d5dbe6627141563d9a8c674f88313ce0e81dce4))
* rename token-hook-options to client-response-error-token-hook-options ([103f707](https://github.com/authup/authup/commit/103f707002b38f39c05fcbcef80167cd2945da37))





# [0.37.0](https://github.com/authup/authup/compare/v0.36.0...v0.37.0) (2023-05-31)


### Bug Fixes

* add mising type export ([b4d5944](https://github.com/authup/authup/commit/b4d594451ab17725690c5a526391ec64e785513a))
* **deps:** bump @ebec/http from 1.0.0 to 1.1.0 ([#1148](https://github.com/authup/authup/issues/1148)) ([9f3de59](https://github.com/authup/authup/commit/9f3de59114efc3cb8bb37d9de5de71f3b24843bd))
* **deps:** bump dotenv from 16.0.3 to 16.1.1 ([#1142](https://github.com/authup/authup/issues/1142)) ([d68c905](https://github.com/authup/authup/commit/d68c905d95570b08699c7c53446cd09af641b704))
* **deps:** bump locter from 1.1.0 to 1.1.2 ([#1149](https://github.com/authup/authup/issues/1149)) ([74628fe](https://github.com/authup/authup/commit/74628fe7566e9789f46ac9f2ff2959fa51ce1b55))
* **deps:** bump nodemailer from 6.9.2 to 6.9.3 ([#1146](https://github.com/authup/authup/issues/1146)) ([b5f3e14](https://github.com/authup/authup/commit/b5f3e144b92073b6c9af6e82a2869b831d410b8d))
* **deps:** bump routup to v1.0.1 ([17bfa57](https://github.com/authup/authup/commit/17bfa57fb4a1004238a9b28ebfd7df98876da7b8))
* **deps:** bump smob to v1.4.0 ([8eefa83](https://github.com/authup/authup/commit/8eefa83a55271ad139dde2e0ccbacc8c937e6a4e))
* **deps:** bump typeorm-extension from 2.8.0 to 2.8.1 ([#1143](https://github.com/authup/authup/issues/1143)) ([27c9779](https://github.com/authup/authup/commit/27c97793ad21f0251aafd3ac9795cac8873a611d))


### Features

* implemented ilingo v3 ([5b0e632](https://github.com/authup/authup/commit/5b0e6321cd8b7569e1e92262014a8ffc00098d63))





# [0.36.0](https://github.com/authup/authup/compare/v0.35.0...v0.36.0) (2023-05-27)


### Bug Fixes

* add missing call for token created hook after token refresh ([ff31fe8](https://github.com/authup/authup/commit/ff31fe88804206b9ea84e6e24b9b55d5deb6af42))
* **deps:** bump winston from 3.8.2 to 3.9.0 ([#1132](https://github.com/authup/authup/issues/1132)) ([c08fa7e](https://github.com/authup/authup/commit/c08fa7ec8c9a2e0b5655e0a51b72ec2dcf667b17))
* dont't log requests to root api path ([164ae82](https://github.com/authup/authup/commit/164ae824cb393a0afd97ea70a6d131ced5e3729d))
* rename register-timer to set-timer ([77793bc](https://github.com/authup/authup/commit/77793bc961e4695520dd08187182238647aee2ba))


### Features

* cleanup and relocate auth store + set token max age for oauth2 grant types ([13643fd](https://github.com/authup/authup/commit/13643fd76e8c471f8d90b555c386041a34bcb2ff))
* refactor and optimized client response error token hook ([fae52c8](https://github.com/authup/authup/commit/fae52c8cfcc0aa563d6edd0702f3438ab76e6e5a))





# [0.35.0](https://github.com/authup/authup/compare/v0.34.0...v0.35.0) (2023-05-25)


### Bug Fixes

* update auth store after token creation ([697b3d5](https://github.com/authup/authup/commit/697b3d5806c84dbe31e65470378545044d956b20))


### Features

* add callback handler for token creator ([515bdee](https://github.com/authup/authup/commit/515bdee793de15a8bbe8ad97a1f1db483984383a))
* allow disabling token refresh timer + add token creation hook option ([d042e62](https://github.com/authup/authup/commit/d042e62829241df930ef43141aa8dc6dae46408d))





# [0.34.0](https://github.com/authup/authup/compare/v0.33.0...v0.34.0) (2023-05-24)


### Bug Fixes

* better token error handling + token error verification ([e323e83](https://github.com/authup/authup/commit/e323e834b2f4f695fd9b0c8dc1629d6a4b265ebe))
* **deps:** bump @types/jsonwebtoken from 9.0.1 to 9.0.2 ([#1061](https://github.com/authup/authup/issues/1061)) ([d00c6e3](https://github.com/authup/authup/commit/d00c6e3b62aa15a52fa59924e57d388aa0d72fdf))
* **deps:** bump @types/nodemailer from 6.4.7 to 6.4.8 ([#1121](https://github.com/authup/authup/issues/1121)) ([cde3a49](https://github.com/authup/authup/commit/cde3a492386b32d2c63b61cae5a3605e0616a58d))
* **deps:** bump @vue-layout/* packages ([f7d6e4c](https://github.com/authup/authup/commit/f7d6e4c8089c693e9d6a86ed8e19725bf8c78a42))
* **deps:** bump better-sqlite3 from 8.3.0 to 8.4.0 ([#1116](https://github.com/authup/authup/issues/1116)) ([42d832f](https://github.com/authup/authup/commit/42d832f7424a2ae870ddaa0be7881a356cb0716b))
* **deps:** bump jose from 4.14.0 to 4.14.1 ([#1054](https://github.com/authup/authup/issues/1054)) ([d4dbf38](https://github.com/authup/authup/commit/d4dbf3800d71fc7200a4be482a1049779bb9bd80))
* **deps:** bump jose from 4.14.1 to 4.14.3 ([#1064](https://github.com/authup/authup/issues/1064)) ([7df18eb](https://github.com/authup/authup/commit/7df18ebd81e01d570802ac748858b5c3be6d61c0))
* **deps:** bump jose from 4.14.3 to 4.14.4 ([#1071](https://github.com/authup/authup/issues/1071)) ([3d0a73d](https://github.com/authup/authup/commit/3d0a73d701f9dd9a91130041c780fe17a818f96e))
* **deps:** bump pg from 8.10.0 to 8.11.0 ([#1098](https://github.com/authup/authup/issues/1098)) ([f82a76c](https://github.com/authup/authup/commit/f82a76c8b47bacfc77845032fea1fa5dc237a992))
* **deps:** bump routup to v1.0.0 ([b3e1686](https://github.com/authup/authup/commit/b3e1686041d14ea852d8f7d5c3df6e44d25bd7d4))
* **deps:** bump routup to v1.0.0-alpha ([c6a3d11](https://github.com/authup/authup/commit/c6a3d11fae1c1af1c88b4214caa54a898772c51f))
* **deps:** bump smob from 1.0.0 to 1.1.1 ([#1122](https://github.com/authup/authup/issues/1122)) ([0dc6667](https://github.com/authup/authup/commit/0dc66679c7b65c37f2eec5793727d00b0c35c013))
* **deps:** bump socket.io-parser from 4.2.2 to 4.2.3 ([#1129](https://github.com/authup/authup/issues/1129)) ([3757a7a](https://github.com/authup/authup/commit/3757a7a913cc4b6822dde4c4115a0667713ed07e))
* **deps:** bump typeorm from 0.3.15 to 0.3.16 ([#1088](https://github.com/authup/authup/issues/1088)) ([a7fc5a8](https://github.com/authup/authup/commit/a7fc5a86b615bd62fdea073ca1854695d9a568d9))
* **deps:** bump typeorm-extension from 2.7.0 to 2.8.0 ([#1069](https://github.com/authup/authup/issues/1069)) ([715cfa6](https://github.com/authup/authup/commit/715cfa6c1b55c7165167ee3c5642ba1e130191af))
* **deps:** bump yaml from 2.2.1 to 2.2.2 ([#1056](https://github.com/authup/authup/issues/1056)) ([61427c2](https://github.com/authup/authup/commit/61427c22a66f7023910d8d378fcfccad944a9538))
* **deps:** bump yargs from 17.7.1 to 17.7.2 ([#1065](https://github.com/authup/authup/issues/1065)) ([78f22dd](https://github.com/authup/authup/commit/78f22dd3bfba919fd84343a169485db3e1f1fd42))
* minor fix for css styling of robot-form ([0d379f4](https://github.com/authup/authup/commit/0d379f41e2828f22072d32f65cfb7e63d7280edb))
* **server-adapter:** cookie middleware extraction for http middleware ([d990176](https://github.com/authup/authup/commit/d990176ff9f39ae6c288acc142a23864098250cb))
* update current user on settings page ([91aa2df](https://github.com/authup/authup/commit/91aa2dfba1569f9d5a96c4cd14540de2542c6138))


### Features

* better error messages for refresh_token grant type ([13f3239](https://github.com/authup/authup/commit/13f32392cf234c81b3d1c787f0c586036e2c4968))
* guarantee that refresh token max age is bigger than access token age ([2b72207](https://github.com/authup/authup/commit/2b72207e897787399009a49061621703cac563b1))
* switch to bootstrap table view for domain lists ([2faa379](https://github.com/authup/authup/commit/2faa37910732863bb730588b6e3334c27b353c16))
* use bootstrap toasts instead of vue-toastification ([50ee4ef](https://github.com/authup/authup/commit/50ee4efe93efa29903185ba864ce654647aed422))





# [0.33.0](https://github.com/authup/authup/compare/v0.32.3...v0.33.0) (2023-04-24)


### Bug Fixes

* bump express-validator to v7 ([f88a039](https://github.com/authup/authup/commit/f88a0392625fe1aa64f5ce8454eee337c7d2dd7a))
* **deps:** bump better-sqlite3 from 8.2.0 to 8.3.0 ([#1015](https://github.com/authup/authup/issues/1015)) ([d80cb17](https://github.com/authup/authup/commit/d80cb17ea9624db06e56ad8affe59c1c306cc3f8))
* **deps:** bump consola from 2.15.3 to 3.0.1 ([#1023](https://github.com/authup/authup/issues/1023)) ([0d6274d](https://github.com/authup/authup/commit/0d6274d3d4bdffa57c1774ff43268db3765e7fc3))
* **deps:** bump consola from 3.0.1 to 3.0.2 ([#1025](https://github.com/authup/authup/issues/1025)) ([f1361ae](https://github.com/authup/authup/commit/f1361aeb2a785d2c501a3dd9b0546486d9b3dd07))
* **deps:** bump consola from 3.0.2 to 3.1.0 ([#1037](https://github.com/authup/authup/issues/1037)) ([c44c12e](https://github.com/authup/authup/commit/c44c12ee122dd17ddb3c0148712d6c4bda1521b1))
* **deps:** bump continu from 1.2.0 to 1.3.1 ([#1010](https://github.com/authup/authup/issues/1010)) ([21730dd](https://github.com/authup/authup/commit/21730dd64284198c6111f14f5cf31a55774d89fb))
* **deps:** bump jose from 4.13.1 to 4.13.2 ([#1020](https://github.com/authup/authup/issues/1020)) ([be852a3](https://github.com/authup/authup/commit/be852a3a5ae5aa3b88d16222c913569d2c01a09d))
* **deps:** bump jose from 4.13.2 to 4.14.0 ([#1027](https://github.com/authup/authup/issues/1027)) ([5098af6](https://github.com/authup/authup/commit/5098af623f18779aaf4d078f2b59a0acb8645f0e))
* **deps:** bump typeorm from 0.3.12 to 0.3.13 ([#1005](https://github.com/authup/authup/issues/1005)) ([1f636d3](https://github.com/authup/authup/commit/1f636d35ed53d89fe63dcc6bd6847f189f4bd1da))
* **deps:** bump typeorm from 0.3.13 to 0.3.14 ([#1016](https://github.com/authup/authup/issues/1016)) ([0330aec](https://github.com/authup/authup/commit/0330aec58ebf1c1001edeb94455c302e5db5ff4d))
* don't log metrics and root path ([4d4ca5c](https://github.com/authup/authup/commit/4d4ca5c351e88370360fc630f22c17220026e977))
* http client (error) hook implementation ([86ddd6c](https://github.com/authup/authup/commit/86ddd6c341a36ab37cf76844129552031618c926))
* page component typings ([b815cb6](https://github.com/authup/authup/commit/b815cb6359472c4247d1246a8c4fb7667d4e4bce))
* rename retry state tracker ([a233a61](https://github.com/authup/authup/commit/a233a6155f9f0fa5d29490a9b79bea7e0c88f221))
* typings for auth error check ([8a69037](https://github.com/authup/authup/commit/8a6903746e5c16d804df3c5d90de1360f82fcc89))


### Features

* bump hapic to v2.0.0-alpha.x (axios -> fetch) ([#1036](https://github.com/authup/authup/issues/1036)) ([e09c919](https://github.com/authup/authup/commit/e09c91930d65b41725e5b1c4e26c21f9a5c67342))
* implemented hapic v2.0 alpha ([f1da95b](https://github.com/authup/authup/commit/f1da95bb3be6d1fe0cfd195a44a63c5a8d60dc6c))





## [0.32.3](https://github.com/authup/authup/compare/v0.32.2...v0.32.3) (2023-04-05)


### Bug Fixes

* set interceptor mounted flag on existing creator ([47f8838](https://github.com/authup/authup/commit/47f8838efda4d4a8ef1f499a7dfbc0deda4bd81d))





## [0.32.2](https://github.com/authup/authup/compare/v0.32.1...v0.32.2) (2023-04-05)


### Bug Fixes

* restructured ability-manger in module + force version bump ([b59f485](https://github.com/authup/authup/commit/b59f485eec2e6e7ddf6d771f7eaad0f1ef46b569))





## [0.32.1](https://github.com/authup/authup/compare/v0.32.0...v0.32.1) (2023-04-04)


### Bug Fixes

* adjusted http interceptors ([57bedf7](https://github.com/authup/authup/commit/57bedf7bb4d8d98bec8445420624dbff580f26b1))
* **deps:** bump vue-layout to v1.1.0 ([ff7f4d1](https://github.com/authup/authup/commit/ff7f4d15d101cb9b3c33e1b67f7764a4e09df110))
* don't keep proxy agent alive by default ([e4d57b3](https://github.com/authup/authup/commit/e4d57b33a77daf86529b794a468ac6cbe44cc191))
* non async response interceptor should throw error ([e7f22d6](https://github.com/authup/authup/commit/e7f22d6c6dab07f7f9a916393c297c14c8ffc010))
* remove metrics controller ([d6b82bc](https://github.com/authup/authup/commit/d6b82bc408cb89da1fed30426901b5ef21fa7de8))





# [0.32.0](https://github.com/authup/authup/compare/v0.31.3...v0.32.0) (2023-04-03)


### Bug Fixes

* token verfifier redis cache ([ad396dc](https://github.com/authup/authup/commit/ad396dc084d4657a9a4a22d8c8ee9714de38f363))


### Features

* move token-creator & http interceptor to global core package ([3824f86](https://github.com/authup/authup/commit/3824f86799003de2f4fc3602522fcbfbafa4d13c))
* use core token-interceptor for ui token session management ([33ec6e0](https://github.com/authup/authup/commit/33ec6e0ad835c7203d3d848f074a2210507e0ad3))





## [0.31.3](https://github.com/authup/authup/compare/v0.31.2...v0.31.3) (2023-04-03)


### Bug Fixes

* config database option validator ([82afa32](https://github.com/authup/authup/commit/82afa3286fbd84cce8a9bdedc29fcbb84aa92962))





## [0.31.2](https://github.com/authup/authup/compare/v0.31.1...v0.31.2) (2023-04-03)


### Bug Fixes

* mounting of http interceptor + better struct for verification data ([0ee1e40](https://github.com/authup/authup/commit/0ee1e403752e5576ae2d22a1b840ce05ae452c10))





## [0.31.1](https://github.com/authup/authup/compare/v0.31.0...v0.31.1) (2023-04-03)


### Bug Fixes

* define userinfo endpoint for userinfo api ([106a3f7](https://github.com/authup/authup/commit/106a3f703c6b49523418a89e816f8501e00be3db))





# [0.31.0](https://github.com/authup/authup/compare/v0.30.1...v0.31.0) (2023-04-03)


### Features

* add user-info domain api + renamed useHTTPClientAPI ([22d1cdc](https://github.com/authup/authup/commit/22d1cdce326bb7a0549d28b04b0157840b3f7623))





## [0.30.1](https://github.com/authup/authup/compare/v0.30.0...v0.30.1) (2023-04-03)


### Bug Fixes

* cleanup exports and bump min peer version ([a639294](https://github.com/authup/authup/commit/a639294b906b2c3e9358ab08223929acb7950fcf))





# [0.30.0](https://github.com/authup/authup/compare/v0.29.0...v0.30.0) (2023-04-03)


### Bug Fixes

* move vault configuration to server-api package from server-core package ([4783326](https://github.com/authup/authup/commit/4783326e2c0984bb10615d25d76e5cddff936e94))


### Features

* add socket/req object as argument to token verifier handler ([9ebd664](https://github.com/authup/authup/commit/9ebd664f3803ee93dfdc07087b922e8236c39167))
* allow passing token-verfiier instance beside option variant ([831e16a](https://github.com/authup/authup/commit/831e16a9f3a67fa6f13500e885e7c72565f67614))
* complete refactor of adapter + new sub-modules craetor, interceptor & verifier ([9940741](https://github.com/authup/authup/commit/99407417372c0b73ab6bbdfe84d9af177c8785e2))
* decouple http middleware from routup ([759529e](https://github.com/authup/authup/commit/759529ea9ddd5a20fdabf77eab5c84dbc02ef8b7))
* support interceptor mounting on client and client driver instance ([a26dafe](https://github.com/authup/authup/commit/a26dafe8174cf9c6de0bf85c294baf8e32d6261a))





# [0.29.0](https://github.com/authup/authup/compare/v0.28.0...v0.29.0) (2023-04-01)


### Bug Fixes

* adjusted README.md, package.json files + renamed http client ([fcf8423](https://github.com/authup/authup/commit/fcf8423228fa73aa2a61ba8de96c0af51dfb0c5f))
* better naming for checking database options ([b2ff0a2](https://github.com/authup/authup/commit/b2ff0a28173fd79d87cbd2e303fa2438e08ff2fb))
* enhance executorÂ ([31624c1](https://github.com/authup/authup/commit/31624c1a6a91c33a0fd29a9e33f451e9133d5cf1))
* vue-layout preset usage for production build ([368a6c7](https://github.com/authup/authup/commit/368a6c774ccade2fcf7c51bc912b1262174c51ae))


### Features

* add realm & identity-provider selection to login form ([5678540](https://github.com/authup/authup/commit/5678540256e7fb59443548e5fe4eb4705d9346f1))
* renamed database-option to db-option ([ce9c2a1](https://github.com/authup/authup/commit/ce9c2a1e793637a392725996ebedacd96d2507ad))
* restructured & renamed packages ([dd587a8](https://github.com/authup/authup/commit/dd587a8102f375b56c6c64cd09b13c92b624a6e1))





# [0.28.0](https://github.com/authup/authup/compare/v0.27.0...v0.28.0) (2023-04-01)


### Bug Fixes

* resolve http controller path for swagger generation ([4612cc5](https://github.com/authup/authup/commit/4612cc55e4531d9b4fe3d1e91302802304f13cc4))


### Features

* allow database configuration via config file ([077cd11](https://github.com/authup/authup/commit/077cd1124f37c116cedd1dbafb4d9d685c8a7e50))





# [0.27.0](https://github.com/authup/authup/compare/v0.26.0...v0.27.0) (2023-04-01)


### Bug Fixes

* cleanup cli commands ([8a37cde](https://github.com/authup/authup/commit/8a37cdeb3b4eba59dc006e4336ad0f1a55133ffc))
* **deps:** bump redis-extension from 1.2.3 to 1.3.0 ([#992](https://github.com/authup/authup/issues/992)) ([2ac9ede](https://github.com/authup/authup/commit/2ac9ede2692c9d3cd19a2c7fc201f993b5a35cce))
* swagger look-up path for controllers ([ea75c11](https://github.com/authup/authup/commit/ea75c11363785365a03f1fba5c1015322c53b927))
* use constants for env variable names ([3122698](https://github.com/authup/authup/commit/3122698db86acc38729e74bd0bc546c41201882f))


### Features

* extended README.md file ([aefa1ee](https://github.com/authup/authup/commit/aefa1eed4267cf1667198ac08c3a1e4036e0d2ce))
* load config file for frontend ui if present ([7776430](https://github.com/authup/authup/commit/7776430963d6bc469887fa1261ccc8b65c49fd0a))
* load config file from cwd and writable directory ([54f324d](https://github.com/authup/authup/commit/54f324dbf51716461c7b164a15a4f06b2a36a8d5))





# [0.26.0](https://github.com/authup/authup/compare/v0.25.0...v0.26.0) (2023-03-30)


### Features

* explicit exclude sub folder files for docker build ([79cffe1](https://github.com/authup/authup/commit/79cffe151d27449420c9c6122206b0540c536acb))





# [0.25.0](https://github.com/authup/authup/compare/v0.24.0...v0.25.0) (2023-03-30)


### Bug Fixes

* move domains from database sub-folder to root src folder ([5e0d9b6](https://github.com/authup/authup/commit/5e0d9b610994f8ce83568cfd5d3df461d22e422c))
* remove console.log for config logging ([e39eb34](https://github.com/authup/authup/commit/e39eb34e8e3e23f8e17bb8ebfeded5327612c709))
* remove vault client check ([d336145](https://github.com/authup/authup/commit/d336145e69613de98852957ef3c366a535557ca5))


### Features

* add https proxy tunnel support for identity providers ([6a7b859](https://github.com/authup/authup/commit/6a7b859e31bad6f10dd2fde22cdc6dfab3da2285))





# [0.24.0](https://github.com/authup/authup/compare/v0.23.1...v0.24.0) (2023-03-30)


### Bug Fixes

* only start api application by default in docker container ([3e41a4e](https://github.com/authup/authup/commit/3e41a4ebd8ee1b6231d6944bbc716f452a2009e9))


### Features

* dynamic config getter for public-url ([5e17b05](https://github.com/authup/authup/commit/5e17b055c4e29fe43938fda90e465eccc7157d8e))





## [0.23.1](https://github.com/authup/authup/compare/v0.23.0...v0.23.1) (2023-03-30)


### Bug Fixes

* config validation for redis-,smtp- & vault-config ([19dd368](https://github.com/authup/authup/commit/19dd368cc833a1592676df2e1387f0699cc72f0f))





# [0.23.0](https://github.com/authup/authup/compare/v0.22.0...v0.23.0) (2023-03-30)


### Bug Fixes

* adjusted docker entrypoint + typos + cli start script ([f63296c](https://github.com/authup/authup/commit/f63296ce48e3ce20d8926fd5473f140379b89a02))
* **deps:** bump continu from 1.0.5 to 1.1.0 ([#982](https://github.com/authup/authup/issues/982)) ([91d901d](https://github.com/authup/authup/commit/91d901d1200cacf140dbda407813db5ad1a1f2b3))
* **deps:** bump locter from 1.0.10 to 1.1.0 ([#971](https://github.com/authup/authup/issues/971)) ([f778cd2](https://github.com/authup/authup/commit/f778cd2c240484ac4cef357db93afd3a7b02514e))
* set ability-manager also for unauthorized reuests/sockets ([99b0662](https://github.com/authup/authup/commit/99b0662190f0d0991f44a5551e7f5617fa267700))


### Features

* add support for docker image to run multiple apps simultanously ([dfae6d5](https://github.com/authup/authup/commit/dfae6d54539a2d14620eed4d97aec56f6817b50f))
* cleanup cli package & prefix node built-in module imports ([1ee269f](https://github.com/authup/authup/commit/1ee269f085e221f078adfa51cf87ddabde05715f))
* merge server-{,http,database} packages ([488070d](https://github.com/authup/authup/commit/488070dd73f8ba972fc5e01433b935d48e77bccd))
* refactored config loading & building ([07de0e3](https://github.com/authup/authup/commit/07de0e38542f2760d00ba3df77c76d673f76b6a8))
* replaced manual proxy parsing with http client detection ([18c3751](https://github.com/authup/authup/commit/18c3751f3dd3defdd9dfa34ec41522ac14d3b476))





# [0.22.0](https://github.com/Tada5hi/authup/compare/v0.21.0...v0.22.0) (2023-03-26)


### Bug Fixes

* removed redundancy for applying token introspection response ([4ca4e18](https://github.com/Tada5hi/authup/commit/4ca4e18f3944e866e549e7bde78a9ffb55e0889d))


### Features

* add oauth2 client as http-client property ([ab5c260](https://github.com/Tada5hi/authup/commit/ab5c2609fe7e88b63bc75b4077846f1875ba0571))





# [0.21.0](https://github.com/Tada5hi/authup/compare/v0.20.1...v0.21.0) (2023-03-26)


### Bug Fixes

* allow robot integrity check by name ([d6b2a6e](https://github.com/Tada5hi/authup/commit/d6b2a6e82de12c4c4980f0bd5db498398c86e9e7))
* remove logging for successfull token access ([a71dc3f](https://github.com/Tada5hi/authup/commit/a71dc3f78fd7c797ebdca17a17a259b9dbe34168))
* replaced migration generate utility fn ([73a6e4a](https://github.com/Tada5hi/authup/commit/73a6e4a83092009956540a9e165bdcfbfcd12d38))
* soft robot credentials save on startup ([0340dd5](https://github.com/Tada5hi/authup/commit/0340dd50f7144247dc8aed22b0f02b859db2c603))


### Features

* explicit endpoint to check/reset robot account ([4fe0e14](https://github.com/Tada5hi/authup/commit/4fe0e14e5b824506fa0231ab6dc7fb308bcbe2ae))





## [0.20.1](https://github.com/Tada5hi/authup/compare/v0.20.0...v0.20.1) (2023-03-25)


### Bug Fixes

* **deps:** bump vitepress from 1.0.0-alpha.60 to 1.0.0-alpha.61 ([#951](https://github.com/Tada5hi/authup/issues/951)) ([aa54c6c](https://github.com/Tada5hi/authup/commit/aa54c6ccbab057665cd29ba6df0dfcd600cb9045))
* vault config load/apply + error middleware + http user-attributes reading ([411df82](https://github.com/Tada5hi/authup/commit/411df829439a0a52982a78048858e80ae745ebe7))





# [0.20.0](https://github.com/Tada5hi/authup/compare/v0.19.0...v0.20.0) (2023-03-24)


### Features

* add integrity check for robot credentials in vault ([5700c80](https://github.com/Tada5hi/authup/commit/5700c8077329ca7a01b0f4dee919c7749b304e60))





# [0.19.0](https://github.com/Tada5hi/authup/compare/v0.18.0...v0.19.0) (2023-03-23)


### Features

* extend socket-/http-request env context ([56819ea](https://github.com/Tada5hi/authup/commit/56819ea4bd0fe79806fc0f620b384af1b497d851))





# [0.18.0](https://github.com/Tada5hi/authup/compare/v0.17.2...v0.18.0) (2023-03-23)


### Bug Fixes

* **deps:** bump @ebec/http from 0.2.2 to 1.0.0 ([#953](https://github.com/Tada5hi/authup/issues/953)) ([4786cd2](https://github.com/Tada5hi/authup/commit/4786cd2e7a8d849b6ec6a164c4bfc1c48e469851))
* **deps:** bump smob from 0.1.0 to 1.0.0 ([#952](https://github.com/Tada5hi/authup/issues/952)) ([363fc69](https://github.com/Tada5hi/authup/commit/363fc6902848a16982626f4fbe3cb7e5c1afd053))


### Features

* add realm- & scope-subscriber + minor cleanup + enum referencing ([dc4f1ba](https://github.com/Tada5hi/authup/commit/dc4f1ba167259f6c7c8f381a8569fe255646e85d))
* add vault client support for robot credentials syncing ([66b2300](https://github.com/Tada5hi/authup/commit/66b23007fdfa4221c48f2d66f5524fdb5b4f3ed3))
* adjusted lerna config ([215b3a5](https://github.com/Tada5hi/authup/commit/215b3a55916d8c923f404434985a68826650c136))
* broadcast redis events for changed domain entities ([4b2fd5e](https://github.com/Tada5hi/authup/commit/4b2fd5e44aa94a2d43d6c8b872bb0f298e0b4da2))
* support direct & socket domain events ([b9225c2](https://github.com/Tada5hi/authup/commit/b9225c21b5437ced4c6d0a02b75de3f35f1f64a3))





## [0.17.2](https://github.com/Tada5hi/authup/compare/v0.17.1...v0.17.2) (2023-03-20)


### Bug Fixes

* authorization for provider - role mapping ([00d518c](https://github.com/Tada5hi/authup/commit/00d518c510734095222bc53e507cb193ec1ffc28))
* **deps:** bump hapci/** to v1.3.0 ([2e7068a](https://github.com/Tada5hi/authup/commit/2e7068ae21e5a4d0dae0b9cde90a308efbc247de))
* **deps:** bump locter from 1.0.9 to 1.0.10 ([#948](https://github.com/Tada5hi/authup/issues/948)) ([72db115](https://github.com/Tada5hi/authup/commit/72db11574cf1ee630f476bdc5a952dcc2cbaec41))
* **deps:** bump vitepress from 1.0.0-alpha.56 to 1.0.0-alpha.58 ([#938](https://github.com/Tada5hi/authup/issues/938)) ([3444bcb](https://github.com/Tada5hi/authup/commit/3444bcb982156713dfd5604b0a53c9d8eb6a7e1e))
* **deps:** bump vitepress from 1.0.0-alpha.58 to 1.0.0-alpha.60 ([#940](https://github.com/Tada5hi/authup/issues/940)) ([860557b](https://github.com/Tada5hi/authup/commit/860557b2c05f543cff34436e7ce8f447c954ba81))
* revert oauth2 protocol validation changes ([7d8fd5d](https://github.com/Tada5hi/authup/commit/7d8fd5d5ed42db07fefc656be7a38bbc843b59d2))





## [0.17.1](https://github.com/Tada5hi/authup/compare/v0.17.0...v0.17.1) (2023-03-14)


### Bug Fixes

* **deps:** bump better-sqlite3 from 8.1.0 to 8.2.0 ([#935](https://github.com/Tada5hi/authup/issues/935)) ([29908c1](https://github.com/Tada5hi/authup/commit/29908c1b774c951166232940add6933700103b90))
* **deps:** bump pg from 8.9.0 to 8.10.0 ([#934](https://github.com/Tada5hi/authup/issues/934)) ([3e5d857](https://github.com/Tada5hi/authup/commit/3e5d857888f071e6bf5593872b94ff107df7fd66))
* **deps:** bump typeorm-extension from 2.5.2 to 2.5.3 ([#927](https://github.com/Tada5hi/authup/issues/927)) ([376e352](https://github.com/Tada5hi/authup/commit/376e352a62c711416776bd301b39e10390f9184e))
* **deps:** bump typeorm-extension from 2.5.3 to 2.5.4 ([#929](https://github.com/Tada5hi/authup/issues/929)) ([7884f49](https://github.com/Tada5hi/authup/commit/7884f49b200ad90717ed165ab817e569dfaa6b25))
* **deps:** bump typeorm-extension to v2.5.3 ([abe31c1](https://github.com/Tada5hi/authup/commit/abe31c18fbd2ecf61a7681f0812fea7b23560f44))
* **deps:** bump vitepress from 1.0.0-alpha.48 to 1.0.0-alpha.56 ([#933](https://github.com/Tada5hi/authup/issues/933)) ([3726cc4](https://github.com/Tada5hi/authup/commit/3726cc49875292646dacff52634c96772e3145d5))





# [0.17.0](https://github.com/Tada5hi/authup/compare/v0.16.0...v0.17.0) (2023-03-13)


### Bug Fixes

* **deps:** bump @routup/* dependencies ([c1e8cfe](https://github.com/Tada5hi/authup/commit/c1e8cfed9ac8a16d11682640446b6ad6654abbdc))
* **deps:** bump zod from 3.20.6 to 3.21.4 ([#919](https://github.com/Tada5hi/authup/issues/919)) ([e24a5ef](https://github.com/Tada5hi/authup/commit/e24a5efcc7201aba2b747d9352927a648d88e954))
* hash user password on registration endpoint ([bd3bc18](https://github.com/Tada5hi/authup/commit/bd3bc1855e735e7d36d742952fe14b8d43bb1609))


### Features

* enhanced swagger generation ([50a171f](https://github.com/Tada5hi/authup/commit/50a171f5b070f1faf22ee5a81913c908365571c7))





# [0.16.0](https://github.com/Tada5hi/authup/compare/v0.15.4...v0.16.0) (2023-02-28)


### Bug Fixes

* **deps:** bump locter from 1.0.5 to 1.0.6 ([#902](https://github.com/Tada5hi/authup/issues/902)) ([626900d](https://github.com/Tada5hi/authup/commit/626900de382aca81ed6f25e14fca693bffeeb28b))
* **deps:** bump vitepress from 1.0.0-alpha.47 to 1.0.0-alpha.48 ([#897](https://github.com/Tada5hi/authup/issues/897)) ([e2cd682](https://github.com/Tada5hi/authup/commit/e2cd6823c3aa52c6cbf56de58ae47919b8a3a5af))


### Features

* add support to lock/unlock user name manipulation ([2fcb2c5](https://github.com/Tada5hi/authup/commit/2fcb2c5e50c62aa727b0109dd1dff0647b699231))
* **server-adapter:** restructured package structure + enhanced logging ([f01ad48](https://github.com/Tada5hi/authup/commit/f01ad4872031199bd90e85f4913c3a0d01a29722))





## [0.15.4](https://github.com/Tada5hi/authup/compare/v0.15.3...v0.15.4) (2023-02-24)


### Bug Fixes

* allow dot character in user name ([e430b4c](https://github.com/Tada5hi/authup/commit/e430b4c6b54dee72303bceeb33dcc8692abde73a))
* allow filtering by drop_able realm attribute ([5cd20a3](https://github.com/Tada5hi/authup/commit/5cd20a39f63436c6550f2b1fb1e50c7cb862798e))





## [0.15.3](https://github.com/Tada5hi/authup/compare/v0.15.2...v0.15.3) (2023-02-23)


### Bug Fixes

* bum routup dependencies + adjusted docs url in star command ([cdd7f5a](https://github.com/Tada5hi/authup/commit/cdd7f5acde04155d3fd4d694583265bd5724dcba))
* **deps:** bump @ucast/mongo2js from 1.3.3 to 1.3.4 ([#863](https://github.com/Tada5hi/authup/issues/863)) ([baee990](https://github.com/Tada5hi/authup/commit/baee990378cc7fe613042ebae66b80f0139fe713))
* **deps:** bump express-validator from 6.14.3 to 6.15.0 ([#864](https://github.com/Tada5hi/authup/issues/864)) ([653f5d7](https://github.com/Tada5hi/authup/commit/653f5d7c4fd3bbe5b2f5b32d0a824cc340fed43b))
* **deps:** bump locter from 1.0.1 to 1.0.2 ([#853](https://github.com/Tada5hi/authup/issues/853)) ([e593ab6](https://github.com/Tada5hi/authup/commit/e593ab6df880294d1d1d4ed81d05910ac20be706))
* **deps:** bump locter from 1.0.3 to 1.0.5 ([#867](https://github.com/Tada5hi/authup/issues/867)) ([37de7af](https://github.com/Tada5hi/authup/commit/37de7afb2eccaf830f8567959f34e91492fe3689))
* **deps:** bump typeorm-extension from 2.5.0 to 2.5.2 ([#884](https://github.com/Tada5hi/authup/issues/884)) ([7689aea](https://github.com/Tada5hi/authup/commit/7689aea07323e28fac7f97e692fb3c11e44d3f80))
* **deps:** bump undici from 5.16.0 to 5.19.1 ([#866](https://github.com/Tada5hi/authup/issues/866)) ([bfcfaa5](https://github.com/Tada5hi/authup/commit/bfcfaa53ae26d4da012d2d29a46b9f76f34ee801))
* **deps:** bump vitepress from 1.0.0-alpha.45 to 1.0.0-alpha.46 ([#852](https://github.com/Tada5hi/authup/issues/852)) ([32bc42d](https://github.com/Tada5hi/authup/commit/32bc42d359788f0b89bcad439ca3ffa7640d1745))
* **deps:** bump vitepress from 1.0.0-alpha.46 to 1.0.0-alpha.47 ([#882](https://github.com/Tada5hi/authup/issues/882)) ([535ddbb](https://github.com/Tada5hi/authup/commit/535ddbb8dcf4c894f6907d8bfc7cf39c4129a5ab))
* **deps:** bump yargs from 17.6.2 to 17.7.0 ([#874](https://github.com/Tada5hi/authup/issues/874)) ([e1aa371](https://github.com/Tada5hi/authup/commit/e1aa371bf833a255dfa07da33ce88fd7f1ee61ff))
* **deps:** bump yargs from 17.7.0 to 17.7.1 ([#890](https://github.com/Tada5hi/authup/issues/890)) ([2035fd8](https://github.com/Tada5hi/authup/commit/2035fd8fe70bbbdc4fbf51f646b9c5344790cf4b))
* **deps:** updated typeorm-extension ([fc74f4a](https://github.com/Tada5hi/authup/commit/fc74f4ad114904a74d0e46416aa564306ec32082))





## [0.15.2](https://github.com/Tada5hi/authup/compare/v0.15.1...v0.15.2) (2023-02-14)


### Bug Fixes

* **deps:** bump zod from 3.20.2 to 3.20.6 ([#843](https://github.com/Tada5hi/authup/issues/843)) ([b94e056](https://github.com/Tada5hi/authup/commit/b94e056c8d4fe100845bb446019da381a61322e5))
* **server-database:** readable/writable query resources ([a542df1](https://github.com/Tada5hi/authup/commit/a542df174c9810766a5463099ca313c8c7f8d966))





## [0.15.1](https://github.com/Tada5hi/authup/compare/v0.15.0...v0.15.1) (2023-02-08)


### Bug Fixes

* **deps:** bump better-sqlite3 from 8.0.1 to 8.1.0 ([#837](https://github.com/Tada5hi/authup/issues/837)) ([74879e9](https://github.com/Tada5hi/authup/commit/74879e9d69c49bc5dbc14ae69d5022d9ac955d0d))
* **deps:** bump typeorm from 0.3.11 to 0.3.12 ([#838](https://github.com/Tada5hi/authup/issues/838)) ([ead58dd](https://github.com/Tada5hi/authup/commit/ead58dd35f18659d7a2df6f244d40919ec78b167))
* restructured middlewares + increased allowed requests per windwoMs ([ed62026](https://github.com/Tada5hi/authup/commit/ed62026d06ad30220066ccc3947d477d6e2053af))





# [0.15.0](https://github.com/Tada5hi/authup/compare/v0.14.1...v0.15.0) (2023-02-07)


### Bug Fixes

* **deps:** bump locter from 0.8.0 to 0.8.2 ([#813](https://github.com/Tada5hi/authup/issues/813)) ([719de90](https://github.com/Tada5hi/authup/commit/719de90521c4878714fed3b2911e2c94d0a0872a))
* **deps:** bump locter to v1 ([bcd53ac](https://github.com/Tada5hi/authup/commit/bcd53acad4a9591a2aa1f7676d6baa4d4416bef5))
* **deps:** bump redis-extension from 1.2.2 to 1.2.3 ([#824](https://github.com/Tada5hi/authup/issues/824)) ([914fe7e](https://github.com/Tada5hi/authup/commit/914fe7e6c72989eeaf4c5b0134e419340c5c964a))
* **deps:** bump vitepress from 1.0.0-alpha.43 to 1.0.0-alpha.45 ([#811](https://github.com/Tada5hi/authup/issues/811)) ([539abca](https://github.com/Tada5hi/authup/commit/539abca2a05e56d93444b3f4fadd3283ac02dc4f))
* **deps:** bump vue from 3.2.45 to 3.2.47 ([#825](https://github.com/Tada5hi/authup/issues/825)) ([69d44a6](https://github.com/Tada5hi/authup/commit/69d44a62684e980225cb5c416d4ccb4d5e5f902d))
* oauth2 code flow with open-id or access-token response type ([0ccb3e5](https://github.com/Tada5hi/authup/commit/0ccb3e5c0a1c869eb2235101e4d98445f77c3b0a))
* **server-database:** use default database options as fallback ([3fdc229](https://github.com/Tada5hi/authup/commit/3fdc2298d161324459bca957b7d3a227776728a6))


### Features

* error response payload builder ([7c92967](https://github.com/Tada5hi/authup/commit/7c92967f1c3fa1fb706927626d286cbb50a5846e))
* renamed process env handling ([4fbdef2](https://github.com/Tada5hi/authup/commit/4fbdef2a661948969a8bfad5bfced5a4289ed465))
* **server-http:** restructured & optimized oauth2 sub module ([8d8802d](https://github.com/Tada5hi/authup/commit/8d8802d002616880e289b9eacc3ad60df5d3e2b6))





## [0.14.1](https://github.com/Tada5hi/authup/compare/v0.14.0...v0.14.1) (2023-01-30)


### Bug Fixes

* **server:** bump locter dependency ([d0d0ad2](https://github.com/Tada5hi/authup/commit/d0d0ad2ea29c7d6ab0a64beb37835f4df40afde5))
* **server:** saving seeder result on setup command ([d75f9ba](https://github.com/Tada5hi/authup/commit/d75f9ba82a76d07f3d337d45ca8877f41c3c810d))





# [0.14.0](https://github.com/Tada5hi/authup/compare/v0.13.0...v0.14.0) (2023-01-29)


### Features

* minor code cleanup + fixed redis caching strategy ([a5286b7](https://github.com/Tada5hi/authup/commit/a5286b716e6432bd872cda2e06def8f0c3ab9111))





# [0.13.0](https://github.com/Tada5hi/authup/compare/v0.12.1...v0.13.0) (2023-01-28)


### Features

* reverted server-* packages back to cjs to strange behaviour ([9cc9c36](https://github.com/Tada5hi/authup/commit/9cc9c360447b9ca39f04cda93ecb7e9eeb7966f7))





## [0.12.1](https://github.com/Tada5hi/authup/compare/v0.12.0...v0.12.1) (2023-01-28)


### Bug Fixes

* peer-dependency version + updated license information ([f693215](https://github.com/Tada5hi/authup/commit/f69321538afbd2923287209593cdebcedaa29637))





# [0.12.0](https://github.com/Tada5hi/authup/compare/v0.11.1...v0.12.0) (2023-01-28)


### Features

* use tsc for transpiling of decorator packages ([2c41385](https://github.com/Tada5hi/authup/commit/2c41385201f6555b0bacaf09af5ad9779ab2a6c5))





## [0.11.1](https://github.com/Tada5hi/authup/compare/v0.11.0...v0.11.1) (2023-01-27)


### Bug Fixes

* **deps:** bump ilingo to v2.2.1 ([eebc902](https://github.com/Tada5hi/authup/commit/eebc902495debf127679f8c2619deef00249b041))
* **deps:** bump nodemailer from 6.9.0 to 6.9.1 ([#808](https://github.com/Tada5hi/authup/issues/808)) ([bb240b3](https://github.com/Tada5hi/authup/commit/bb240b33d87fc1eeaab5ee55c1dc9f8a4da50bb4))
* **deps:** bump pg from 8.8.0 to 8.9.0 ([#807](https://github.com/Tada5hi/authup/issues/807)) ([9b607d6](https://github.com/Tada5hi/authup/commit/9b607d6c170fb79e35300c8e074a5cbac4353ec8))
* **deps:** updated dependencies ([b3d221c](https://github.com/Tada5hi/authup/commit/b3d221c862c4f4dbd0ccf018566ef00796fcd591))
* **server-http:** relative path resolving ([4f8d3e6](https://github.com/Tada5hi/authup/commit/4f8d3e60d69907d1982d0bd32b542512e10c3bdc))





# [0.11.0](https://github.com/Tada5hi/authup/compare/v0.10.1...v0.11.0) (2023-01-27)


### Bug Fixes

* **deps:** bump cookiejar from 2.1.3 to 2.1.4 ([#777](https://github.com/Tada5hi/authup/issues/777)) ([3aa1a41](https://github.com/Tada5hi/authup/commit/3aa1a414a971d3f13c28388df0c2ff0fc6fe71a9))
* **deps:** bump express-validator from 6.14.2 to 6.14.3 ([#772](https://github.com/Tada5hi/authup/issues/772)) ([632a942](https://github.com/Tada5hi/authup/commit/632a94288fa5f7017cf6e0731647c0517f4dc058))
* **deps:** bump rc9 from 2.0.0 to 2.0.1 ([#789](https://github.com/Tada5hi/authup/issues/789)) ([943df77](https://github.com/Tada5hi/authup/commit/943df77563c2d282ff1fc716179409fd41e30036))
* **deps:** bump redis-extension from 1.2.0 to 1.2.1 ([#795](https://github.com/Tada5hi/authup/issues/795)) ([17afd4e](https://github.com/Tada5hi/authup/commit/17afd4e3ffaaf4320d1f5847a91ef160a5acbafe))
* **deps:** updated nuxt to v3.1.1 ([8070cf0](https://github.com/Tada5hi/authup/commit/8070cf083b7efe2a21b4fd2e8106a612eaba5de4))
* prefix node module imports with node: ([e866876](https://github.com/Tada5hi/authup/commit/e866876f6a64f50946ca7fd9945fce0958ebd6d9))
* **ui:** add nav toggling + add additional nesting layer header/sidebar ([07ea051](https://github.com/Tada5hi/authup/commit/07ea051a5226a266699d1e849a21b6c5c85d0613))
* **vue:** replaced esbuild with swc core ([a59a667](https://github.com/Tada5hi/authup/commit/a59a667fb5ca580464703311b776159f91bbc91a))


### Features

* **ui:** add initial head meta tags ([536cb08](https://github.com/Tada5hi/authup/commit/536cb08fad8e887ec7b334d577dd40bfe685f310))





## [0.10.1](https://github.com/Tada5hi/authup/compare/v0.10.0...v0.10.1) (2023-01-23)


### Bug Fixes

* **deps:** bump vitepress from 1.0.0-alpha.38 to 1.0.0-alpha.40 ([#771](https://github.com/Tada5hi/authup/issues/771)) ([47b8f94](https://github.com/Tada5hi/authup/commit/47b8f944ea4b8d1062c2dec9986c0893a0d0849a))
* **deps:** reverted minimatch version to v5 ([7385d0d](https://github.com/Tada5hi/authup/commit/7385d0d25b729087000f81d2d04c2033f7464958))





# [0.10.0](https://github.com/Tada5hi/authup/compare/v0.9.0...v0.10.0) (2023-01-20)


### Features

* bump (peer-) dependency version ([f2faacb](https://github.com/Tada5hi/authup/commit/f2faacb0f19b81251bb063dd49a2d91539e4e39d))





# [0.9.0](https://github.com/Tada5hi/authup/compare/v0.8.0...v0.9.0) (2023-01-20)


### Bug Fixes

* **deps:** bump locter from 0.6.2 to 0.7.1 ([9e1d44b](https://github.com/Tada5hi/authup/commit/9e1d44b580826202f8e210c7e4f2e45531398b22))
* **deps:** bump minimatch from 5.1.2 to 6.1.5 ([#763](https://github.com/Tada5hi/authup/issues/763)) ([179226c](https://github.com/Tada5hi/authup/commit/179226cc1c312cc7c95c2fe1711164df15b1dfe1))
* **deps:** bump vitepress from 1.0.0-alpha.36 to 1.0.0-alpha.38 ([#757](https://github.com/Tada5hi/authup/issues/757)) ([327b220](https://github.com/Tada5hi/authup/commit/327b220512f789d014092274d34347b8fadd8d6d))
* **deps:** updated typeorm-extension ([3b0aee9](https://github.com/Tada5hi/authup/commit/3b0aee95c23fbe619b611f67c11f77832c2a582e))
* **server-common:** use logger for env loading error ([985bee9](https://github.com/Tada5hi/authup/commit/985bee9ae0842aa8c2583561fe971b04d5376d0c))


### Features

* lazy password grant + minor entity management ui guards ([127ec1c](https://github.com/Tada5hi/authup/commit/127ec1c13f108f2a032aba67dd3b662d35251dc7))
* **server-http:** increase max requests per minute ([9e82df4](https://github.com/Tada5hi/authup/commit/9e82df4399be7b295163a06694c6d147cf34dc33))
* **ui:** fix store usage + implemented realm state ([4384c55](https://github.com/Tada5hi/authup/commit/4384c55d66dcc7919df3508e4f96b5189cbc3a60))
* **ui:** implemented realm switching in admin area ([d902af7](https://github.com/Tada5hi/authup/commit/d902af78d85c270f75425eef01e191a1cc7504ac))





# [0.8.0](https://github.com/Tada5hi/authup/compare/v0.7.0...v0.8.0) (2023-01-16)


### Bug Fixes

* **deps:** bump @types/jsonwebtoken from 9.0.0 to 9.0.1 ([f2ef31c](https://github.com/Tada5hi/authup/commit/f2ef31c46eae74a9d8b8d219a3bcb418d2d48bb0))
* **deps:** bump continu from 1.0.4 to 1.0.5 ([069a816](https://github.com/Tada5hi/authup/commit/069a81689500f95d0e32542b9eb2e0493c18ce43))
* **deps:** bump nodemailer from 6.8.0 to 6.9.0 ([fb374e4](https://github.com/Tada5hi/authup/commit/fb374e42faa4443876c28a91ffd78b51d9276f5c))
* **deps:** bump smob from 0.0.6 to 0.0.7 ([535685c](https://github.com/Tada5hi/authup/commit/535685cfb55e58dfa88635d1f08c0e3909d417dd))
* **deps:** bump vitepress from 1.0.0-alpha.35 to 1.0.0-alpha.36 ([aeaf9f2](https://github.com/Tada5hi/authup/commit/aeaf9f2bdcf195fffa411c00632837fc7cba7a36))


### Features

* replaced ts-jest & partially rollup with swc ([bf2b1aa](https://github.com/Tada5hi/authup/commit/bf2b1aa7ed4f0ee9e63fabf0d1d38754bbfa3310))





# [0.7.0](https://github.com/Tada5hi/authup/compare/v0.6.3...v0.7.0) (2023-01-11)


### Bug Fixes

* **deps:** bump @routup/static from 0.2.1 to 0.4.0 ([3cd7461](https://github.com/Tada5hi/authup/commit/3cd7461fb0a36221c5db1e8d34ad9930a8cc1b68))
* **deps:** bump locter from 0.6.1 to 0.6.2 ([b50a892](https://github.com/Tada5hi/authup/commit/b50a892101f677a91d8661c1d74627310c8d54c6))
* **server-http:** expire date creation for authorization code ([07ba21a](https://github.com/Tada5hi/authup/commit/07ba21ae9227068b1618c65012f47ae2da0a616a))
* **server-http:** expire date creation for refresh token ([3cd443c](https://github.com/Tada5hi/authup/commit/3cd443c559c45d901c613e946470dd4aabb3a916))


### Features

* unified entity columns for sqlite, mysql & postgres ([f379caa](https://github.com/Tada5hi/authup/commit/f379caac7b7f95145629734b692a7d38a472c9b2))





## [0.6.3](https://github.com/Tada5hi/authup/compare/v0.6.2...v0.6.3) (2023-01-10)


### Bug Fixes

* **common:** peer-dependency version ([76902ca](https://github.com/Tada5hi/authup/commit/76902ca1aadbcf9f96de147f428c2e322bfee916))





## [0.6.2](https://github.com/Tada5hi/authup/compare/v0.6.1...v0.6.2) (2023-01-10)


### Bug Fixes

* **deps:** bump json5 from 1.0.1 to 1.0.2 ([8f9e305](https://github.com/Tada5hi/authup/commit/8f9e30537e934fd9d0e871224b019ea60d92191d))
* **deps:** bump luxon from 1.28.0 to 1.28.1 ([b7cde23](https://github.com/Tada5hi/authup/commit/b7cde236b60b5042c0ccda66671f52b8b2b275b6))
* **deps:** updated peer-dependencies + oauth2 client library ([d91981e](https://github.com/Tada5hi/authup/commit/d91981e7cafe0def6fef26e5daa3042524c9a3e0))





## [0.6.1](https://github.com/Tada5hi/authup/compare/v0.6.0...v0.6.1) (2023-01-08)


### Bug Fixes

* robot secret env parsing ([19e81cb](https://github.com/Tada5hi/authup/commit/19e81cb3efb20d92101f39b5feff4c0b3ab5fc39))





# [0.6.0](https://github.com/Tada5hi/authup/compare/v0.5.0...v0.6.0) (2023-01-08)


### Bug Fixes

* oauth2 authorization code grant flow ([6422a9b](https://github.com/Tada5hi/authup/commit/6422a9b207474596363b3d48ce12e0c8e184ae8d))


### Features

* add prometheus + rate-limit support ([5b1a9cd](https://github.com/Tada5hi/authup/commit/5b1a9cdb7edafa7b1e696a2b68d41bef5ae2c397))





# [0.5.0](https://github.com/Tada5hi/authup/compare/v0.4.0...v0.5.0) (2023-01-08)


### Bug Fixes

* **deps:** bump @routup/static from 0.1.2 to 0.2.0 ([61ebacb](https://github.com/Tada5hi/authup/commit/61ebacba1d9f4a7eb6e882d0e3096b6e79c1eedd))
* **deps:** bump @routup/static from 0.2.0 to 0.2.1 ([39296ff](https://github.com/Tada5hi/authup/commit/39296fff669071757c777cdb6c32b9e7556ea713))
* **deps:** bump @types/jsonwebtoken from 8.5.9 to 9.0.0 ([17bc27b](https://github.com/Tada5hi/authup/commit/17bc27b85466a34a61b0d4c89e516760d549d42e))
* **deps:** bump @types/morgan from 1.9.3 to 1.9.4 ([389ee97](https://github.com/Tada5hi/authup/commit/389ee97c0a02710797bfaf35a08a82d857d86671))
* **deps:** bump jsonwebtoken from 8.5.1 to 9.0.0 ([34e9209](https://github.com/Tada5hi/authup/commit/34e9209d27899f6cf7a0be72676290ba2a62ebed))
* **deps:** bump typeorm-extension from 2.4.0 to 2.4.1 ([406b70b](https://github.com/Tada5hi/authup/commit/406b70b95ee7be043ca09b5b2c2057422f1d33dc))
* **deps:** bump vitepress from 1.0.0-alpha.33 to 1.0.0-alpha.35 ([77acc30](https://github.com/Tada5hi/authup/commit/77acc3076084140fb7be4cad23a3a576778b1264))
* **server-database:** enable/disable robot depending on config value ([080cd83](https://github.com/Tada5hi/authup/commit/080cd8375cb151dde656bb3fdda3666351a1d1a1))
* **server:** reset migrations + run migration transaction individually ([82d70a5](https://github.com/Tada5hi/authup/commit/82d70a56250bb18a29d32832571db6e13c1652a5))


### Features

* add healthcheck cli command ([208c62f](https://github.com/Tada5hi/authup/commit/208c62fbde68da0c1ae63378e47692d9a889d3cc))
* add robot/user renaming constraints + non owned permission assign ([ea12e73](https://github.com/Tada5hi/authup/commit/ea12e7309c6d539ec005cc5460ef50a2ebe8c931))
* **server-database:** updated indexes + realmified resources ([cb5e19e](https://github.com/Tada5hi/authup/commit/cb5e19ef1e49cdde6c0e63c6e59167638a9f79d6))
* **server-http:** allow name/slug identifier for fetching resource ([c05a69f](https://github.com/Tada5hi/authup/commit/c05a69f46da14e08966acd636644e65addc83370))





# [0.4.0](https://github.com/Tada5hi/authup/compare/v0.3.1...v0.4.0) (2022-12-21)


### Bug Fixes

* **deps:** bump @types/nodemailer from 6.4.6 to 6.4.7 ([148e5fe](https://github.com/Tada5hi/authup/commit/148e5fe574a26b940be0de43a950852a832ae7dc))
* **deps:** bump locter from 0.6.0 to 0.6.1 ([236bf62](https://github.com/Tada5hi/authup/commit/236bf627fc338e670671615c2a6b036811aff086))
* **deps:** bump minimatch from 5.1.1 to 5.1.2 ([c656530](https://github.com/Tada5hi/authup/commit/c656530601d987367e957a917b11e28bf09868c4))
* **deps:** bump typeorm-extension from 2.3.1 to 2.4.0 ([17b1307](https://github.com/Tada5hi/authup/commit/17b1307b5d466cdf95523dec42688f6564fb8069))
* **deps:** bump vitepress from 1.0.0-alpha.30 to 1.0.0-alpha.31 ([1f8fbc1](https://github.com/Tada5hi/authup/commit/1f8fbc1f4241affcf0753f61369c3b933f331f02))
* **deps:** bump vitepress from 1.0.0-alpha.31 to 1.0.0-alpha.32 ([3363cc3](https://github.com/Tada5hi/authup/commit/3363cc3af8f9faa72ec7b50ee7a26a04cef9a695))
* **deps:** bump zod from 3.19.1 to 3.20.1 ([8c7075e](https://github.com/Tada5hi/authup/commit/8c7075e27f7105f89dddf7bec2c341e146788771))
* **deps:** bump zod from 3.20.1 to 3.20.2 ([4477c61](https://github.com/Tada5hi/authup/commit/4477c6160da7a579db589e49f81c22aaca4e414c))
* updated routup dependency ([94f6797](https://github.com/Tada5hi/authup/commit/94f6797b51f4dff18e88e6a54836f5f131936802))


### Features

* add scope management (http-endpoint, db-entity, ...) ([2ab4236](https://github.com/Tada5hi/authup/commit/2ab42364e44f032cb93c9946c40a9fd71f287c44))
* further enhancement for client & scope management ([29d1f3e](https://github.com/Tada5hi/authup/commit/29d1f3ee5ecde14afa0b692dd9589887bc2df54e))
* only pre-parse cookie & query if options are set ([528c414](https://github.com/Tada5hi/authup/commit/528c414756e6f6fddf362d12c37e4b0a549f92b0))
* **ui:** add oauth2 authorization modal ([858e972](https://github.com/Tada5hi/authup/commit/858e9723dc3bd319b5b05f4a29f5c1a6d1e690fd))
* use continu for config management ([88b057d](https://github.com/Tada5hi/authup/commit/88b057dd6f15fb77c6a25197b51e6e0765e4fbe5))





## [0.3.1](https://github.com/Tada5hi/authup/compare/v0.3.0...v0.3.1) (2022-12-12)


### Bug Fixes

* **ui:** minor enahcenement to auth store & middleware ([80b97d0](https://github.com/Tada5hi/authup/commit/80b97d02977795ece02d60d4daff5eae58d03028))





# [0.3.0](https://github.com/Tada5hi/authup/compare/v0.2.2...v0.3.0) (2022-12-12)


### Bug Fixes

* **server-database:** better constraints for robot-,client-&role-entity ([d519cfd](https://github.com/Tada5hi/authup/commit/d519cfd90b4ce0f7f7b0cf5f1af1f48cbe4b2c64))
* **server-http:** enhance {user,role,robot} endpoint validation ([842afcc](https://github.com/Tada5hi/authup/commit/842afccee90a0c3f7510ba61edf1cfe9f7840033))
* **server-http:** minor issue with user validation ([1bc4a65](https://github.com/Tada5hi/authup/commit/1bc4a655e6f3ed6b9dca5679a13db32d1978da9b))
* **ui:** minor fixes (list-builder,{client,permission}-form,...) ([666b41f](https://github.com/Tada5hi/authup/commit/666b41f2fccc370815046087a621882f0159f1cc))


### Features

* add client/application management ([5327e9b](https://github.com/Tada5hi/authup/commit/5327e9bf411dfeeadef60d8f28ea81e0bc638f38))
* allow non realm assigned clients ([3be4011](https://github.com/Tada5hi/authup/commit/3be401106c5b03f1151c182e63eae0a0d543fa36))
* enhanced & extended permission management ([3c33bd0](https://github.com/Tada5hi/authup/commit/3c33bd0e0dcf1035d546fce375a76bb1c1312a05))
* refactored db schema - uuid as primary key for realm & perms ([9f9d10e](https://github.com/Tada5hi/authup/commit/9f9d10e5e1e2fc739f9f3c26a0eb0b4449097d19))
* **server-http:** set realm_name in token payload ([b6a5783](https://github.com/Tada5hi/authup/commit/b6a578329d77b240d4117fb626065512dcfcef2c))





## [0.2.2](https://github.com/Tada5hi/authup/compare/v0.2.1...v0.2.2) (2022-12-09)


### Bug Fixes

* **deps:** bump typeorm-extension from 2.3.0 to 2.3.1 ([aaccef7](https://github.com/Tada5hi/authup/commit/aaccef744d37f10146c9905611d9b819bc080a30))
* **routup-http:** updated rotuup dependencies ([da6a6a7](https://github.com/Tada5hi/authup/commit/da6a6a7ebd75fc20f05db9b7540070e6fea2d187))





## [0.2.1](https://github.com/Tada5hi/authup/compare/v0.2.0...v0.2.1) (2022-12-09)


### Bug Fixes

* **server-http:** add missing type export ([5c0a994](https://github.com/Tada5hi/authup/commit/5c0a994116655e091d847d99d291b817b6ff02db))





# [0.2.0](https://github.com/Tada5hi/authup/compare/v0.1.6...v0.2.0) (2022-12-09)


### Bug Fixes

* **server-http:** expose use-request-env util ([201fdab](https://github.com/Tada5hi/authup/commit/201fdabe29eeec7faadeb52b11db419ce4129119))


### Features

* **server-database:** add migration generate fn ([7a5b364](https://github.com/Tada5hi/authup/commit/7a5b364eebf5f0e0da0c9bc3e51fed89b2a2e547))





## [0.1.6](https://github.com/Tada5hi/authup/compare/v0.1.5...v0.1.6) (2022-12-08)


### Bug Fixes

* **authup:** better process output parsing ([edc3ca4](https://github.com/Tada5hi/authup/commit/edc3ca471821d2ef7f122e8cdc86452364d56a69))





## [0.1.5](https://github.com/Tada5hi/authup/compare/v0.1.4...v0.1.5) (2022-12-08)


### Bug Fixes

* **ui:** make output file executable ([ba21fad](https://github.com/Tada5hi/authup/commit/ba21fadd4ff062091283ca5ff632bb5279f1655b))





## [0.1.4](https://github.com/Tada5hi/authup/compare/v0.1.3...v0.1.4) (2022-12-08)


### Bug Fixes

* use package-name for npx execution ([401dd26](https://github.com/Tada5hi/authup/commit/401dd267ea556ba86c126ffb3ba4a16388c04475))





## [0.1.3](https://github.com/Tada5hi/authup/compare/v0.1.2...v0.1.3) (2022-12-08)


### Bug Fixes

* **authup:** reading config for ui & server ([605d8ee](https://github.com/Tada5hi/authup/commit/605d8eecc70a63ff2ad0a5267aaef56525c98759))





## [0.1.2](https://github.com/Tada5hi/authup/compare/v0.1.1...v0.1.2) (2022-12-08)


### Bug Fixes

* **server:** add shebang to cli entrypoint ([f77eb85](https://github.com/Tada5hi/authup/commit/f77eb85a55d4becdcd996a634a4fbcc463b2cba4))





## [0.1.1](https://github.com/Tada5hi/authup/compare/v0.1.0...v0.1.1) (2022-12-08)


### Bug Fixes

* **authup:** use module path only as fallback for execution ([e0ddcb0](https://github.com/Tada5hi/authup/commit/e0ddcb09c04a9b5c6a4e12c95a618d527fbc4a30))
* **server-http:** make local package.json existence optional ([d6105fa](https://github.com/Tada5hi/authup/commit/d6105fa9213cde311bf6238b35b381cc5832320b))





# 0.1.0 (2022-12-08)


### Bug Fixes

* applying default web-url ([02435bb](https://github.com/Tada5hi/authup/commit/02435bb9667d1450a0800ea883ed8e7297312458))
* bump typeorm-extension & rapiq version ([a980f80](https://github.com/Tada5hi/authup/commit/a980f80c35cb6a581886d398e3e3317815507e3b))
* bump typeorm-extension, rapiq & routup version ([e37b993](https://github.com/Tada5hi/authup/commit/e37b993bfbf3d11b24c696d59f1382cc4379a72c))
* **deps:** bump @ebec/http from 0.0.4 to 0.1.0 ([016baa2](https://github.com/Tada5hi/authup/commit/016baa22fd25390b0320e90d77a0fb870716c294))
* **deps:** bump @vue-layout/core from 0.1.0 to 0.1.1 ([1284918](https://github.com/Tada5hi/authup/commit/1284918cf1efcc2af98066f65ad2d58f72630ac2))
* **deps:** bump bcrypt from 5.0.1 to 5.1.0 ([be88eee](https://github.com/Tada5hi/authup/commit/be88eee35a09780120df3870e40888ec608ba711))
* **deps:** bump better-sqlite3 from 7.6.2 to 8.0.0 ([0a0a3b4](https://github.com/Tada5hi/authup/commit/0a0a3b4075c60864d55ac3e7f163b0c18c092e5a))
* **deps:** bump bootstrap from 5.2.1 to 5.2.2 ([84e13eb](https://github.com/Tada5hi/authup/commit/84e13ebc5a3e302efce9d350f001b30389349379))
* **deps:** bump dotenv from 16.0.2 to 16.0.3 ([19ac616](https://github.com/Tada5hi/authup/commit/19ac6162d463bf70a5b39ddfc606f09c78bf8692))
* **deps:** bump locter from 0.2.2 to 0.3.1 ([17a44c0](https://github.com/Tada5hi/authup/commit/17a44c0774a6ddf8824405f19167ec2486e857ec))
* **deps:** bump locter from 0.3.1 to 0.3.2 ([e636ef7](https://github.com/Tada5hi/authup/commit/e636ef75df4eca677a39da94ec351eee9125070c))
* **deps:** bump nodemailer from 6.7.8 to 6.8.0 ([3826392](https://github.com/Tada5hi/authup/commit/38263920d2a7691d9c6214b1c5b0f006225a1d71))
* **deps:** bump regenerator-runtime from 0.13.9 to 0.13.10 ([a84c0db](https://github.com/Tada5hi/authup/commit/a84c0db55f9033baa8bbb2d1cd1106b66bf80256))
* **deps:** bump swagger-ui-express from 4.5.0 to 4.6.0 ([1c1e416](https://github.com/Tada5hi/authup/commit/1c1e4161cf6523ad416c7981f36bb12bd56207a9))
* **deps:** bump typeorm-extension from 2.1.10 to 2.1.11 ([31adcd3](https://github.com/Tada5hi/authup/commit/31adcd30d6aa06512374c8e87b1f5e3e6674209b))
* **deps:** bump typeorm-extension from 2.1.11 to 2.1.12 ([d26000f](https://github.com/Tada5hi/authup/commit/d26000f7242283259bb63a8b3b44c43194014199))
* **deps:** bump typeorm-extension from 2.1.12 to 2.1.14 ([4351470](https://github.com/Tada5hi/authup/commit/4351470990f88b7f2c5c46236369a3d96360271d))
* **deps:** bump typeorm-extension from 2.1.14 to 2.1.15 ([1edfaba](https://github.com/Tada5hi/authup/commit/1edfabae3a95fec9073806494ae673574f682c04))
* **deps:** bump typeorm-extension from 2.2.10 to 2.2.11 ([2659666](https://github.com/Tada5hi/authup/commit/26596666b0eb690494bc5299b3e437da7f14ea95))
* **deps:** bump typeorm-extension from 2.2.11 to 2.2.12 ([9b9d5b5](https://github.com/Tada5hi/authup/commit/9b9d5b5692527aa4ed4fe357c5d6e0c5be513a5e))
* **deps:** bump typeorm-extension from 2.2.12 to 2.2.13 ([329d26b](https://github.com/Tada5hi/authup/commit/329d26b8772966d887ddffdc9998c619444441da))
* **deps:** bump typeorm-extension from 2.2.8 to 2.2.9 ([9d2a7a2](https://github.com/Tada5hi/authup/commit/9d2a7a24500b055a44c0894edb08666994127109))
* **deps:** bump typeorm-extension from 2.2.9 to 2.2.10 ([fde1bcd](https://github.com/Tada5hi/authup/commit/fde1bcd60ec597fd7f842d8465478000591225eb))
* **deps:** bump vitepress from 1.0.0-alpha.16 to 1.0.0-alpha.17 ([3f7cf8f](https://github.com/Tada5hi/authup/commit/3f7cf8f7ea8260ef8bb811635b294b6d59cbbd19))
* **deps:** bump vitepress from 1.0.0-alpha.17 to 1.0.0-alpha.19 ([2d6d968](https://github.com/Tada5hi/authup/commit/2d6d9686e4e1c1f7087b432214bd8621c20d2c0d))
* **deps:** bump vitepress from 1.0.0-alpha.19 to 1.0.0-alpha.20 ([61651d2](https://github.com/Tada5hi/authup/commit/61651d2ae4bcf104083e8f6b275c7e77de18f586))
* **deps:** bump vitepress from 1.0.0-alpha.20 to 1.0.0-alpha.21 ([c0ca022](https://github.com/Tada5hi/authup/commit/c0ca022c78d5454b4a8703bdc44443f3dcd870b8))
* **deps:** bump vitepress from 1.0.0-alpha.21 to 1.0.0-alpha.22 ([4e7be2f](https://github.com/Tada5hi/authup/commit/4e7be2fc4609f9197c7405ce60e67db1d2264676))
* **deps:** bump vitepress from 1.0.0-alpha.25 to 1.0.0-alpha.26 ([4e5cd53](https://github.com/Tada5hi/authup/commit/4e5cd53dc925c3415e459b9d69fdc218ba81575b))
* **deps:** bump vitepress from 1.0.0-alpha.26 to 1.0.0-alpha.28 ([f0bf20b](https://github.com/Tada5hi/authup/commit/f0bf20b4357bcca8f22301dfe5bcff696261cd3f))
* **deps:** bump vitepress from 1.0.0-alpha.28 to 1.0.0-alpha.29 ([4236bef](https://github.com/Tada5hi/authup/commit/4236befc9f148ec822137b0a40f248ff66d328d6))
* **deps:** bump vitepress from 1.0.0-alpha.29 to 1.0.0-alpha.30 ([8f25c6c](https://github.com/Tada5hi/authup/commit/8f25c6c51c511d9c9d30b38faf12c5cf2a2f57f4))
* **deps:** bump vue from 3.2.39 to 3.2.40 ([e878b09](https://github.com/Tada5hi/authup/commit/e878b09808b7bda6abef052c5b9b67ecb687b14e))
* **deps:** bump vue from 3.2.40 to 3.2.41 ([8009eb1](https://github.com/Tada5hi/authup/commit/8009eb103df2f96bbd222c1640ff113d78abb02e))
* **deps:** bump vue from 3.2.41 to 3.2.44 ([219a272](https://github.com/Tada5hi/authup/commit/219a27243bbe0a1b31bbcb3a1f7204c8557669c6))
* **deps:** bump vue from 3.2.44 to 3.2.45 ([fda7de1](https://github.com/Tada5hi/authup/commit/fda7de10263b8df071ff9b79081ccebc11d98ce9))
* **deps:** bump yargs from 17.5.1 to 17.6.0 ([e6b70e2](https://github.com/Tada5hi/authup/commit/e6b70e218b5bbb685e59eaad1ecc093d5484c0cb))
* **deps:** bump yargs from 17.6.0 to 17.6.2 ([621c7bc](https://github.com/Tada5hi/authup/commit/621c7bcb14e478dc98a780a45bab92f4077a1d14))
* **deps:** increased swagger lib version ([a986e1a](https://github.com/Tada5hi/authup/commit/a986e1a2b387bb6f30d42578ac8a98182493127d))
* **deps:** updated dependencies ([1a3e934](https://github.com/Tada5hi/authup/commit/1a3e93407c9fbf1fa8fdbeecb7bf20bbbe4170de))
* **deps:** updated dependencies ([6518175](https://github.com/Tada5hi/authup/commit/6518175b0a827bdd91eb63a7fd36740dbc8e23b1))
* **deps:** updated hapic-* ([e6bc7b9](https://github.com/Tada5hi/authup/commit/e6bc7b9d388a4dda2d9f194a23b8ab37cf05e2b6))
* **deps:** updated routup ( & decorators) ([c3c0aba](https://github.com/Tada5hi/authup/commit/c3c0aba7d11e9075821f536e16fe2167dc8a5e7d))
* http endpoints with query relations ([47141a1](https://github.com/Tada5hi/authup/commit/47141a1a5f41875b1469d537b2d2ccb1442931be))
* nginx reverse proxy + add query sort for permissions ([b939cfa](https://github.com/Tada5hi/authup/commit/b939cfa1f94fb38450c0fa388688c71bf4a4d795))
* run database-seed for integrity on upgrade ([80c6e48](https://github.com/Tada5hi/authup/commit/80c6e483dbc0a436589b012633621fe73d9893ef))
* **server-adapter:** replaced express with routup ([1e44e1f](https://github.com/Tada5hi/authup/commit/1e44e1f4e918578e4fb79fb9442d6adc7fbb46c9))
* **server-core:** added missing realm_id filter for roles endpoint ([6186aa1](https://github.com/Tada5hi/authup/commit/6186aa1c827578e04780c6d9adad8a03594790a2))
* **server-core:** adjustment for response status-codes & test suite ([e575b7b](https://github.com/Tada5hi/authup/commit/e575b7b4d9cc1d39f06813bf1052bf69ac66a295))
* **server-core:** keep subscribers during upgrade ([8239763](https://github.com/Tada5hi/authup/commit/823976326e2629ab55e7b7f8ca5980dd58294943))
* **server-core:** replaced swagger-ui serve middleware ([bf096a2](https://github.com/Tada5hi/authup/commit/bf096a2e7c11fd5e25977eedceab98fa29bbce17))
* **server-core:** swagger generation ([a660de5](https://github.com/Tada5hi/authup/commit/a660de5b1a99dee7a300853f10c00282fef52a07))
* **server-core:** swagger generation ([d91cd5f](https://github.com/Tada5hi/authup/commit/d91cd5fbb55607036dace944f1ac25cf52da338d))
* **server-core:** use option of core build output for swagger options ([e68d978](https://github.com/Tada5hi/authup/commit/e68d978479ed6e90f7443984a04096ac11375f15))
* **server-utils:** ensure token payload is decoded ([eecb656](https://github.com/Tada5hi/authup/commit/eecb6566e922a2e0ba917e028531fdc72c89391c))
* **server:** add migration file ([40a1e08](https://github.com/Tada5hi/authup/commit/40a1e08c87b527d6bf046c0d55a6b408f5e5b72b))
* updated typeorm-extension & smob dependency ([50ea810](https://github.com/Tada5hi/authup/commit/50ea810b4ffae39291ec29317e6f7da371dc875d))
* **vue:** exports + restructrure file structure ([2bfc512](https://github.com/Tada5hi/authup/commit/2bfc512989b46a57877957f10991e351fa544d60))
* **vue:** extendend submit handler create context ([af26051](https://github.com/Tada5hi/authup/commit/af260513f7ced8373eac9355e7a5b778feb72535))


### Features

* add global cli & enhanced config handling ([95a1549](https://github.com/Tada5hi/authup/commit/95a1549c70ed18e9bc58e2f4fb5734712ab20a35))
* add void logger ([14a321e](https://github.com/Tada5hi/authup/commit/14a321ec4f39559da156ebc592fa8118dc5d5be0))
* better config handling ([b1582b7](https://github.com/Tada5hi/authup/commit/b1582b798174c2c44e06271f3250db637a159bfd))
* enhance check for readable & writable realm resources ([a048358](https://github.com/Tada5hi/authup/commit/a048358f3e6bc1ddfbffe2ec76148b1ebee276ed))
* only allow robot/role permission assignment for owned permissions ([9dfd9d3](https://github.com/Tada5hi/authup/commit/9dfd9d39ed4420f5d42b4fa9e03e88f04f840189))
* prepare global cli ([ed4539c](https://github.com/Tada5hi/authup/commit/ed4539c0b736f8b522e7a1af716ff6e3ab2d8200))
* renamed server-utils to server-common package ([f3b50e8](https://github.com/Tada5hi/authup/commit/f3b50e8021c4d3fd8ed78d1de33266ddc5714aa7))
* **server-core:** replaced http framework ([6273ae6](https://github.com/Tada5hi/authup/commit/6273ae680f82a4e27ba527b9eb260bb81ee75d20))
* **ui:** add identity-provider management + explicit import NuxtPage ([2cca37b](https://github.com/Tada5hi/authup/commit/2cca37b666cbece3c2b212a9787d5f3f49866144))
* **ui:** added domain list event management + minor fixes ([b5062db](https://github.com/Tada5hi/authup/commit/b5062dbe940c9cf7f29713864a7ddb5b08cfddf5))


### Performance Improvements

* enhanced swagger generation ([84113ad](https://github.com/Tada5hi/authup/commit/84113ad10c3c1a8164772216cf455cf7700e46bf))
* optimized http endpoints + merged github workflows ([cba2de4](https://github.com/Tada5hi/authup/commit/cba2de47c9ecce74c42be21ae951f90264b982df))
* **server-core:** further http endpoint optimization for request query ([31997e5](https://github.com/Tada5hi/authup/commit/31997e5b3ccb19ceb708037ad87ae1e13c77601f))
