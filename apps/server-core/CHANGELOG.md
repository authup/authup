# Change Log

## [1.0.0-beta.84](https://github.com/authup/authup/compare/v1.0.0-beta.83...v1.0.0-beta.84) (2027-01-01)


### ⚠ BREAKING CHANGES

* **access:** `getMany` answers `{ data, meta }` instead of an array, `IApiTokenRepository` needs `findMany` instead of `findManyBy`, and the option `now` is replaced by `clock`, an `IClock`.
* **client-web-kit:** deny a permission check whose realm is undefined
* **server-core:** `usePermissionCheck` denies while a passed `realm` is `undefined`

### Features

* **access:** state which grants a holder may pass on to a token ([#4256](https://github.com/authup/authup/issues/4256)) ([6c6a631](https://github.com/authup/authup/commit/6c6a631ee77373b2a903442e90d7150158b04bbb))
* adopt upstream features and export the activity boxes ([#4251](https://github.com/authup/authup/issues/4251)) ([ef8dba0](https://github.com/authup/authup/commit/ef8dba0157a6fee9ff7923d17b414b59b7b34079))
* **server-core:** make the time bucket of [@stats](https://github.com/stats) optional ([#4231](https://github.com/authup/authup/issues/4231)) ([6b7ba3d](https://github.com/authup/authup/commit/6b7ba3dd0a1aa9cb9ac07b8cbad3fdbea75554bd))


### Bug Fixes

* **client-web-kit:** deny a permission check whose realm is undefined ([6b7ba3d](https://github.com/authup/authup/commit/6b7ba3dd0a1aa9cb9ac07b8cbad3fdbea75554bd))
* **client-web-kit:** keep useId stable between the server render and the browser ([#4232](https://github.com/authup/authup/issues/4232)) ([6b7ba3d](https://github.com/authup/authup/commit/6b7ba3dd0a1aa9cb9ac07b8cbad3fdbea75554bd))
* **deps:** bump the minorandpatch group across 1 directory with 6 updates ([#4257](https://github.com/authup/authup/issues/4257)) ([0a65027](https://github.com/authup/authup/commit/0a650270a8510054e9a8c893e68dc18081d38d2e))
* read role and permission assignments with any of their permissions ([#4246](https://github.com/authup/authup/issues/4246)) ([2d6e00a](https://github.com/authup/authup/commit/2d6e00a1341a2479a1a147281d6885997e4fec70))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/core-http-kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/core-kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/errors bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/i18n bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/server-config bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/server-console-kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/server-kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/specs bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84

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
* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* **deps:** bump the majorprod group across 1 directory with 2 updates ([#4205](https://github.com/authup/authup/issues/4205)) ([a42b6a0](https://github.com/authup/authup/commit/a42b6a03fc12283a3611335f46ed8eb6178bba5d))
* **deps:** bump the minorandpatch group across 1 directory with 14 updates ([#4194](https://github.com/authup/authup/issues/4194)) ([2e995ef](https://github.com/authup/authup/commit/2e995ef644c5248f8748f4c3112423c14e95fed5))
* **deps:** bump the minorandpatch group with 2 updates ([#4203](https://github.com/authup/authup/issues/4203)) ([fc1426a](https://github.com/authup/authup/commit/fc1426ae352bd64641953fd36bdd544c49246f29))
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


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-http-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/errors bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/i18n bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/server-config bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/server-console-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/server-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/specs bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83

## [1.0.0-beta.82](https://github.com/authup/authup/compare/v1.0.0-beta.81...v1.0.0-beta.82) (2026-12-21)


### Bug Fixes

* **server-core:** send the user id as a deprecated id claim on /userinfo ([cdc4181](https://github.com/authup/authup/commit/cdc4181061ab8abcd84590c324fbf4995214827d))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/core-http-kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/core-kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/errors bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/i18n bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/server-config bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/server-console-kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/server-kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/specs bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82

## [1.0.0-beta.81](https://github.com/authup/authup/compare/v1.0.0-beta.80...v1.0.0-beta.81) (2026-12-21)


### ⚠ BREAKING CHANGES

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
* recognise a client by certificate authority and subject, dns name or uri ([#4119](https://github.com/authup/authup/issues/4119)) ([ba16f47](https://github.com/authup/authup/commit/ba16f47a10273403f14d1e2d75c1bd5c6ca9da67))
* redirect GET / to the landing page and require S256 for PKCE ([#4127](https://github.com/authup/authup/issues/4127)) ([4acc0c0](https://github.com/authup/authup/commit/4acc0c0f74614056b4acaf86e1eadd514763d777))
* replace @authup/server-config-kit with confinity v3 ([#4157](https://github.com/authup/authup/issues/4157)) ([f466ad7](https://github.com/authup/authup/commit/f466ad73c79c17d51c02047a2d2fc1c5ff37794d))
* show owners and browse definitions by folder in the admin console ([#4134](https://github.com/authup/authup/issues/4134)) ([ea414a5](https://github.com/authup/authup/commit/ea414a5fb33e277ea57b7d16e530d048dbc62c86))


### Bug Fixes

* accept traefik's client certificate header and bind the default policy on creation ([#4121](https://github.com/authup/authup/issues/4121)) ([7d7b1d6](https://github.com/authup/authup/commit/7d7b1d607c90f268619f3dc955491a07b5b5e952))
* **deps:** bump the minorandpatch group across 1 directory with 16 updates ([#4130](https://github.com/authup/authup/issues/4130)) ([32cb038](https://github.com/authup/authup/commit/32cb0386ef8fa28fc1a85bcca659b39a8811412e))
* **deps:** bump the minorandpatch group with 2 updates ([#4137](https://github.com/authup/authup/issues/4137)) ([1ca561e](https://github.com/authup/authup/commit/1ca561e240347a68bd475a3cf7d2814bc6010a46))
* follow openid connect for scopes, claims and endpoints ([#4139](https://github.com/authup/authup/issues/4139)) ([d643855](https://github.com/authup/authup/commit/d6438552401c12204af9886cedaca0f768b2df82))
* prepare v1.0.0-beta.81 (merge unreleased migrations, review follow-ups, versions) ([#4158](https://github.com/authup/authup/issues/4158)) ([d5d5d72](https://github.com/authup/authup/commit/d5d5d7263966a1c0656dca76f388127dcfa077b9))
* **server-core:** answer OpenID Connect claims on /userinfo ([#4132](https://github.com/authup/authup/issues/4132)) ([2add74d](https://github.com/authup/authup/commit/2add74dab87d4b4978b6acd4b2d0db9b387c0098))
* **server-core:** store the password reset code after the mail was sent ([#4155](https://github.com/authup/authup/issues/4155)) ([de6e330](https://github.com/authup/authup/commit/de6e33079434ea45562d7e1f94fd3afa47c78b0c))


### Code Refactoring

* **access:** define a policy, not a policy type ([#4152](https://github.com/authup/authup/issues/4152)) ([5c9b87b](https://github.com/authup/authup/commit/5c9b87ba5ad4a9cba0add3164a254676550b04cc))
* **access:** let the caller name the policy fields a compare ignores ([#4154](https://github.com/authup/authup/issues/4154)) ([62913a3](https://github.com/authup/authup/commit/62913a35dc64f80e8fcbad68aa5db00c7a85f7d1))
* **access:** name a permission with its policies and reach a grant ([#4147](https://github.com/authup/authup/issues/4147)) ([f4b9867](https://github.com/authup/authup/commit/f4b9867a5a9379426e8b14ca7d818319478b06b3))
* **access:** split the policy type into BasePolicy and AnyPolicy ([#4153](https://github.com/authup/authup/issues/4153)) ([3e859c4](https://github.com/authup/authup/commit/3e859c4566a74ac3976292014e5b749d2fec5167))
* **access:** trim the public api and check grants by default ([#4146](https://github.com/authup/authup/issues/4146)) ([30b5bfd](https://github.com/authup/authup/commit/30b5bfda801e6e9a6f3398e18060423a2a2bb891))
* use snake_case names for the built-in policies ([#4129](https://github.com/authup/authup/issues/4129)) ([5c20cde](https://github.com/authup/authup/commit/5c20cdef0f2b4f07fc079a6fc34a1b8b00b702e4))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/core-http-kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/core-kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/errors bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/i18n bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/server-config bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/server-console-kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/server-kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/specs bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81

## [1.0.0-beta.80](https://github.com/authup/authup/compare/v1.0.0-beta.79...v1.0.0-beta.80) (2026-12-17)


### Features

* **server-console-kit:** let a console restrict form, style, image and font sources ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))


### Bug Fixes

* **access:** ask an unreachable decision point once per subject and withhold credential fields ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))
* **authup:** refuse page bounds the query codec does not transport ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))
* **deps:** bump the minorandpatch group with 3 updates ([#4107](https://github.com/authup/authup/issues/4107)) ([23afa5f](https://github.com/authup/authup/commit/23afa5f505397011c20b2b391ad46ba2cb9de8fe))
* **server-adapter-web:** answer a failed catalog read with an upstream error ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))
* **server-core:** deny an authorization check about a deactivated subject ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))
* **server-core:** find a text attribute value that reads as a number ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))
* **server-core:** print every issue of a refused provisioning file ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/core-http-kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/core-kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/errors bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/i18n bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/server-config bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/server-config-kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/server-console-kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/server-kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/specs bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Features

* **access:** ask a remote policy endpoint over hapic, through the environment's proxy ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **access:** ask an AuthZEN policy decision point through a remote policy ([#4073](https://github.com/authup/authup/issues/4073)) ([093c561](https://github.com/authup/authup/commit/093c56129e5bc4b9213b87deffc5013d88bb6b3e))
* **access:** define policy types with descriptors ([5235812](https://github.com/authup/authup/commit/52358125f4e76d4cfea629d1a7e2940df98958cd))
* **access:** host the actor context and catalog cache and export isSameGrant ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))
* **access:** let a policy engine ask decision points beyond the local one ([#4075](https://github.com/authup/authup/issues/4075)) ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **access:** name the resource an attributes policy reads and check its query keys ([#4071](https://github.com/authup/authup/issues/4071)) ([f3ca875](https://github.com/authup/authup/commit/f3ca8757a41668c3a2354402afee94558c88b503))
* **authup:** print the JSON Schema of a theme manifest with authup theme schema ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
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
* **client-web-components:** keep a stored attributes policy query the rules cannot show unchanged ([41962ad](https://github.com/authup/authup/commit/41962ad2f496823fd3fc141d268e695f1a0b9e65))
* **deps:** bump the minorandpatch group and allow mysql RSA key retrieval ([#4049](https://github.com/authup/authup/issues/4049)) ([ced9ab0](https://github.com/authup/authup/commit/ced9ab0c76e76ed7202661e932c65b619b4a64db))
* **deps:** bump the minorandpatch group with 3 updates ([#4083](https://github.com/authup/authup/issues/4083)) ([fb67f68](https://github.com/authup/authup/commit/fb67f68347a9f2a8d2f66fcb2dc63b96caf42230))
* **errors:** answer the fallback status for a code that names an inherited object member ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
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


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-http-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/errors bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/i18n bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-config bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-config-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-console-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/specs bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### ⚠ BREAKING CHANGES

* custom user attributes are no longer merged into the user record; read them with fields=+attributes. locale and colorMode are written through the user, not as /user-attributes rows.
* custom user attributes are no longer merged into the user record; read them with fields=+attributes. locale and colorMode are written through the user, not as /user-attributes rows.
* **client-admin-console:** @authup/i18n drops the unused TranslatorTranslationCommonKey members LOCKED, NOT_LOCKED and EMAIL_NOT_VERIFIED.
* **client-admin-console:** the per-junction assignment components (AClientPermissionAssignments, AUserRoleAssignment and the rest of both families for client-permission, client-role, client-scope, permission-client, permission-policy, permission-role, permission-user, role-client, role-permission, role-user, scope-client, user-permission and user-role) are removed. Use the entity data views with a junction filter instead. AIdentityProviderRoleAssignments stays: a role mapping carries a claim condition the data views cannot edit.
* **client-web-kit:** syncTranslatorLocaleFromManager is removed from @authup/client-web-kit. Call syncLocale(app, { match: matchLocale }) from @ilingo/vuecs instead.
* the image no longer strips a leading server/core from the container command, and the worker answers GET / with 404.

### Features

* add a filter rail and sortable columns to the admin console ([#3939](https://github.com/authup/authup/issues/3939)) ([cbb9f23](https://github.com/authup/authup/commit/cbb9f23ea63ecc4beb163d6eb4729a4f53c104a7))
* adopt routup body media types, upsert responses and route coverage ([#3920](https://github.com/authup/authup/issues/3920)) ([64cc972](https://github.com/authup/authup/commit/64cc972fd306a55effbf2b17051fdf981d27fc3b))
* adopt routup, hapic, nuxt and vuecs features ([#3933](https://github.com/authup/authup/issues/3933)) ([35bfa2e](https://github.com/authup/authup/commit/35bfa2e5d4493ecfb74d32e1b84e84c0e349cb27))
* bump dependencies and adopt their new features ([#3914](https://github.com/authup/authup/issues/3914)) ([aaf787b](https://github.com/authup/authup/commit/aaf787b98e6409c8f3e68e54a051d37f3093f551))
* **client-admin-console:** check permissions and section the record overviews ([#3962](https://github.com/authup/authup/issues/3962)) ([33448df](https://github.com/authup/authup/commit/33448dfc3fc199954a538a08428db6f5981d1580))
* **client-admin-console:** group record pages into overview, access, security and activity ([#3945](https://github.com/authup/authup/issues/3945)) ([489eac4](https://github.com/authup/authup/commit/489eac42217fdc7bc19a598a02f678a25d411fff))
* **client-admin-console:** live URL generator, cross-realm performer filter, permission check data ([#3971](https://github.com/authup/authup/issues/3971)) ([9cb5081](https://github.com/authup/authup/commit/9cb50818440bb182fc50a79a9fe60d6b1c2490a5))
* **client-web-kit:** adopt new vuecs and ilingo locale and pagination features ([#3938](https://github.com/authup/authup/issues/3938)) ([58990a5](https://github.com/authup/authup/commit/58990a563be0a0a8c3859b7e6ede82019f42ab4c))
* clientMatch policy and client_admin role ([#3913](https://github.com/authup/authup/issues/3913)) ([29b08be](https://github.com/authup/authup/commit/29b08be9bfc970248dab41ae6f376bd3f13a689f))
* **core-http-kit:** realm for createClientTokenCreator ([#3912](https://github.com/authup/authup/issues/3912)) ([cafe55f](https://github.com/authup/authup/commit/cafe55ffd380df90f91ac1234d9a96a60f9b1d72)), closes [#3908](https://github.com/authup/authup/issues/3908)
* **core-kit:** give client and identity-provider validation failures their own codes ([#3994](https://github.com/authup/authup/issues/3994)) ([0ec9ee5](https://github.com/authup/authup/commit/0ec9ee5f83b3ea1695fcaa9c86d8e9f6a1b5cbbe)), closes [#3948](https://github.com/authup/authup/issues/3948)
* custom user and role attributes under attributes ([#4016](https://github.com/authup/authup/issues/4016)) ([739c6f0](https://github.com/authup/authup/commit/739c6f0c45dd076c2fe706ee0b912118c0f754fa))
* entity change feed for durable delivery of domain events ([#3919](https://github.com/authup/authup/issues/3919)) ([287ec70](https://github.com/authup/authup/commit/287ec70c3757e99a9d061f0ab10fb8a889ba4ba0))
* per-realm workflow settings ([#4020](https://github.com/authup/authup/issues/4020)) ([4f0bf16](https://github.com/authup/authup/commit/4f0bf160c5ca3a5a7c97bb5aa70753972c8087a4))
* realm-aware device page and attribute and preference forms ([#4036](https://github.com/authup/authup/issues/4036)) ([14f7c8e](https://github.com/authup/authup/commit/14f7c8e3f00e63eb98e412106fc8e6cf64b80384))
* remove the image's server/core prefix and the worker's GET / ([#3936](https://github.com/authup/authup/issues/3936)) ([94405b8](https://github.com/authup/authup/commit/94405b8ee1ae9b5901bd34cf2b2ef9ad12e7b371))
* serve a landing page to browsers at GET / ([#4006](https://github.com/authup/authup/issues/4006)) ([57a86b9](https://github.com/authup/authup/commit/57a86b95eae89efe7cb61cdad24fd8598d841744))
* serve the deployment status at /.well-known/authup-configuration ([#4007](https://github.com/authup/authup/issues/4007)) ([41c5997](https://github.com/authup/authup/commit/41c5997d19ba0bf5d8d11dd367344cf557f33c8e))
* **server-core:** find audit events by every entity they touch ([#3944](https://github.com/authup/authup/issues/3944)) ([ff03149](https://github.com/authup/authup/commit/ff031497ddf7aa8d35c1fcd8f183bbf0189cc080))
* **server-core:** identity-provider and policy settings on the attribute store ([#4035](https://github.com/authup/authup/issues/4035)) ([98ee28d](https://github.com/authup/authup/commit/98ee28d2150636d3447d913eaf597651d9b71934))
* **server-core:** mint entity ids as UUIDv7 ([#3923](https://github.com/authup/authup/issues/3923)) ([2ffe117](https://github.com/authup/authup/commit/2ffe11725bde51fc8764d0c9a9eee3c428ea106c)), closes [#3918](https://github.com/authup/authup/issues/3918)
* store attribute values as text and filter them through a value hash ([#4039](https://github.com/authup/authup/issues/4039)) ([281ff9b](https://github.com/authup/authup/commit/281ff9ba98aa2e8015e7e28208442b894fa46466))
* store attribute values with their type ([#4015](https://github.com/authup/authup/issues/4015)) ([f8bd0f9](https://github.com/authup/authup/commit/f8bd0f9ab62219eda04a36818a1ed2e8a3672f2e))


### Bug Fixes

* adopt envix 2 and typeorm-extension 4.7 ([#3959](https://github.com/authup/authup/issues/3959)) ([6c43e73](https://github.com/authup/authup/commit/6c43e737759bf52c546a4fbdab13773fa3444a04))
* beta.77 review follow-ups (delegation spec, upgrade notes, release config) ([#3901](https://github.com/authup/authup/issues/3901)) ([091464b](https://github.com/authup/authup/commit/091464be7f1202c6766bffbaff6e0a31d2620fc9))
* beta.78 review follow-ups (policy options, legacy attributes, refresh queue, versions) ([#4046](https://github.com/authup/authup/issues/4046)) ([01c08b9](https://github.com/authup/authup/commit/01c08b927d86925e7e84dad56a785423ec28a092))
* **deps:** bump tada5hi/monoship from 2.2.1 to 2.3.0 ([#4021](https://github.com/authup/authup/issues/4021)) ([51b9910](https://github.com/authup/authup/commit/51b9910c94cfadd0b29b7914e60c1a618366882e))
* **deps:** bump the minorandpatch group across 1 directory with 15 updates ([#3972](https://github.com/authup/authup/issues/3972)) ([47966fc](https://github.com/authup/authup/commit/47966fc1501d606164beb1e5f28d69946506fb77))
* **server-core:** answer a server error with its status text ([#4005](https://github.com/authup/authup/issues/4005)) ([4eab9d4](https://github.com/authup/authup/commit/4eab9d466af09c1d96706dbb5b8fa9041cfb3381))
* **server-core:** complete event references and audit cascaded deletes ([#4014](https://github.com/authup/authup/issues/4014)) ([c6856d2](https://github.com/authup/authup/commit/c6856d2c1aff41fdea5a0fe777de5812e3afcc3c))
* **server-core:** give event references an id primary key ([#3950](https://github.com/authup/authup/issues/3950)) ([9220496](https://github.com/authup/authup/commit/9220496ab5b36d07ad4756df2470dd7a9e71a2f8))
* **server-core:** stamp iat and exp of an exchanged token from one clock read ([3722b67](https://github.com/authup/authup/commit/3722b67671624c5daab2fbe29fc9bedf3584077d))
* **server-core:** validate partial identity-provider updates and adopt rapiq 2.8.1 features ([#4042](https://github.com/authup/authup/issues/4042)) ([05e8a01](https://github.com/authup/authup/commit/05e8a01e837cddd55c44a0a0a0a25d1622befc86))
* **specs:** make OAuth2TokenGrantResponse.expires_in optional ([#3993](https://github.com/authup/authup/issues/3993)) ([13fbff3](https://github.com/authup/authup/commit/13fbff37ff5c8fbb9a648855980f262f32ec420c)), closes [#3988](https://github.com/authup/authup/issues/3988)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-http-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/errors bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/i18n bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-config bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-config-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-console-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/specs bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78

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

* **deps:** bump all dependencies except typescript and envix ([#3880](https://github.com/authup/authup/issues/3880)) ([7e85d52](https://github.com/authup/authup/commit/7e85d52b0e89e63f715aa80ab5469e3e0047c0f4))
* **deps:** bump routup to 6.5 and the routup plugins ([#3883](https://github.com/authup/authup/issues/3883)) ([6412493](https://github.com/authup/authup/commit/6412493b07c253592837d00fadc595c444dff43b))
* resolve uuid-shaped names after an id miss, token subjects by id only ([#3896](https://github.com/authup/authup/issues/3896)) ([f7a2438](https://github.com/authup/authup/commit/f7a2438476571126148827a0c9ee92dd6c053bf8)), closes [#3848](https://github.com/authup/authup/issues/3848)
* **server-adapter-kit:** upstream errors, redis cache package ([#3894](https://github.com/authup/authup/issues/3894)) ([8354fff](https://github.com/authup/authup/commit/8354fff1955b0bbfa6d6e40fab47b66269e4c086))
* **server-core:** lock CLI migrations, drop the public qualifier ([#3891](https://github.com/authup/authup/issues/3891)) ([5d87eba](https://github.com/authup/authup/commit/5d87ebaa6a82cfcd349624e1f93a37aa14c04d00))
* write explicit extensions on relative imports ([f08d954](https://github.com/authup/authup/commit/f08d954210d0da91b9513f416e863c2e230a61c0)), closes [#3843](https://github.com/authup/authup/issues/3843)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/core-http-kit bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/core-kit bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/errors bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/i18n bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/kit bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/server-config bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/server-config-kit bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/server-console-kit bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/server-kit bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/specs bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77

## [1.0.0-beta.76](https://github.com/authup/authup/compare/v1.0.0-beta.75...v1.0.0-beta.76) (2026-11-13)


### Features

* answer /livez and /readyz on every listener ([#3842](https://github.com/authup/authup/issues/3842)) ([5f0f568](https://github.com/authup/authup/commit/5f0f56807809ce3a8dad16c211838b982dbec1f8))
* bound and abort client calls and token verification ([#3834](https://github.com/authup/authup/issues/3834)) ([9a6efdc](https://github.com/authup/authup/commit/9a6efdc02895c14c9a8994d3da71fec7cc6fd3b4))


### Bug Fixes

* **deps:** bump routup and typeorm, adopt nodemailer send signal ([#3839](https://github.com/authup/authup/issues/3839)) ([cb7981b](https://github.com/authup/authup/commit/cb7981bf67beddca12f836c44fed44201388cf1a))
* **deps:** bump the minorandpatch group across 1 directory with 38 updates ([#3837](https://github.com/authup/authup/issues/3837)) ([ec11818](https://github.com/authup/authup/commit/ec11818f5d5cd6aa35bc3a1948e8173fce4027e4))
* **server-core:** evaluate record policies on the full row and keep the candidate total ([#3832](https://github.com/authup/authup/issues/3832)) ([18043b7](https://github.com/authup/authup/commit/18043b725b82d78be4d55cedb73634cab7bad8a2))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/core-http-kit bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/core-kit bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/errors bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/i18n bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/kit bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/server-config bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/server-config-kit bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/server-console-kit bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/server-kit bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/specs bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76

## [1.0.0-beta.75](https://github.com/authup/authup/compare/v1.0.0-beta.74...v1.0.0-beta.75) (2026-11-12)


### Features

* **core-kit:** allow camelCase token exchange capability types ([#3810](https://github.com/authup/authup/issues/3810)) ([3b8b5da](https://github.com/authup/authup/commit/3b8b5da17d8239d6a7e7007e61e1dcb6d6543542))
* localized event names and scope labels on the device and consent pages ([#3814](https://github.com/authup/authup/issues/3814)) ([48d66df](https://github.com/authup/authup/commit/48d66df3423e9668a3b395c012e034ede83f4152))
* **server-core:** register a tag-invalidated read cache ([#3815](https://github.com/authup/authup/issues/3815)) ([2979752](https://github.com/authup/authup/commit/2979752178de23d057bd761747b8fc6db2d53542))


### Bug Fixes

* **deps:** bump nodemailer ([#3809](https://github.com/authup/authup/issues/3809)) ([18b0fa6](https://github.com/authup/authup/commit/18b0fa6b9665710715c1bb5fe5fba5527bf5e36d))
* **deps:** bump redis-extension to v3 and ioredis to v6 ([#3820](https://github.com/authup/authup/issues/3820)) ([838cebe](https://github.com/authup/authup/commit/838cebe0cccddcc77c3865856e6aeeeeb702d260))
* **deps:** bump the minorandpatch group with 4 updates ([#3807](https://github.com/authup/authup/issues/3807)) ([2a2567f](https://github.com/authup/authup/commit/2a2567fbdc1ac26483d9aa37c6022f44fce4c8f7))
* **deps:** bump the minorandpatch group with 9 updates ([#3819](https://github.com/authup/authup/issues/3819)) ([0082ac6](https://github.com/authup/authup/commit/0082ac6593923b3744d8635f7d2747409e1583b9))
* policy pre-gate, inline policy children and cache-outage reads ([#3827](https://github.com/authup/authup/issues/3827)) ([d40eb8b](https://github.com/authup/authup/commit/d40eb8be0044d81600f7e43dfbf9428435e2210f))
* **server-core:** authorize path creates on the locked parent and fence cached grants ([#3813](https://github.com/authup/authup/issues/3813)) ([f4bcf52](https://github.com/authup/authup/commit/f4bcf52a480e9a693ea92835dcc5484e15463337))
* **server-core:** invalidate cached reads through derived tags ([#3816](https://github.com/authup/authup/issues/3816)) ([e55fd7f](https://github.com/authup/authup/commit/e55fd7fe16f33b82ee2d9e22307701a57165c692))
* **server-core:** report a grant whose policy cannot be projected instead of dropping it ([#3824](https://github.com/authup/authup/issues/3824)) ([8491e5b](https://github.com/authup/authup/commit/8491e5bb70bd2ea580b175fa0bb337b30abba145)), closes [#3823](https://github.com/authup/authup/issues/3823)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/core-http-kit bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/core-kit bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/errors bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/i18n bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/kit bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/server-config bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/server-config-kit bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/server-console-kit bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/server-kit bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/specs bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75

## [1.0.0-beta.74](https://github.com/authup/authup/compare/v1.0.0-beta.73...v1.0.0-beta.74) (2026-11-09)


### Features

* add rfc 8693 token exchange for delegated capability tokens ([#3802](https://github.com/authup/authup/issues/3802)) ([aa1fe5e](https://github.com/authup/authup/commit/aa1fe5eeb243b9bab0e3871596ea4518c89c4b4c))
* provision token exchange capabilities and guard exchange client authentication ([#3806](https://github.com/authup/authup/issues/3806)) ([d685bce](https://github.com/authup/authup/commit/d685bceddd5d2ebb1f9a56f2285fb4e9b65f1f4c))


### Bug Fixes

* **deps:** bump the minorandpatch group with 4 updates ([#3796](https://github.com/authup/authup/issues/3796)) ([6ec1932](https://github.com/authup/authup/commit/6ec19323d78af57cec99ade21a6c959d5176190c))
* **deps:** bump the minorandpatch group with 4 updates ([#3800](https://github.com/authup/authup/issues/3800)) ([de6f7d8](https://github.com/authup/authup/commit/de6f7d84cdb9bcb03cb809866a206de98fb92254))
* **server-core:** accept long issued JWTs in token introspection and revocation ([#3805](https://github.com/authup/authup/issues/3805)) ([e92e057](https://github.com/authup/authup/commit/e92e057df004c1550f9ed50620623f01753a9ebc))
* **server-core:** stop serving expired tokens from the verifier cache ([#3804](https://github.com/authup/authup/issues/3804)) ([cfc4e9c](https://github.com/authup/authup/commit/cfc4e9c1cf8a7cbc87980f02a59bbebb1d00140c)), closes [#3803](https://github.com/authup/authup/issues/3803)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/core-http-kit bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/core-kit bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/errors bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/i18n bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/kit bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/server-config bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/server-config-kit bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/server-console-kit bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/server-kit bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/specs bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74

## [1.0.0-beta.73](https://github.com/authup/authup/compare/v1.0.0-beta.72...v1.0.0-beta.73) (2026-11-01)


### ⚠ BREAKING CHANGES

* All Authup packages now require Node.js >=26.0.0.

### Bug Fixes

* **deps:** bump @peculiar/x509 ([#3782](https://github.com/authup/authup/issues/3782)) ([1317de3](https://github.com/authup/authup/commit/1317de3f50aa2f6080daf8df89aa9a9d608c88ec))
* **deps:** bump the minorandpatch group across 1 directory with 8 updates ([#3776](https://github.com/authup/authup/issues/3776)) ([f527380](https://github.com/authup/authup/commit/f527380156bcc4934b415a77a5f860799de7694e))
* harden record reach, concurrent updates and factor management ([#3793](https://github.com/authup/authup/issues/3793)) ([a3886da](https://github.com/authup/authup/commit/a3886da794c9ffc93027d6968f341fa30ed02241))
* **server-core:** harden attribute, policy, stats and MFA authorization ([#3792](https://github.com/authup/authup/issues/3792)) ([3e93fe7](https://github.com/authup/authup/commit/3e93fe76c277b0e7ae107a8c0caad33c2cdfcd3e))
* **server-core:** reject disabled LDAP identity providers ([#3788](https://github.com/authup/authup/issues/3788)) ([3814878](https://github.com/authup/authup/commit/38148782bb8615eeb255a907bc1a4a936a5ebcef))
* **server-core:** reject expired sessions during token introspection ([#3789](https://github.com/authup/authup/issues/3789)) ([4eb1136](https://github.com/authup/authup/commit/4eb1136ef3f17676dafe26264df9f9aa2338c2db))


### Build System

* require Node.js 26 and upgrade eslint config ([af74365](https://github.com/authup/authup/commit/af74365e779dfac0bdda276bfb77b822f47730fa))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/core-http-kit bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/core-kit bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/errors bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/i18n bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/kit bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/server-config bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/server-config-kit bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/server-console-kit bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/server-kit bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/specs bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73

## [1.0.0-beta.72](https://github.com/authup/authup/compare/v1.0.0-beta.71...v1.0.0-beta.72) (2026-10-27)


### ⚠ BREAKING CHANGES

* **server-core:** a permission, role, scope or policy created without a realmId is now global instead of landing in the caller's realm; a realm admin must send its realm id or receives 403. A name-keyed PUT or update without realmId addresses the global row (users, clients and identity providers: the caller's realm). An unknown realmId in the body answers 400. clientId can no longer be changed on update. Existing rows are not migrated; see the upgrade notes.
* `realms` on POST /authorization/check now selects the definition realms; the former meaning is `targetRealms`, in the request and on each entry. GET /authorization answers realmId, clientId and decisionStrategy. Upgrade the server and @authup/client-web-kit together.

### Features

* check realm- and client-owned permissions in the batch authorization check ([#3770](https://github.com/authup/authup/issues/3770)) ([bff9f21](https://github.com/authup/authup/commit/bff9f21fce84cd6756578a55e203a784299fb53a)), closes [#3769](https://github.com/authup/authup/issues/3769)
* **server-core:** treat an absent and a null realmId alike on create ([#3771](https://github.com/authup/authup/issues/3771)) ([e72bfc5](https://github.com/authup/authup/commit/e72bfc535932f4a9becc66c9e1158d3a28b557d9))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 6 updates ([#3762](https://github.com/authup/authup/issues/3762)) ([355fb17](https://github.com/authup/authup/commit/355fb17ffe76ecf53d3d4c352138a20bd1410fda))
* **server-core:** report no grants for an introspected token without the global scope ([#3773](https://github.com/authup/authup/issues/3773)) ([1a6aecc](https://github.com/authup/authup/commit/1a6aeccfb8c05c1322b0f9c6a4f481e1f967bf8b)), closes [#3749](https://github.com/authup/authup/issues/3749)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/core-http-kit bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/core-kit bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/errors bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/i18n bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/kit bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/server-config bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/server-config-kit bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/server-console-kit bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/server-kit bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/specs bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72

## [1.0.0-beta.71](https://github.com/authup/authup/compare/v1.0.0-beta.70...v1.0.0-beta.71) (2026-10-20)


### Bug Fixes

* **server-auth-console:** render identity provider links with the public url ([#3753](https://github.com/authup/authup/issues/3753)) ([b2cd648](https://github.com/authup/authup/commit/b2cd64871620a27e589d963f311f6dbdcbc3b1c0))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/core-http-kit bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/core-kit bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/errors bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/i18n bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/kit bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/server-config bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/server-config-kit bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/server-console-kit bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/server-kit bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/specs bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71

## [1.0.0-beta.70](https://github.com/authup/authup/compare/v1.0.0-beta.69...v1.0.0-beta.70) (2026-10-19)


### ⚠ BREAKING CHANGES

* **server-core:** evaluate single-record checks through the access record helpers ([#3735](https://github.com/authup/authup/issues/3735))
* **access:** a REALM_UPDATE grant at own (or ownOrNull) reach updates the actor's own realm only; before, the reach factor neutral-passed and such a grant updated every realm. resourceRealmMatch is deprecated.
* **server-core:** a permission or policy whose tree only reads the identity (no permission-binding policy) now evaluates for a token without `global` instead of denying. Grant-bound permissions still deny, and naming another subject on the check routes still requires permission_check.

### Features

* **access:** record-reach helpers and a required realm on entity updates ([#3732](https://github.com/authup/authup/issues/3732)) ([9a46f98](https://github.com/authup/authup/commit/9a46f987d4d134f46862ecba7b633aa853b77928))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 8 updates ([#3747](https://github.com/authup/authup/issues/3747)) ([072e407](https://github.com/authup/authup/commit/072e40743474056fd6cb5c4bdf2ff912d172b2f0))
* follow-ups from the README rewrite ([#3744](https://github.com/authup/authup/issues/3744)) ([#3750](https://github.com/authup/authup/issues/3750)) ([e79a2c6](https://github.com/authup/authup/commit/e79a2c6aeaa426c1d291cdaf7fb25770f4d2ebc5))
* **server-adapter-kit:** reject altered token strings and short RSA keys ([#3743](https://github.com/authup/authup/issues/3743)) ([ec15ef2](https://github.com/authup/authup/commit/ec15ef2a5f22926245870da213d2e0f93f68175e))
* **server-core:** let a token's scope restrict its grants, never its identity ([#3723](https://github.com/authup/authup/issues/3723)) ([37c8609](https://github.com/authup/authup/commit/37c8609954a0d348d5eadc5bf8b3752fcdbd2200))
* **server-core:** never substitute the caller's bearer for a supplied token ([#3724](https://github.com/authup/authup/issues/3724)) ([ff650b6](https://github.com/authup/authup/commit/ff650b60082282e271617b8fd6fc59ca13bc2a01))
* **server-core:** take a role attribute's realm from the stored role ([#3748](https://github.com/authup/authup/issues/3748)) ([2e2a826](https://github.com/authup/authup/commit/2e2a826328f30a20693e80226eeb73194d2e2e35))


### Code Refactoring

* **server-core:** evaluate single-record checks through the access record helpers ([#3735](https://github.com/authup/authup/issues/3735)) ([ad33d06](https://github.com/authup/authup/commit/ad33d068f58184aaeb85e9a45f9a8a885f1eb414))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/core-http-kit bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/core-kit bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/errors bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/i18n bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/kit bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/server-config bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/server-config-kit bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/server-console-kit bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/server-kit bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/specs bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70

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
* **deps:** bump the minorandpatch group with 30 updates ([#3716](https://github.com/authup/authup/issues/3716)) ([a615381](https://github.com/authup/authup/commit/a6153819c733522f4e556df96028d54c8578322a))
* harden login workflows, authorization reads and provisioning (security hardening 2/3) ([#3691](https://github.com/authup/authup/issues/3691)) ([ea60877](https://github.com/authup/authup/commit/ea60877881679eea9c0ac562281c6897a55b8707))
* harden the HTTP layer, domain events and client cookies (security hardening 3/3) ([#3692](https://github.com/authup/authup/issues/3692)) ([6f33cd6](https://github.com/authup/authup/commit/6f33cd63e89fbf18ea899cb3fe4bab16c11a45d8))
* **server-core:** resolve Basic names in the route realm or master ([#3715](https://github.com/authup/authup/issues/3715)) ([da615bd](https://github.com/authup/authup/commit/da615bdd48b634631c13c20ecbd6db0137cb60a7))


### Code Refactoring

* read the identity's grants from policy data ([#3702](https://github.com/authup/authup/issues/3702)) ([231bd6b](https://github.com/authup/authup/commit/231bd6b5982cd2ce3d677fc278bcadcf2e5e244c))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/core-http-kit bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/core-kit bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/errors bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/i18n bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/kit bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/server-config bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/server-config-kit bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/server-console-kit bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/server-kit bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/specs bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69

## [1.0.0-beta.68](https://github.com/authup/authup/compare/v1.0.0-beta.67...v1.0.0-beta.68) (2026-09-25)


### Features

* identity-provider enrollment gating ([#3675](https://github.com/authup/authup/issues/3675)) ([8ce62e2](https://github.com/authup/authup/commit/8ce62e2f66bff7cd1c3992d50aeefb65e21a2cbd))
* localized built-in names, shared console config, admin page harness, provisioning backfill batch ([#3661](https://github.com/authup/authup/issues/3661)) ([34d963f](https://github.com/authup/authup/commit/34d963f12c65c51dabee8316fc5c80ee1c0f3570))
* **server-core:** health endpoint for the worker role ([#3682](https://github.com/authup/authup/issues/3682)) ([e0f3462](https://github.com/authup/authup/commit/e0f3462731d5b49027bb7b37f06fd722505e9be4))


### Bug Fixes

* **kit:** keep the type of a serialized string ([#3673](https://github.com/authup/authup/issues/3673)) ([e4fc61a](https://github.com/authup/authup/commit/e4fc61a73c37bc237545e49103cca378beaaa34c)), closes [#3671](https://github.com/authup/authup/issues/3671)
* **server-core:** feed identity-provider mappers the merged claims ([#3680](https://github.com/authup/authup/issues/3680)) ([688f87f](https://github.com/authup/authup/commit/688f87fda40a3cc98852f63faf883ff69f9607c2)), closes [#3674](https://github.com/authup/authup/issues/3674)
* **server-core:** harden the extra-attribute writer ([#3672](https://github.com/authup/authup/issues/3672)) ([4a200c2](https://github.com/authup/authup/commit/4a200c25011ec931b025a17c45a10028e193a443)), closes [#3670](https://github.com/authup/authup/issues/3670)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/core-http-kit bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/core-kit bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/errors bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/i18n bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/kit bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/server-config bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/server-config-kit bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/server-console-kit bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/server-kit bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/specs bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68

## [1.0.0-beta.67](https://github.com/authup/authup/compare/v1.0.0-beta.66...v1.0.0-beta.67) (2026-09-24)


### ⚠ BREAKING CHANGES

* EntityStatsQuery drops granularity/days in favour of rapiq groups/aggregates, StatsGranularity and EntityStatsBucket are removed (EntityStatsRow, EventStatsRow), and EntityStatsMeta carries bucket instead of granularity/days.
* GET /schemas/:name is removed in favour of GET /<collection>/@schema, and client.schema.getOne(name) in favour of client.<entity>.getSchema(). The unreleased GET /events/stats moved to GET /events/@stats.

### Features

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
* evaluate UPDATE permissions against the stored row as well as the updated one ([#3655](https://github.com/authup/authup/issues/3655)) ([bbace32](https://github.com/authup/authup/commit/bbace32ad4f94607804eb1a1c974eb60188bae59))
* follow-ups of the per-realm folders feature ([#3645](https://github.com/authup/authup/issues/3645)) ([bb3a117](https://github.com/authup/authup/commit/bb3a117b965087204d6e7f1dd581bf50bf16d96f))
* **server-core:** answer the same status for a malformed uuid on every dialect ([#3651](https://github.com/authup/authup/issues/3651)) ([34c22d3](https://github.com/authup/authup/commit/34c22d3e1900a076f40f149a733c3839110a8efe)), closes [#3650](https://github.com/authup/authup/issues/3650)
* **server-core:** cache the authorization catalog reads with subscriber invalidation ([#3656](https://github.com/authup/authup/issues/3656)) ([2604842](https://github.com/authup/authup/commit/2604842ee36d5b0394624258dc12484aa3de6bd4))
* **server-core:** delete folder trees without mysql cascade chains ([#3659](https://github.com/authup/authup/issues/3659)) ([035d8c5](https://github.com/authup/authup/commit/035d8c50b6f75e05100af629a221177bd6e5f3ba))
* **server-core:** narrow the self-service session revoke by its filter ([#3648](https://github.com/authup/authup/issues/3648)) ([ee843c8](https://github.com/authup/authup/commit/ee843c8562ae809da41d5a856f60362f2f503001)), closes [#3642](https://github.com/authup/authup/issues/3642)
* settle a binding-node grant policy false and refuse an unloadable definition tree ([#3637](https://github.com/authup/authup/issues/3637)) ([771e33b](https://github.com/authup/authup/commit/771e33bcc7df1b479bdd5dbd196da11567568ddb)), closes [#3633](https://github.com/authup/authup/issues/3633) [#3634](https://github.com/authup/authup/issues/3634)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/core-http-kit bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/core-kit bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/errors bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/i18n bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/kit bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/server-config bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/server-config-kit bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/server-console-kit bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/server-kit bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/specs bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67

## [1.0.0-beta.66](https://github.com/authup/authup/compare/v1.0.0-beta.65...v1.0.0-beta.66) (2026-09-21)


### Features

* account-level locale and color mode preference ([#3622](https://github.com/authup/authup/issues/3622)) ([66b147c](https://github.com/authup/authup/commit/66b147ca95dd362b232a5806b5f7f181b576b02b))
* batch permission check at POST /authorization/check ([#3603](https://github.com/authup/authup/issues/3603)) ([57eb8d4](https://github.com/authup/authup/commit/57eb8d4dde731098ce76f88e794c0caead6618b3))
* carry the RP's language and color mode into the hosted pages ([#3620](https://github.com/authup/authup/issues/3620)) ([31817c5](https://github.com/authup/authup/commit/31817c5abd9c7b13b2933f03d19625712d746a6c))
* device authorization grant (RFC 8628) ([#3587](https://github.com/authup/authup/issues/3587)) ([3ce3fd4](https://github.com/authup/authup/commit/3ce3fd42f4b506fc11087a41bfc2ebb1441cf238))
* expose complete authorization through introspection ([#3584](https://github.com/authup/authup/issues/3584)) ([3240951](https://github.com/authup/authup/commit/32409512c342f7e0cfd9a70eb638b5c9023da571))
* gate consoles on POST /authorization/check ([#3617](https://github.com/authup/authup/issues/3617)) ([146bb23](https://github.com/authup/authup/commit/146bb2316143924465a88a14e0a4748700486bbf))
* identity-provider login on the device page, bounded lookup forgiveness, access-policy deny rows ([#3610](https://github.com/authup/authup/issues/3610)) ([045583a](https://github.com/authup/authup/commit/045583aeecd295e79a27c18cbaef89ed906998e6))
* serve the authorization catalog at GET /authorization and the identity's grants on introspection ([#3588](https://github.com/authup/authup/issues/3588)) ([bd9b7d0](https://github.com/authup/authup/commit/bd9b7d03cf16de5fb4fbb3b866970e53de0a2416))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 19 updates ([#3625](https://github.com/authup/authup/issues/3625)) ([99f4ad5](https://github.com/authup/authup/commit/99f4ad52db40a979fde073f37b08e02172fe945a))
* narrow a user's client-owned grants to the token's client ([#3606](https://github.com/authup/authup/issues/3606)) ([5efbd46](https://github.com/authup/authup/commit/5efbd464f638bf23d441fd7ebece74a0342d69da))
* reorganize device http controllers ([fdfc3ba](https://github.com/authup/authup/commit/fdfc3badce6a3069a5cade8a670aa4e598aa6a57))
* **server-core:** check all permissions of client-owned roles ([#3612](https://github.com/authup/authup/issues/3612)) ([0782658](https://github.com/authup/authup/commit/078265854239e97581d00a843e34b17a9f48301d))
* **server-core:** gate the global-capable entity reads by realm reach ([#3593](https://github.com/authup/authup/issues/3593)) ([3dcd690](https://github.com/authup/authup/commit/3dcd69037e096a64d176cf8c255d6a636cdccabc))
* **server-core:** gate the identity-provider-account read with the compiled WHERE ([#3602](https://github.com/authup/authup/issues/3602)) ([2f12476](https://github.com/authup/authup/commit/2f124762f69f7d75608a5ca08cc7539d9f6cd971))
* **server-core:** raise a failed grant load and take the attribute owner from the relation id ([#3628](https://github.com/authup/authup/issues/3628)) ([9fd027b](https://github.com/authup/authup/commit/9fd027b7176ac11b7b18337d872da0cb3d6eb01f))
* **server-core:** realm-gate the junction reads, count the device deny, state the post contract ([#3598](https://github.com/authup/authup/issues/3598)) ([32a4fbf](https://github.com/authup/authup/commit/32a4fbfd99471be43d0e03df7205f13838f4aea0))
* **server-core:** refuse a bearer issued to a client on POST /authorize and device approve ([#3611](https://github.com/authup/authup/issues/3611)) ([3755fac](https://github.com/authup/authup/commit/3755fac54fab80cf48c1cd8ce6e423ce3c12c423))
* **server-core:** scope the check routes to the caller, and gate checks for other subjects behind permission_check ([#3605](https://github.com/authup/authup/issues/3605)) ([7e1d06d](https://github.com/authup/authup/commit/7e1d06dae16c8f6b1a237f39fdab6a46a2c1ff06))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/core-http-kit bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/core-kit bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/errors bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/i18n bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/kit bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/server-config bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/server-config-kit bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/server-console-kit bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/server-kit bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/specs bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66

## [1.0.0-beta.65](https://github.com/authup/authup/compare/v1.0.0-beta.64...v1.0.0-beta.65) (2026-09-08)


### ⚠ BREAKING CHANGES

* `secretHashed` / `secretEncrypted` sent on a client update are ignored; rotate the secret through `POST /clients/:id/secret` to change the storage mode.
* resolveConfig and readConfigFromEnv of the three console services return a Promise; an embedder calling either directly needs an await.

### Features

* **core-http-kit,server-core,client-admin-console,i18n:** expose realm endpoints and deployment urls ([#3570](https://github.com/authup/authup/issues/3570)) ([cd18972](https://github.com/authup/authup/commit/cd1897203c61ff381adbe0a69bdcc11a8dfcbce1))
* record an audit event per back-channel logout delivery ([#3560](https://github.com/authup/authup/issues/3560)) ([4fbcd57](https://github.com/authup/authup/commit/4fbcd577bb91078bf8efdbe453685741224bb32c))
* rotate client secrets through a dedicated endpoint and encrypt them at rest ([#3562](https://github.com/authup/authup/issues/3562)) ([440f964](https://github.com/authup/authup/commit/440f9641996a816bbc60e81b71cb50f52dbc31b2))
* **server-core:** encrypt identity-provider secrets at rest ([#3569](https://github.com/authup/authup/issues/3569)) ([73e8a4e](https://github.com/authup/authup/commit/73e8a4ecfb9c1bec13b6c64321a5a8e72c08a034))
* **server-core:** project the query schema registry into the OpenAPI document ([#3561](https://github.com/authup/authup/issues/3561)) ([f04f631](https://github.com/authup/authup/commit/f04f6313f0af4a83c675745b7497a729ca176cdf))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 14 updates ([#3573](https://github.com/authup/authup/issues/3573)) ([867a3a2](https://github.com/authup/authup/commit/867a3a230c825649213194be824b69ab6fd6aac4))
* **server-core:** enforce uniqueness of global permissions, roles, scopes and policies ([#3565](https://github.com/authup/authup/issues/3565)) ([a49ce82](https://github.com/authup/authup/commit/a49ce82374442f813e9e1638996fdee77a9659aa))
* **server-core:** make the field-condition redaction structural on every findMany ([#3567](https://github.com/authup/authup/issues/3567)) ([0df6eaa](https://github.com/authup/authup/commit/0df6eaa70825b9c937c63a52ef2a77b5d7078801)), closes [#3329](https://github.com/authup/authup/issues/3329)
* **server-core:** read-gate hashed client secrets like plaintext ones ([#3566](https://github.com/authup/authup/issues/3566)) ([d4e0ee3](https://github.com/authup/authup/commit/d4e0ee3820ae6af7d0a57933879f026b34482be5)), closes [#3328](https://github.com/authup/authup/issues/3328)
* **server-core:** serialize provisioning across replicas with an advisory lock ([#3558](https://github.com/authup/authup/issues/3558)) ([8bb218c](https://github.com/authup/authup/commit/8bb218c18dd3f13379aa58d97266a3bcfcf89727))
* work the beta.64 audit backlog ([#3555](https://github.com/authup/authup/issues/3555)) ([2332346](https://github.com/authup/authup/commit/23323463284dde07befd743479d20bf160c1e567))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/core-http-kit bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/core-kit bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/errors bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/i18n bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/kit bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/server-config bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/server-config-kit bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/server-console-kit bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/server-kit bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/specs bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65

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

* **client-web-kit:** retain the introspection email on store.user ([#3517](https://github.com/authup/authup/issues/3517)) ([107aff4](https://github.com/authup/authup/commit/107aff4337abdabcabe2c5046281160e55726294)), closes [#3506](https://github.com/authup/authup/issues/3506)
* **deps:** bump nodemailer in the minorandpatch group ([#3552](https://github.com/authup/authup/issues/3552)) ([52036e9](https://github.com/authup/authup/commit/52036e907d13731fc50d6cf6a32c00183ac85976))
* **deps:** bump the minorandpatch group across 1 directory with 26 updates ([#3537](https://github.com/authup/authup/issues/3537)) ([0ba8493](https://github.com/authup/authup/commit/0ba8493d76b742ee22572f15d65bfcc76bf71032))
* email_verified gets a column of its own, and the OIDC claims get declared ([#3525](https://github.com/authup/authup/issues/3525)) ([05d2783](https://github.com/authup/authup/commit/05d2783b43eca4fc01adb1b7eba1d9989339cb19))
* resolve beta.64 release blockers ([#3553](https://github.com/authup/authup/issues/3553)) ([7016523](https://github.com/authup/authup/commit/7016523d6fa6c179a8c3b7a5330a6ee5c6478897))
* **server-config,server-auth-console,authup:** reach the API on an internal address ([#3551](https://github.com/authup/authup/issues/3551)) ([a7f56f5](https://github.com/authup/authup/commit/a7f56f5b80b0f97d40cafafa4153477933a5e84b)), closes [#3550](https://github.com/authup/authup/issues/3550)
* **server-core,docs:** boot on sqlite when no database is configured ([#3549](https://github.com/authup/authup/issues/3549)) ([a730461](https://github.com/authup/authup/commit/a730461746457be2d2a74a055e7c1470a76413b2))
* **server-core,server-kit:** write the entity audit row on the persist transaction ([#3545](https://github.com/authup/authup/issues/3545)) ([38bf1f5](https://github.com/authup/authup/commit/38bf1f5c36c13f5f87cff164030c6a877ccd168b))
* **server-core:** make the just-in-time dev mode reachable ([#3492](https://github.com/authup/authup/issues/3492)) ([cca0247](https://github.com/authup/authup/commit/cca02471c853194199829948eea16826b83609a5))
* **server-core:** read the CLI meta from the package, refuse stray positionals on start/worker ([#3502](https://github.com/authup/authup/issues/3502)) ([68e81d7](https://github.com/authup/authup/commit/68e81d7c013bc9d60676f1e5e2ad60e6d3ffd91d))
* **server-core:** refuse an unknown migration operation instead of applying migrations ([#3544](https://github.com/authup/authup/issues/3544)) ([0c8d288](https://github.com/authup/authup/commit/0c8d288bc5a204f74a6422540373504fdae95e7c)), closes [#3542](https://github.com/authup/authup/issues/3542)


### Code Refactoring

* **server-config:** drop the server. prefix from every config section ([#3533](https://github.com/authup/authup/issues/3533)) ([775d095](https://github.com/authup/authup/commit/775d095b5fd49e66422153fa97b08eb375e241ab))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/core-http-kit bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/core-kit bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/errors bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/i18n bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/kit bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/server-config-kit bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/server-config bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/server-console-kit bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/server-kit bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/specs bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64

## [1.0.0-beta.63](https://github.com/authup/authup/compare/v1.0.0-beta.62...v1.0.0-beta.63) (2026-08-20)


### ⚠ BREAKING CHANGES

* **server-core:** align the token endpoint with RFC 7662/7009 ([#3488](https://github.com/authup/authup/issues/3488))
* **client-account-console:** a resource request carrying an expired, revoked or otherwise unverifiable bearer now answers 401 instead of 400. The error code is unchanged. The token endpoint keeps answering 400, but an unparsable refresh token now carries `invalid_grant` rather than `invalid_token`.
* **server-core:** `GET /identity-providers/:id` is no longer anonymous.
* AuthorizationRequest.target is removed. Set the destination as a `redirect` parameter on the redirect_uri instead. A client whose registered redirect pattern is the exact callback URL with no wildcard must widen it to match the query.

### Features

* **server-core:** complete a federated login through the hosted authorize ladder ([#3475](https://github.com/authup/authup/issues/3475)) ([31ad488](https://github.com/authup/authup/commit/31ad488ded840bf09ebd089e5619f32fbdb75589))
* **server-core:** verify the upstream provider's amr/acr per identity provider ([#3479](https://github.com/authup/authup/issues/3479)) ([3bfdcd5](https://github.com/authup/authup/commit/3bfdcd5deb674415832692c13014cbf608e99e76))


### Bug Fixes

* carry the post-login destination through the authorize flow ([#3476](https://github.com/authup/authup/issues/3476)) ([9d89a21](https://github.com/authup/authup/commit/9d89a21c180bd67612c1d640bdecab562dfb2f1e))
* **client-account-console:** render a retryable error state on a failed page load ([#3484](https://github.com/authup/authup/issues/3484)) ([11326f2](https://github.com/authup/authup/commit/11326f25a0d433137481ee6a482271a734518244))
* **deps:** bump the minorandpatch group with 4 updates ([#3472](https://github.com/authup/authup/issues/3472)) ([f10db10](https://github.com/authup/authup/commit/f10db108572b4382f6643780eae7a59a68c729d8))
* **server-core:** align the token endpoint with RFC 7662/7009 ([#3488](https://github.com/authup/authup/issues/3488)) ([50cb0f4](https://github.com/authup/authup/commit/50cb0f46749a59bec2abeca23edda64ae8378f89))
* **server-core:** gate the identity provider record read ([#3483](https://github.com/authup/authup/issues/3483)) ([865641d](https://github.com/authup/authup/commit/865641d5f96c25e58771fdb8c1e75008b715065c))
* **server-core:** writable directory defaults ([#3474](https://github.com/authup/authup/issues/3474)) ([32a6b13](https://github.com/authup/authup/commit/32a6b13737f7acbff4e334a496311b0309fbdf62))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/client-account-console bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/client-auth-console bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/core-http-kit bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/core-kit bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/errors bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/i18n bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/kit bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/server-kit bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/specs bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63

## [1.0.0-beta.62](https://github.com/authup/authup/compare/v1.0.0-beta.61...v1.0.0-beta.62) (2026-08-18)


### Bug Fixes

* **deps:** bump @rapiq/* to ^2.2.0 ([46c660b](https://github.com/authup/authup/commit/46c660b05fa2ad34d7ea233ebbbdd6baa40122c9))
* **deps:** bump hapic packages and typeorm-extension to their latest versions ([bff4b10](https://github.com/authup/authup/commit/bff4b10f29d57e42afca5e331b775ac1f6900970))
* **deps:** bump the minorandpatch group across 1 directory with 16 updates ([#3461](https://github.com/authup/authup/issues/3461)) ([bb1a33a](https://github.com/authup/authup/commit/bb1a33aa639016f2e0aee54121182cac88b471be))
* **deps:** bump the minorandpatch group across 1 directory with 9 updates ([#3470](https://github.com/authup/authup/issues/3470)) ([b1f9376](https://github.com/authup/authup/commit/b1f9376157ca2f0cb513f03f9c34b1bbe45ab2f2))
* **deps:** bump typeorm-extension from 4.0.0-beta.3 to 4.0.0 ([#3468](https://github.com/authup/authup/issues/3468)) ([f349f81](https://github.com/authup/authup/commit/f349f8148d918963d18e8f8a16fa8a26a64103bc))
* **server-core:** batch the event retention sweep ([#3466](https://github.com/authup/authup/issues/3466)) ([4a2b351](https://github.com/authup/authup/commit/4a2b3514378899177e0a9f3d65009ca0ae96c9f4))
* **server-core:** declare a sort allow-list for the client-scope schema ([#3447](https://github.com/authup/authup/issues/3447)) ([8cf2cfe](https://github.com/authup/authup/commit/8cf2cfe9de74861471f73f0d6fe39c3aed9708fe))
* **server-core:** harden the federated login callback ([#3464](https://github.com/authup/authup/issues/3464)) ([d70de50](https://github.com/authup/authup/commit/d70de50e3121970e7647392c82ab24d44d42a32d))
* **server-core:** make the external identity unique per identity provider ([#3463](https://github.com/authup/authup/issues/3463)) ([59eab0c](https://github.com/authup/authup/commit/59eab0c612b949694a2e4ae4cb24158172fd0c63)), closes [#3442](https://github.com/authup/authup/issues/3442)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/client-account-console bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/client-auth-console bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/core-http-kit bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/core-kit bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/errors bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/i18n bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/kit bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/server-kit bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/specs bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62

## [1.0.0-beta.61](https://github.com/authup/authup/compare/v1.0.0-beta.60...v1.0.0-beta.61) (2026-08-14)


### Features

* **server-core:** complete an identity-provider link on an authenticated request ([#3450](https://github.com/authup/authup/issues/3450)) ([78859b0](https://github.com/authup/authup/commit/78859b017d40ac167577973222fe5f9dc4ef98ee))


### Bug Fixes

* return the federated login code to the relying party ([#3453](https://github.com/authup/authup/issues/3453)) ([2b6d489](https://github.com/authup/authup/commit/2b6d4895661c98f50a5b7a731c0f620b82236f7f))
* **server-core:** derive the federated identity from id_token and userinfo claims ([#3448](https://github.com/authup/authup/issues/3448)) ([28a89be](https://github.com/authup/authup/commit/28a89beecc290979e5bbcc3164d919212f731cbb))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/client-account-console bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/client-auth-console bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/core-http-kit bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/core-kit bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/errors bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/i18n bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/kit bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/server-kit bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/specs bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61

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


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/client-account-console bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/client-auth-console bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/core-http-kit bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/core-kit bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/errors bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/i18n bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/kit bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/server-kit bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/specs bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60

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

* **deps:** bump @rapiq/* to 2.0.0-beta.15 ([66958e7](https://github.com/authup/authup/commit/66958e7f11a3462dce3cea6b74f0435c780524e7))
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


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/client-account-console bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/client-auth-console bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/core-http-kit bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/core-kit bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/errors bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/i18n bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/kit bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/server-kit bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/specs bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
  * devDependencies
    * @authup/server-test-kit bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59

## [1.0.0-beta.58](https://github.com/authup/authup/compare/v1.0.0-beta.57...v1.0.0-beta.58) (2026-07-31)


### Features

* hand server-rendered data to the client instead of fetching it twice ([#3358](https://github.com/authup/authup/issues/3358)) ([0748d85](https://github.com/authup/authup/commit/0748d85a0475b1dbddbad80c10b9ce5f4a099ab2))


### Bug Fixes

* a user (or client) never moves between realms ([#3362](https://github.com/authup/authup/issues/3362)) ([d45cc67](https://github.com/authup/authup/commit/d45cc677a79330b43bb6b319b70d438fbba24576))
* **deps:** bump ilingo, validup and trapi to their latest versions ([6d69f90](https://github.com/authup/authup/commit/6d69f90665f23022de5bf3ef8c6916a50c449494))
* **deps:** bump the minorandpatch group with 4 updates ([#3359](https://github.com/authup/authup/issues/3359)) ([e1dbd50](https://github.com/authup/authup/commit/e1dbd509e2c0dd4931b8f1bb73c0e69a296bdadf))
* name the file and issues when a provisioning file is invalid ([#3364](https://github.com/authup/authup/issues/3364)) ([6263c75](https://github.com/authup/authup/commit/6263c7579419963d42cc19c24779acb663fadc9f)), closes [#3357](https://github.com/authup/authup/issues/3357)


### Performance Improvements

* **ui:** bundle only the icons the apps render ([#3365](https://github.com/authup/authup/issues/3365)) ([7b1e041](https://github.com/authup/authup/commit/7b1e041ef006e3ac240fa8b5d49f0841f97e49f4)), closes [#3345](https://github.com/authup/authup/issues/3345)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58
    * @authup/core-http-kit bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58
    * @authup/core-kit bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58
    * @authup/errors bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58
    * @authup/i18n bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58
    * @authup/kit bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58
    * @authup/server-kit bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58
    * @authup/specs bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58
    * @authup/client-web-theme bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58
    * @authup/server-test-kit bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58

## [1.0.0-beta.57](https://github.com/authup/authup/compare/v1.0.0-beta.56...v1.0.0-beta.57) (2026-07-29)


### ⚠ BREAKING CHANGES

* API consumers reading bare record bodies must unwrap data; old clients against a new server break (lockstep beta release).

### Features

* add a post-logout redirect-uri list to the client form ([#3350](https://github.com/authup/authup/issues/3350)) ([bdf23d1](https://github.com/authup/authup/commit/bdf23d12322171322e554fdafd0bdb190ad72e4f))
* configurable trust-proxy contract for client-IP derivation ([#3339](https://github.com/authup/authup/issues/3339)) ([10f3a76](https://github.com/authup/authup/commit/10f3a7663fddc21245a062ab63878f6233e18e7c))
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
* **errors:** keep guard inheritance match for JSON-rehydrated errors ([#3331](https://github.com/authup/authup/issues/3331)) ([352fccc](https://github.com/authup/authup/commit/352fccc591be502f20b4928767f7457bea278e1c))
* gate client secret projection at the schema level ([#3327](https://github.com/authup/authup/issues/3327)) ([a9a9c8b](https://github.com/authup/authup/commit/a9a9c8b0e7500c69bf2710d41945288df1b46333))
* provision client scopes into the client_scope junction ([#3354](https://github.com/authup/authup/issues/3354)) ([7866d76](https://github.com/authup/authup/commit/7866d76072457468da8b3932d4866d9e51184b50))
* truncate the login-throttle key to the persisted actorName bound ([#3346](https://github.com/authup/authup/issues/3346)) ([6650d9b](https://github.com/authup/authup/commit/6650d9b154855a1b3c88a310c781c636322414fa))
* verify request credentials once across dispatch re-entries ([#3338](https://github.com/authup/authup/issues/3338)) ([773b9f4](https://github.com/authup/authup/commit/773b9f42233c2787b0b3a3a7a38a20346e336a89))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57
    * @authup/core-http-kit bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57
    * @authup/core-kit bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57
    * @authup/errors bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57
    * @authup/i18n bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57
    * @authup/kit bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57
    * @authup/server-kit bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57
    * @authup/specs bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57
    * @authup/client-web-theme bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57
    * @authup/server-test-kit bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57

## [1.0.0-beta.56](https://github.com/authup/authup/compare/v1.0.0-beta.55...v1.0.0-beta.56) (2026-07-24)


### Bug Fixes

* **deps:** bump @rapiq/* to 2.0.0-beta.9 ([6475f2b](https://github.com/authup/authup/commit/6475f2b0ec1ad69b4412540a3385d03eca5c3746))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56
    * @authup/core-http-kit bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56
    * @authup/core-kit bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56
    * @authup/errors bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56
    * @authup/i18n bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56
    * @authup/kit bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56
    * @authup/server-kit bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56
    * @authup/specs bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56
    * @authup/client-web-theme bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56
    * @authup/server-test-kit bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56

## [1.0.0-beta.55](https://github.com/authup/authup/compare/v1.0.0-beta.54...v1.0.0-beta.55) (2026-07-24)


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 24 updates ([#3317](https://github.com/authup/authup/issues/3317)) ([e7a2b6b](https://github.com/authup/authup/commit/e7a2b6be6d1be3043a8e5b8578e80b1cef08d52e))
* repair build pipeline and bump rapiq to 2.0.0-beta.8 ([7a8f8f7](https://github.com/authup/authup/commit/7a8f8f7d4a3e84a9782823622e010242c34c0982))
* **server-core:** add fields projection to permissionSchema so include=permission hydrates ([#3314](https://github.com/authup/authup/issues/3314)) ([df791b2](https://github.com/authup/authup/commit/df791b24dfc37a42e70621d5989a0557d08d34de)), closes [#3313](https://github.com/authup/authup/issues/3313)
* **server-core:** add fields projection to permissionSchema so include=permission hydrates ([#3316](https://github.com/authup/authup/issues/3316)) ([7b5309a](https://github.com/authup/authup/commit/7b5309a60ba95694f51b0ecef100d6c5f7db399c)), closes [#3313](https://github.com/authup/authup/issues/3313)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55
    * @authup/core-http-kit bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55
    * @authup/core-kit bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55
    * @authup/errors bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55
    * @authup/i18n bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55
    * @authup/kit bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55
    * @authup/server-kit bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55
    * @authup/specs bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55
    * @authup/client-web-theme bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55
    * @authup/server-test-kit bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55

## [1.0.0-beta.54](https://github.com/authup/authup/compare/v1.0.0-beta.53...v1.0.0-beta.54) (2026-07-22)


### ⚠ BREAKING CHANGES

* move the rapiq schema registry out of the database module ([#3283](https://github.com/authup/authup/issues/3283))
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

* **deps:** bump [@rapiq](https://github.com/rapiq) packages to v2.0.0-beta.2 ([#3281](https://github.com/authup/authup/issues/3281)) ([cc48cbb](https://github.com/authup/authup/commit/cc48cbb162b74fb36bb3265bea6b7a985f9d6918))
* **deps:** bump locter to v4, typeorm-extension, confinity and @trapi/cli ([a85926f](https://github.com/authup/authup/commit/a85926f3c1dbb5314361521d7a28241ad382ba49))
* **deps:** bump the majorprod group across 1 directory with 4 updates ([c694679](https://github.com/authup/authup/commit/c694679a0fe8901a5fc7c22595a780d57adc2f1d))
* reject childless composite policy instead of a silent un-satisfiable deny ([#3305](https://github.com/authup/authup/issues/3305)) ([be701f7](https://github.com/authup/authup/commit/be701f7a49480a1e3685b869df484a7b24478e95)), closes [#3304](https://github.com/authup/authup/issues/3304)
* **server-core:** allow realmId filter on the permission collection ([b62569e](https://github.com/authup/authup/commit/b62569ed38ac577a6199f70a51da4c63621b6999))
* **server-core:** authorize relation paths reached via filter/sort/field keys ([#3310](https://github.com/authup/authup/issues/3310)) ([b98e6c1](https://github.com/authup/authup/commit/b98e6c1ca8542b6961cb89e65873ccb9abd92e5f))
* **server-core:** deep-merge colliding provisioning entities across sources ([#3284](https://github.com/authup/authup/issues/3284)) ([52278a5](https://github.com/authup/authup/commit/52278a5f2a8b6e4f56b5cf034840f9e9032f14c3))
* **server-core:** fail loud when admin role is unresolved on permission create ([#3306](https://github.com/authup/authup/issues/3306)) ([46f1bc2](https://github.com/authup/authup/commit/46f1bc2b2d8acbd6827e66cdbe88baa86591d315)), closes [#3302](https://github.com/authup/authup/issues/3302)
* **server-core:** load reflect-metadata before @peculiar/x509 in bundle ([0f644b6](https://github.com/authup/authup/commit/0f644b6060d6dcd310031d9a0f34116afadf2a4f))
* **server-core:** roll back permission create when post-save wiring fails ([#3307](https://github.com/authup/authup/issues/3307)) ([561c17a](https://github.com/authup/authup/commit/561c17a48893c8b42708d96ab86abc726ac4cf70)), closes [#3303](https://github.com/authup/authup/issues/3303)


### Code Refactoring

* camelCase entity properties, domain types & management API ([#3273](https://github.com/authup/authup/issues/3273)) ([c31b20e](https://github.com/authup/authup/commit/c31b20ee9fd037e96bbcaee2eae1d6386174f52b))
* migrate to rapiq v2, typeorm 1.1.0 and typeorm-extension v4 ([#3276](https://github.com/authup/authup/issues/3276)) ([ee8c9f7](https://github.com/authup/authup/commit/ee8c9f708a195cc5dd385965d16189b6640e38dc))
* move the rapiq schema registry out of the database module ([#3283](https://github.com/authup/authup/issues/3283)) ([135d7e1](https://github.com/authup/authup/commit/135d7e14d477212d0d719bb12074c3653cd09ad4))
* remove robot entity in favor of clients ([#3275](https://github.com/authup/authup/issues/3275)) ([800684d](https://github.com/authup/authup/commit/800684dc9a620652b210baf16c50fb34e54bb224))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.53 to ^1.0.0-beta.54
    * @authup/core-http-kit bumped from ^1.0.0-beta.53 to ^1.0.0-beta.54
    * @authup/core-kit bumped from ^1.0.0-beta.53 to ^1.0.0-beta.54
    * @authup/errors bumped from ^1.0.0-beta.53 to ^1.0.0-beta.54
    * @authup/i18n bumped from ^1.0.0-beta.53 to ^1.0.0-beta.54
    * @authup/kit bumped from ^1.0.0-beta.53 to ^1.0.0-beta.54
    * @authup/server-kit bumped from ^1.0.0-beta.53 to ^1.0.0-beta.54
    * @authup/specs bumped from ^1.0.0-beta.53 to ^1.0.0-beta.54
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.53 to ^1.0.0-beta.54
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.53 to ^1.0.0-beta.54
    * @authup/client-web-theme bumped from ^1.0.0-beta.53 to ^1.0.0-beta.54
    * @authup/server-test-kit bumped from ^1.0.0-beta.53 to ^1.0.0-beta.54

## [1.0.0-beta.53](https://github.com/authup/authup/compare/v1.0.0-beta.52...v1.0.0-beta.53) (2026-07-17)


### ⚠ BREAKING CHANGES

* **server-core:** wrap authenticator enroll response in data/meta envelope ([#3272](https://github.com/authup/authup/issues/3272))
* **server-core:** newly written security events expire after 90 days instead of 365 unless EVENT_LOG_RETENTION_DAYS is set explicitly. Existing rows keep the expires_at stamped at write time.
* replace Client.is_confidential with auth_method and token_binding_method.

### Features

* add OAuth mutual TLS authentication ([#3261](https://github.com/authup/authup/issues/3261)) ([d3d88c6](https://github.com/authup/authup/commit/d3d88c6942059bf1a460d41f0a19c31932893b1c))
* add realm trust anchor management ([#3260](https://github.com/authup/authup/issues/3260)) ([3a822d8](https://github.com/authup/authup/commit/3a822d836a852dc8af3547ea288f10a45c2a583d))
* authorize access policy + persisted per-scope consent ([#3246](https://github.com/authup/authup/issues/3246)) ([b4b96c7](https://github.com/authup/authup/commit/b4b96c74e0bec4d332c39f5477744aa8cca1d44f))
* email otp as a second-factor kind ([#3235](https://github.com/authup/authup/issues/3235)) ([23fe82f](https://github.com/authup/authup/commit/23fe82f1b579d2722e092f94a309603f46a8bfda))
* key management api + lifecycle states ([#3256](https://github.com/authup/authup/issues/3256)) ([c69e9a2](https://github.com/authup/authup/commit/c69e9a2fc070a2c6bea71ec9e89bee2341e0cd88))
* mfa authenticator devices - totp + recovery codes ([#3232](https://github.com/authup/authup/issues/3232)) ([6d0422a](https://github.com/authup/authup/commit/6d0422a44a1205267dfb7fdb7e395147277c58dd))
* publish imported key certificates in JWKS ([#3257](https://github.com/authup/authup/issues/3257)) ([e59a075](https://github.com/authup/authup/commit/e59a0753bc2d7264ed4ad9dfa2a797d787d5a359))
* realm key store - zero-config mfa seed encryption + optional secrets kek ([#3255](https://github.com/authup/authup/issues/3255)) ([090998f](https://github.com/authup/authup/commit/090998fa08256a981a0dde50e5eb5eb85e75b6ce))
* security event log with entity tracking, login throttle, metrics & admin ui ([#3229](https://github.com/authup/authup/issues/3229)) ([5a30950](https://github.com/authup/authup/commit/5a30950a4c819206a1cbafd221a0c3be692f53e6))
* **server-core:** emit audit events for key & trust-anchor lifecycle operations ([#3271](https://github.com/authup/authup/issues/3271)) ([5676e1e](https://github.com/authup/authup/commit/5676e1e36ee8e8ee6d18d8954c58f39ee5f68e92))
* **server-core:** lower default security event retention to 90 days ([85bf630](https://github.com/authup/authup/commit/85bf63019640a27541624def6986caba49e40ca6))
* session auth-method recording with amr/acr claims + step-up ([#3233](https://github.com/authup/authup/issues/3233)) ([fc561a9](https://github.com/authup/authup/commit/fc561a92d7516d571d44198eb2a989a945abed57))
* webauthn / passkeys as a second factor ([#3236](https://github.com/authup/authup/issues/3236)) ([0e30e59](https://github.com/authup/authup/commit/0e30e59739fdad2b2f70c4d302c50e841741dabb))


### Bug Fixes

* complete fresh email/webauthn-only mfa logins via a pending ticket ([#3244](https://github.com/authup/authup/issues/3244)) ([fe28588](https://github.com/authup/authup/commit/fe2858810e47af248b677db47816daa7a50294ff))
* dedupe realm-scope gate selects - postgres list queries with include failed ([#3243](https://github.com/authup/authup/issues/3243)) ([0f9fd5d](https://github.com/authup/authup/commit/0f9fd5d982d4ef333bb104e61de99f44f31a649b))
* **deps:** bump @vuecs/forms to v5.3.3 and @vuecs/theme-tailwind to v6.3.1 ([d3bb7fd](https://github.com/authup/authup/commit/d3bb7fdf565c16999c017c6fda75a58ef0d74538))
* harden mfa verify path - atomic attempt counter + stamp-first unit of work ([#3239](https://github.com/authup/authup/issues/3239)) ([358a121](https://github.com/authup/authup/commit/358a121f05b9d28af2a27f0acff1149e4f1b241a)), closes [#3237](https://github.com/authup/authup/issues/3237)
* make MFA login work + stop admins planting a user's second factor ([#3241](https://github.com/authup/authup/issues/3241)) ([3756869](https://github.com/authup/authup/commit/3756869289f2bb2e32bfd5d28a1abb00e83c8a0b))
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


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53
    * @authup/core-http-kit bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53
    * @authup/core-kit bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53
    * @authup/errors bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53
    * @authup/i18n bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53
    * @authup/kit bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53
    * @authup/server-kit bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53
    * @authup/specs bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53
    * @authup/client-web-theme bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53
    * @authup/server-test-kit bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53

## [1.0.0-beta.52](https://github.com/authup/authup/compare/v1.0.0-beta.51...v1.0.0-beta.52) (2026-07-11)


### ⚠ BREAKING CHANGES

* master-realm admins can no longer authorize into another realm's app via the built-in web client (login_required at /authorize, invalid_grant at /token). Previously-issued cross-realm artifacts were malformed, so intentional reliance is implausible; use realm-local accounts.
* all in-flight refresh tokens are invalidated on upgrade (the new table is empty), so active users sign in again once. The default access-token lifetime drops from 3600s to 900s.
* all in-flight refresh tokens are invalidated on upgrade (the new table is empty), so active users sign in again once. The default access-token lifetime drops from 3600s to 900s.
* a name-identified client on the authorization_code or refresh_token grant without a realm hint now always resolves in the master realm; pass realm_id/realm_name or the client UUID for clients in other realms.

### Features

* accept oidc prompt params and add auth_time/sid id_token claims ([#3195](https://github.com/authup/authup/issues/3195)) ([10da494](https://github.com/authup/authup/commit/10da494077471ee5b0e54aab24f3ab03610159ae))
* add rp-initiated logout (end_session_endpoint) ([#3196](https://github.com/authup/authup/issues/3196)) ([865520c](https://github.com/authup/authup/commit/865520c245504d731b4f65e5d5688d6a447c72ad))
* admin bulk session revocation and current-session marking ([#3193](https://github.com/authup/authup/issues/3193)) ([2fb862b](https://github.com/authup/authup/commit/2fb862bd00b63ce4f6785100900c3f7d0729f7f4))
* configurable scope for oauth2/oidc identity providers ([#3226](https://github.com/authup/authup/issues/3226)) ([9449339](https://github.com/authup/authup/commit/94493396bc95070c300fe5da4e09bdd27073c31f))
* dedicated post_logout_redirect_uri client column ([#3202](https://github.com/authup/authup/issues/3202)) ([70875f3](https://github.com/authup/authup/commit/70875f3d98cc5311f1238a381e541446df77d20c))
* drop implicit & hybrid oauth2 response types ([#3199](https://github.com/authup/authup/issues/3199)) ([0c3108a](https://github.com/authup/authup/commit/0c3108a638f1e3ae86b9f00f21a346a6b063fb04))
* mint the id_token at the token exchange for an authoritative sid ([#3200](https://github.com/authup/authup/issues/3200)) ([cea6c40](https://github.com/authup/authup/commit/cea6c4054a0aaca1fb5bc053fa9eeb4210b261a5))
* realm-bind the authorize and token flow ([#3194](https://github.com/authup/authup/issues/3194)) ([b7fc25c](https://github.com/authup/authup/commit/b7fc25c162f20db2b7d28448719c08b5a5e27211))
* rotate refresh tokens with replay detection and family revocation ([#3186](https://github.com/authup/authup/issues/3186)) ([8595c35](https://github.com/authup/authup/commit/8595c355a48da1ab9d80fdc94be7f4ecf48c307c))
* security hardening quick wins ([#3227](https://github.com/authup/authup/issues/3227)) ([fce2e60](https://github.com/authup/authup/commit/fce2e600fc0bc0cafe4a5f1602dc887167bca630))
* session-management API (list + revoke sessions) ([#3187](https://github.com/authup/authup/issues/3187)) ([58fcf93](https://github.com/authup/authup/commit/58fcf93e0edbfc4e578a82fefb4e2a1eb7489f45))
* silent prompt=none and prompt=login re-auth in the hosted authorize UI ([#3203](https://github.com/authup/authup/issues/3203)) ([e757c7c](https://github.com/authup/authup/commit/e757c7cbd078500f2bbe104ce7085db759f8669b))
* validate & harden the rp-initiated logout endpoint (plan 042) ([#3198](https://github.com/authup/authup/issues/3198)) ([54bdaf8](https://github.com/authup/authup/commit/54bdaf8cea57ee110f034d8a5b102a364f793a85))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 7 updates ([#3190](https://github.com/authup/authup/issues/3190)) ([03ceff0](https://github.com/authup/authup/commit/03ceff02b1526268a0fc0b36f64a932da03f06eb))
* dispatch SSR self-calls against the listen address ([#3188](https://github.com/authup/authup/issues/3188)) ([e57ebc5](https://github.com/authup/authup/commit/e57ebc5e42896dc590e30b9d6ca1d6a49a3379cc))
* do not attach undefined identity policy data for global-scoped requests ([#3185](https://github.com/authup/authup/issues/3185)) ([b26a429](https://github.com/authup/authup/commit/b26a429be06ef09fb8f899cc20ab57535cde5290)), closes [#3184](https://github.com/authup/authup/issues/3184)
* gracefully reject invalid identity-provider authorize url ([1ab54ca](https://github.com/authup/authup/commit/1ab54ca23e15dc915febaf2202b005084894c5f3))
* harden DataSource cleanup on setup and migration error paths ([#3181](https://github.com/authup/authup/issues/3181)) ([7e43cab](https://github.com/authup/authup/commit/7e43cabf3a3455f105073389749429f3919e4579))
* post-review hardening for OAuth2 authorize + RP-initiated logout ([#3216](https://github.com/authup/authup/issues/3216)) ([423849d](https://github.com/authup/authup/commit/423849d186bb5577b129c3138fb3ef72365a3578))
* post-review hardening for the store stack ([#3225](https://github.com/authup/authup/issues/3225)) ([6a0c5d1](https://github.com/authup/authup/commit/6a0c5d1135b2b30d061b5a006bfd2847d354fc1b))
* realm_id property comparision in authorization module ([f34c4f7](https://github.com/authup/authup/commit/f34c4f73956e83cd7bfd1616c62a78cc2753d706))
* realm-scoping and provisioning-validation follow-ups ([#3177](https://github.com/authup/authup/issues/3177)) ([643f847](https://github.com/authup/authup/commit/643f8472c830d5597e2a24e673937d7cd6a15ced))
* refresh public-client-bound tokens without client auth ([#3212](https://github.com/authup/authup/issues/3212)) ([1d821fa](https://github.com/authup/authup/commit/1d821fab624ad00381c8602fdd3e0bcee255b82d))
* reuse bearer session on interactive authorization_code login ([#3191](https://github.com/authup/authup/issues/3191)) ([b14caf1](https://github.com/authup/authup/commit/b14caf1a3ebbc8d12894474bed922ca169f1c60c))
* rp-initiated logout & authorize hardening (plan 041 audit follow-ups) ([#3197](https://github.com/authup/authup/issues/3197)) ([781c097](https://github.com/authup/authup/commit/781c097ef3a6fb911bc666eb76b580552afafa5e))
* scope the id_token_hint exp-bypass so an expired token cannot poison the claims cache ([#3210](https://github.com/authup/authup/issues/3210)) ([a5b9bc9](https://github.com/authup/authup/commit/a5b9bc922d7a260e55151e5ff873f9058a029dab))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52
    * @authup/core-http-kit bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52
    * @authup/core-kit bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52
    * @authup/errors bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52
    * @authup/i18n bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52
    * @authup/kit bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52
    * @authup/server-kit bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52
    * @authup/specs bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52
    * @authup/client-web-theme bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52
    * @authup/server-test-kit bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52

## [1.0.0-beta.51](https://github.com/authup/authup/compare/v1.0.0-beta.50...v1.0.0-beta.51) (2026-07-02)


### ⚠ BREAKING CHANGES

* **server-core:** select junction grant relative to requested reach ([#3160](https://github.com/authup/authup/issues/3160)) (#3164)
* **access,server-core:** compare policy content in isSuperset/grantDominates ([#3159](https://github.com/authup/authup/issues/3159)) (#3162)
* **access,server-core:** per-grant realm-reach disjunction via aggregatePermissionPolicyBindings ([#3158](https://github.com/authup/authup/issues/3158))
* **access,server-core:** PermissionEvaluationContext.input is renamed to data. Callers of permissionEvaluator.evaluate/preEvaluate/*OneOf must pass { data } instead of { input }.
* **access,server-core:** actor-relative realm_scope with uniform entity + junction gating ([#3151](https://github.com/authup/authup/issues/3151))

### Features

* **client-web-kit:** confirm entity deletion via AlertDialog + upgrade @vuecs/* to latest ([#3173](https://github.com/authup/authup/issues/3173)) ([f48cdbf](https://github.com/authup/authup/commit/f48cdbf26ba34c4615d973c059a8a739f81cc069))


### Bug Fixes

* **access,server-core:** actor-relative realm_scope with uniform entity + junction gating ([#3151](https://github.com/authup/authup/issues/3151)) ([0617e44](https://github.com/authup/authup/commit/0617e4430585bb33ab1937b917d7b630f43c8b70))
* **access,server-core:** compare policy content in isSuperset/grantDominates ([#3159](https://github.com/authup/authup/issues/3159)) ([#3162](https://github.com/authup/authup/issues/3162)) ([f3d11f2](https://github.com/authup/authup/commit/f3d11f28931a0d862c79e0a70ffb87549aae525f))
* **access,server-core:** per-grant realm-reach disjunction via aggregatePermissionPolicyBindings ([#3158](https://github.com/authup/authup/issues/3158)) ([1a1b1ce](https://github.com/authup/authup/commit/1a1b1ceef91042af3d8301f8cf445842788eccfa))
* **deps:** normalize peer/dependency/dev classification across packages ([#3172](https://github.com/authup/authup/issues/3172)) ([c09f383](https://github.com/authup/authup/commit/c09f38315e5c569990b6540baf87cef0f3d8b663))
* scope OAuth2 password grant user resolution to a realm (default master) ([#3175](https://github.com/authup/authup/issues/3175)) ([23d1362](https://github.com/authup/authup/commit/23d136221d18d1b8b2605092bb57bc0078c5f271))
* **server-core:** re-check role ownership on identity-provider-role-mapping update ([#3166](https://github.com/authup/authup/issues/3166)) ([#3167](https://github.com/authup/authup/issues/3167)) ([66b56e9](https://github.com/authup/authup/commit/66b56e9467502100cde132091b1902ff1750c6d0))
* **server-core:** select junction grant relative to requested reach ([#3160](https://github.com/authup/authup/issues/3160)) ([#3164](https://github.com/authup/authup/issues/3164)) ([548ee85](https://github.com/authup/authup/commit/548ee856b90f516fbe4e3c468b780ea64bedabf9))


### Code Refactoring

* **access,server-core:** resource realm via the realmMatch policy key + typed PolicyData construction ([#3157](https://github.com/authup/authup/issues/3157)) ([07a0c92](https://github.com/authup/authup/commit/07a0c923cd8c9c07a6342b311bbd995d5fc6bbeb))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51
    * @authup/core-http-kit bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51
    * @authup/core-kit bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51
    * @authup/errors bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51
    * @authup/i18n bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51
    * @authup/kit bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51
    * @authup/server-kit bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51
    * @authup/specs bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51
    * @authup/client-web-theme bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51
    * @authup/server-test-kit bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51

## [1.0.0-beta.50](https://github.com/authup/authup/compare/v1.0.0-beta.49...v1.0.0-beta.50) (2026-06-24)


### ⚠ BREAKING CHANGES

* **deps:** node >= 22.13 is now required; node 20 is no longer supported.

### Features

* localized error toasts, conformant OpenID discovery, UI cleanups ([#3137](https://github.com/authup/authup/issues/3137)) ([77bc9e5](https://github.com/authup/authup/commit/77bc9e580d961e6af63f79f8bcbad5b09155d23a))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 22 updates ([#3136](https://github.com/authup/authup/issues/3136)) ([491ee21](https://github.com/authup/authup/commit/491ee210aa793d6c6b143d6b8376e41c9e9785ea))
* **deps:** bump the minorandpatch group across 1 directory with 4 updates ([#3146](https://github.com/authup/authup/issues/3146)) ([f344b3e](https://github.com/authup/authup/commit/f344b3e2f69b5eb2056cfe32c188b43e16c1a855))


### Miscellaneous Chores

* **deps:** upgrade hapic to v3, @hapic/oauth2 to v4, require node &gt;= 22 ([#3134](https://github.com/authup/authup/issues/3134)) ([07503bc](https://github.com/authup/authup/commit/07503bc87b43227cf1b5e03573242d22722a0b08))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50
    * @authup/core-http-kit bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50
    * @authup/core-kit bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50
    * @authup/errors bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50
    * @authup/i18n bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50
    * @authup/kit bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50
    * @authup/server-kit bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50
    * @authup/specs bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50
    * @authup/client-web-theme bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50
    * @authup/server-test-kit bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50

## [1.0.0-beta.49](https://github.com/authup/authup/compare/v1.0.0-beta.48...v1.0.0-beta.49) (2026-06-13)


### ⚠ BREAKING CHANGES

* **server-core:** the config key additionalDomains and the environment variable ADDITIONAL_DOMAINS were renamed to additionalOrigins / ADDITIONAL_ORIGINS.

### Features

* **server-core:** rename additionalDomains to trustedOrigins & accept scheme-less hosts ([#3120](https://github.com/authup/authup/issues/3120)) ([3123430](https://github.com/authup/authup/commit/31234305d28fcd767abe69829d2dc8819f62c06d))


### Bug Fixes

* show toast on authorize login failure ([754811e](https://github.com/authup/authup/commit/754811efa3afc300cb4a2a804d68e2b145e1b156))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49
    * @authup/core-http-kit bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49
    * @authup/core-kit bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49
    * @authup/errors bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49
    * @authup/i18n bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49
    * @authup/kit bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49
    * @authup/server-kit bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49
    * @authup/specs bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49
    * @authup/client-web-theme bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49
    * @authup/server-test-kit bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49

## [1.0.0-beta.48](https://github.com/authup/authup/compare/v1.0.0-beta.47...v1.0.0-beta.48) (2026-06-12)


### Bug Fixes

* **server-core:** decouple CORS from app-origin allowlist ([#3117](https://github.com/authup/authup/issues/3117)) ([66ba0e4](https://github.com/authup/authup/commit/66ba0e43e153c7528a0ee3108be6cc590cf8b6e2))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48
    * @authup/core-http-kit bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48
    * @authup/core-kit bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48
    * @authup/errors bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48
    * @authup/i18n bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48
    * @authup/kit bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48
    * @authup/server-kit bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48
    * @authup/specs bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48
    * @authup/client-web-theme bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48
    * @authup/server-test-kit bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48

## [1.0.0-beta.47](https://github.com/authup/authup/compare/v1.0.0-beta.46...v1.0.0-beta.47) (2026-06-12)


### ⚠ BREAKING CHANGES

* apps/server-core, apps/client-web and apps/authup are now licensed under AGPL-3.0-only (previously Apache-2.0). Releases up to and including v1.0.0-beta.46 remain Apache-2.0.
* @authup/core-http-kit no longer re-exports @hapic/oauth2 types; EntityAPI/EntityAPISlim are renamed to IEntityAPI/IEntityAPISlim; BaseAPI.setClient removed; OAuth2 parameter types are now authup-owned (OAuth2Token*GrantParameters, OAuth2TokenRequestOptions, OAuth2AuthorizeParameters).
* **server-kit:** @authup/server-kit no longer exports VaultClient / createVaultClient.
* @authup/server-kit no longer exports useLogger / setLogger / setLoggerFactory / isLoggerUsable / vault singleton accessors; DomainEventRedisPublisher/DomainEventSocketPublisher are renamed to DomainEventRedisHandler/DomainEventSocketHandler (mount -> register); Logger is a structural type instead of winston's Logger.
* @authup/client-web-kit no longer exports ./dist/style.css. Its component styles are now delivered through @authup/client-web-kit-theme (via the @authup/client-web-theme @import chain). Consumers importing '@authup/client-web-kit/dist/style.css' must remove that import.

### Features

* injectable HTTP client, contract-first IClient & authup-owned oauth2 layer ([#3114](https://github.com/authup/authup/issues/3114)) ([ab06f38](https://github.com/authup/authup/commit/ab06f389e69c2d2938cfc12ae961136e731d046d))
* localized block-based mail templating via ilingo & @authup/i18n ([#3109](https://github.com/authup/authup/issues/3109)) ([69c776e](https://github.com/authup/authup/commit/69c776ef12b6a9746af1492f031392a4ba4644ed))
* per-realm web client login, realm chooser & backend-served auth workflow UI ([#3104](https://github.com/authup/authup/issues/3104)) ([80a1cce](https://github.com/authup/authup/commit/80a1cce4f137c4e94e70fd0c27404e6b5637a200))
* sub-path deployment support for backend-served auth workflow UI ([#3111](https://github.com/authup/authup/issues/3111)) ([7fa7a68](https://github.com/authup/authup/commit/7fa7a6846600fe9cddae2c404b0dde11245c7aa3))


### Miscellaneous Chores

* dual-license server, web client & CLI under AGPL-3.0 ([885742f](https://github.com/authup/authup/commit/885742f3a181b1aef6d985a7128aadf1e2b36da5))


### Code Refactoring

* move client-web-kit component styles into client-web-kit-theme ([#3103](https://github.com/authup/authup/issues/3103)) ([f186a59](https://github.com/authup/authup/commit/f186a592a88d6a9dd460109be62818095593d8eb))
* restructure server-kit hub-style & replace singletons with DI ([#3112](https://github.com/authup/authup/issues/3112)) ([2654d03](https://github.com/authup/authup/commit/2654d035ec797ecccbe571a0563e98a8c9802cc1))
* **server-kit:** drop vault re-export, add domain-event handler dispose contract ([#3113](https://github.com/authup/authup/issues/3113)) ([1773875](https://github.com/authup/authup/commit/17738754c45f63aeee4742256e454916b30baee0))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47
    * @authup/core-http-kit bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47
    * @authup/core-kit bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47
    * @authup/errors bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47
    * @authup/i18n bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47
    * @authup/kit bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47
    * @authup/server-kit bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47
    * @authup/specs bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47
    * @authup/client-web-theme bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47
    * @authup/server-test-kit bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47

## [1.0.0-beta.46](https://github.com/authup/authup/compare/v1.0.0-beta.45...v1.0.0-beta.46) (2026-06-09)


### ⚠ BREAKING CHANGES

* `@authup/client-web-kit` no longer re-exports `@authup/i18n`, `@authup/access` no longer re-exports `DecisionStrategy`, and `@authup/client-web-theme` no longer re-exports `clientWebKitTheme` / `merge`. Import these from their source packages directly.

### Bug Fixes

* stop re-exporting external packages through internal barrels (fixes @authup/i18n runtime crash) ([#3101](https://github.com/authup/authup/issues/3101)) ([5dd751a](https://github.com/authup/authup/commit/5dd751ad980ac730d0805f7fd7057450ea079418))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46
    * @authup/core-http-kit bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46
    * @authup/core-kit bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46
    * @authup/errors bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46
    * @authup/kit bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46
    * @authup/server-kit bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46
    * @authup/specs bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46
    * @authup/client-web-theme bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46
    * @authup/server-test-kit bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46

## [1.0.0-beta.45](https://github.com/authup/authup/compare/v1.0.0-beta.44...v1.0.0-beta.45) (2026-06-09)


### Features

* **client-web:** brand theme overhaul — logo, surface tokens, dark-mode fixes ([#3096](https://github.com/authup/authup/issues/3096)) ([fed755b](https://github.com/authup/authup/commit/fed755b46bc3c0dc8b6cc0e73e4ccc798b2f8ca3))
* **kit:** add generateName helper and regenerate buttons for entity name forms ([#3092](https://github.com/authup/authup/issues/3092)) ([833a4a1](https://github.com/authup/authup/commit/833a4a12f0859da9e4be51d63433d8161f65935e))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45
    * @authup/core-http-kit bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45
    * @authup/core-kit bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45
    * @authup/errors bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45
    * @authup/kit bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45
    * @authup/server-kit bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45
    * @authup/specs bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45
    * @authup/client-web-theme bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45
    * @authup/server-test-kit bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45

## [1.0.0-beta.44](https://github.com/authup/authup/compare/v1.0.0-beta.42...v1.0.0-beta.44) (2026-06-07)


### ⚠ BREAKING CHANGES

* migrate forms to validup-vue and nav to @vuecs/navigation ([#3086](https://github.com/authup/authup/issues/3086))
* **icons:** drop @fortawesome/fontawesome-free, route all icons thr… ([#3082](https://github.com/authup/authup/issues/3082))
* migrate from Bootstrap to Tailwind v4 (+ vuecs theme-tailwind) ([#3075](https://github.com/authup/authup/issues/3075))
* consumers of `@authup/client-web-kit` must install `@vuecs/{core,button,elements,forms,icon,list,overlays,pagination, table}` 1.x as peer deps and pre-install `@vuecs/core` *before* any per-package vuecs plugin (the kit no longer installs `@vuecs/forms` / `@vuecs/pagination` to avoid freezing the theme manager).
* `User.client_id` and `User.client` are removed from `@authup/core-kit`.

### Features

* **icons:** drop @fortawesome/fontawesome-free, route all icons thr… ([#3082](https://github.com/authup/authup/issues/3082)) ([b50c117](https://github.com/authup/authup/commit/b50c11701f6310cec310f25d14778a15a14b2e50))
* migrate forms to validup-vue and nav to @vuecs/navigation ([#3086](https://github.com/authup/authup/issues/3086)) ([ce88592](https://github.com/authup/authup/commit/ce885927b01fa0550a059b3c99f1809318671fa6))
* migrate from Bootstrap to Tailwind v4 (+ vuecs theme-tailwind) ([#3075](https://github.com/authup/authup/issues/3075)) ([a49d1da](https://github.com/authup/authup/commit/a49d1da9ed4509f9bb4d24e6578286367a635cc4))
* migrate to vuecs 1.x packages, drop bootstrap-vue-next ([#3069](https://github.com/authup/authup/issues/3069)) ([61e828c](https://github.com/authup/authup/commit/61e828cc595a316429013c3a9ecd708e2f265e22))
* **theme,app:** light/dark color-mode toggle + chrome refactor + post-Tailwind-v4 polish ([#3077](https://github.com/authup/authup/issues/3077)) ([fd4002d](https://github.com/authup/authup/commit/fd4002d6607d01064782864d99d1991c89f0d2fb))


### Bug Fixes

* **server-core:** provide ilingo before vuecs defaults in consent UI SSR ([c8f556d](https://github.com/authup/authup/commit/c8f556de8170c67638961cc38f0053e71b7f906c))


### Code Refactoring

* drop user.client_id, backfill canonical identifier columns ([#3066](https://github.com/authup/authup/issues/3066)) ([ba68a60](https://github.com/authup/authup/commit/ba68a60622067c9a4f3c09b1d76afa05e5219679))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.42 to ^1.0.0-beta.44
    * @authup/core-http-kit bumped from ^1.0.0-beta.42 to ^1.0.0-beta.44
    * @authup/core-kit bumped from ^1.0.0-beta.42 to ^1.0.0-beta.44
    * @authup/errors bumped from ^1.0.0-beta.42 to ^1.0.0-beta.44
    * @authup/kit bumped from ^1.0.0-beta.42 to ^1.0.0-beta.44
    * @authup/server-kit bumped from ^1.0.0-beta.42 to ^1.0.0-beta.44
    * @authup/specs bumped from ^1.0.0-beta.42 to ^1.0.0-beta.44
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.42 to ^1.0.0-beta.44
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.42 to ^1.0.0-beta.44
    * @authup/client-web-theme bumped from ^1.0.0-beta.42 to ^1.0.0-beta.44
    * @authup/server-test-kit bumped from ^1.0.0-beta.42 to ^1.0.0-beta.44

## [1.0.0-beta.42](https://github.com/authup/authup/compare/v1.0.0-beta.41...v1.0.0-beta.42) (2026-05-15)


### ⚠ BREAKING CHANGES

* **oauth2:** split OAuth2Error into spec-aligned subclasses ([#3054](https://github.com/authup/authup/issues/3054))
* **server-core:** The /permissions/:id/check and /policies/:id/check endpoints no longer return 404 for unknown ids/names. They now return 202 with { status: 'error', data: { name, message, ... } } in the body. The endpoints are predicates that always answer; the unknown-entity case is just one possible reason for status: 'error'.
* **errors:** decouple AuthupError from @ebec/http, add inheritance-aware duck guards ([#3041](https://github.com/authup/authup/issues/3041))

### Features

* **server-core:** mount entity controllers under /realms/:realmId ([#3049](https://github.com/authup/authup/issues/3049)) ([8d2acaa](https://github.com/authup/authup/commit/8d2acaa85341654dbfcabd7373053060f22767a0))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 21 updates ([#3053](https://github.com/authup/authup/issues/3053)) ([d0723c6](https://github.com/authup/authup/commit/d0723c6ddcff1bf8a6c197bcd2e66a00f1232cfd))
* **deps:** pin typeorm to 0.3.28 to avoid select:false strip regression ([2524876](https://github.com/authup/authup/commit/25248767d16ce32c7fdea9a1ee6c07c98c40cc18))


### Code Refactoring

* **errors:** decouple AuthupError from @ebec/http, add inheritance-aware duck guards ([#3041](https://github.com/authup/authup/issues/3041)) ([058c503](https://github.com/authup/authup/commit/058c503b615dc1eeb9728908ab4817b53fd24f23))
* **oauth2:** split OAuth2Error into spec-aligned subclasses ([#3054](https://github.com/authup/authup/issues/3054)) ([c40a37b](https://github.com/authup/authup/commit/c40a37bf5bbc065dfab95cba40bbff94f2b720f4))
* **server-core:** extract permission/policy checker services ([#3048](https://github.com/authup/authup/issues/3048)) ([c639a05](https://github.com/authup/authup/commit/c639a0505cbf022d813a6808ccf826e3be6f631e))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.41 to ^1.0.0-beta.42
    * @authup/core-http-kit bumped from ^1.0.0-beta.41 to ^1.0.0-beta.42
    * @authup/core-kit bumped from ^1.0.0-beta.41 to ^1.0.0-beta.42
    * @authup/errors bumped from ^1.0.0-beta.41 to ^1.0.0-beta.42
    * @authup/kit bumped from ^1.0.0-beta.41 to ^1.0.0-beta.42
    * @authup/server-kit bumped from ^1.0.0-beta.41 to ^1.0.0-beta.42
    * @authup/specs bumped from ^1.0.0-beta.41 to ^1.0.0-beta.42
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.41 to ^1.0.0-beta.42
    * @authup/server-test-kit bumped from ^1.0.0-beta.41 to ^1.0.0-beta.42

## [1.0.0-beta.41](https://github.com/authup/authup/compare/v1.0.0-beta.40...v1.0.0-beta.41) (2026-05-08)


### Features

* **core-http-kit, server-core:** typed request/response signatures f… ([#3036](https://github.com/authup/authup/issues/3036)) ([b111d66](https://github.com/authup/authup/commit/b111d66212be41f97116b2eb83f9cbf1e3808dd3))
* **server-core:** migrate to routup v5 + swagger split ([#3030](https://github.com/authup/authup/issues/3030)) ([d14ae3a](https://github.com/authup/authup/commit/d14ae3a1b333ece7093a4275d6028a024d98307b))
* **server-core:** restore swagger security schemes via trapi config file ([5486cc5](https://github.com/authup/authup/commit/5486cc57edddb3a133094fd71dcf263152874ea1))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 15 updates ([#3028](https://github.com/authup/authup/issues/3028)) ([45a5732](https://github.com/authup/authup/commit/45a57324183ef849ab5fddea60dc11d3723b926c))
* **server-core:** expose content-disposition via cors ([44a4b2c](https://github.com/authup/authup/commit/44a4b2ca465276b9f5a9cd202546802144d081c4))
* **server-core:** expose location / content-range / accept-ranges / www-authenticate via cors ([7576120](https://github.com/authup/authup/commit/757612041a8f27fd79198d2f8df5884adfb580c4))
* **server-core:** graceful shutdown via app.teardown on SIGINT/SIGTERM ([8b629b4](https://github.com/authup/authup/commit/8b629b44600475550bea00968d7a324a69770b26))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.40 to ^1.0.0-beta.41
    * @authup/core-http-kit bumped from ^1.0.0-beta.40 to ^1.0.0-beta.41
    * @authup/core-kit bumped from ^1.0.0-beta.40 to ^1.0.0-beta.41
    * @authup/errors bumped from ^1.0.0-beta.40 to ^1.0.0-beta.41
    * @authup/kit bumped from ^1.0.0-beta.40 to ^1.0.0-beta.41
    * @authup/server-kit bumped from ^1.0.0-beta.40 to ^1.0.0-beta.41
    * @authup/specs bumped from ^1.0.0-beta.40 to ^1.0.0-beta.41
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.40 to ^1.0.0-beta.41

## [1.0.0-beta.40](https://github.com/authup/authup/compare/v1.0.0-beta.39...v1.0.0-beta.40) (2026-04-30)


### Bug Fixes

* align openid issuer with jwt iss claim across realms ([#3025](https://github.com/authup/authup/issues/3025)) ([5acfba3](https://github.com/authup/authup/commit/5acfba338fdf7e8a74164b510109fd0075545f08))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.39 to ^1.0.0-beta.40
    * @authup/core-http-kit bumped from ^1.0.0-beta.39 to ^1.0.0-beta.40
    * @authup/core-kit bumped from ^1.0.0-beta.39 to ^1.0.0-beta.40
    * @authup/errors bumped from ^1.0.0-beta.39 to ^1.0.0-beta.40
    * @authup/kit bumped from ^1.0.0-beta.39 to ^1.0.0-beta.40
    * @authup/server-kit bumped from ^1.0.0-beta.39 to ^1.0.0-beta.40
    * @authup/specs bumped from ^1.0.0-beta.39 to ^1.0.0-beta.40
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.39 to ^1.0.0-beta.40

## [1.0.0-beta.39](https://github.com/authup/authup/compare/v1.0.0-beta.38...v1.0.0-beta.39) (2026-04-29)


### Features

* restrict entity names to lowercase characters ([#3024](https://github.com/authup/authup/issues/3024)) ([6b6be70](https://github.com/authup/authup/commit/6b6be70e8a499c5b6ed958d0fa432648c6afd652))


### Bug Fixes

* enforce OAuth2 client authentication and PKCE per RFC 6749/7636 ([#3020](https://github.com/authup/authup/issues/3020)) ([bac38b1](https://github.com/authup/authup/commit/bac38b1f0c9368b6190fc872f146c4c4dae1b3fe))
* enforce state for public clients in code flow at /authorize ([#3022](https://github.com/authup/authup/issues/3022)) ([5d8c0bf](https://github.com/authup/authup/commit/5d8c0bf91398d2982481a5b0063d0707c0eb2aea))
* restore +secret field selection on GET /clients/:id ([#3023](https://github.com/authup/authup/issues/3023)) ([cc789a9](https://github.com/authup/authup/commit/cc789a94029e37dc91ef11b80c488b43de2bac27))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.38 to ^1.0.0-beta.39
    * @authup/core-http-kit bumped from ^1.0.0-beta.38 to ^1.0.0-beta.39
    * @authup/core-kit bumped from ^1.0.0-beta.38 to ^1.0.0-beta.39
    * @authup/errors bumped from ^1.0.0-beta.38 to ^1.0.0-beta.39
    * @authup/kit bumped from ^1.0.0-beta.38 to ^1.0.0-beta.39
    * @authup/server-kit bumped from ^1.0.0-beta.38 to ^1.0.0-beta.39
    * @authup/specs bumped from ^1.0.0-beta.38 to ^1.0.0-beta.39
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.38 to ^1.0.0-beta.39

## [1.0.0-beta.38](https://github.com/authup/authup/compare/v1.0.0-beta.37...v1.0.0-beta.38) (2026-04-28)


### Features

* declarative self-manage permissions via ATTRIBUTE_NAMES policies ([#3019](https://github.com/authup/authup/issues/3019)) ([240eb45](https://github.com/authup/authup/commit/240eb45c0be5eb02adefbfe8306e3a134e91b0d4))
* include realm_access and global_access role claims in access to… ([#3013](https://github.com/authup/authup/issues/3013)) ([5a1d322](https://github.com/authup/authup/commit/5a1d322092a6d2cbffc9091b1a06295cee0ec772))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.37 to ^1.0.0-beta.38
    * @authup/core-http-kit bumped from ^1.0.0-beta.37 to ^1.0.0-beta.38
    * @authup/core-kit bumped from ^1.0.0-beta.37 to ^1.0.0-beta.38
    * @authup/errors bumped from ^1.0.0-beta.37 to ^1.0.0-beta.38
    * @authup/kit bumped from ^1.0.0-beta.37 to ^1.0.0-beta.38
    * @authup/server-kit bumped from ^1.0.0-beta.37 to ^1.0.0-beta.38
    * @authup/specs bumped from ^1.0.0-beta.37 to ^1.0.0-beta.38
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.37 to ^1.0.0-beta.38

## [1.0.0-beta.37](https://github.com/authup/authup/compare/v1.0.0-beta.36...v1.0.0-beta.37) (2026-04-23)


### Bug Fixes

* **server-core:** emit database migrations in build output ([f4273e0](https://github.com/authup/authup/commit/f4273e03c227243a997372f1aca1cc5469565530))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.36 to ^1.0.0-beta.37
    * @authup/core-http-kit bumped from ^1.0.0-beta.36 to ^1.0.0-beta.37
    * @authup/core-kit bumped from ^1.0.0-beta.36 to ^1.0.0-beta.37
    * @authup/errors bumped from ^1.0.0-beta.36 to ^1.0.0-beta.37
    * @authup/kit bumped from ^1.0.0-beta.36 to ^1.0.0-beta.37
    * @authup/server-kit bumped from ^1.0.0-beta.36 to ^1.0.0-beta.37
    * @authup/specs bumped from ^1.0.0-beta.36 to ^1.0.0-beta.37
  * devDependencies
    * @authup/client-web-slim bumped from ^1.0.0-beta.36 to ^1.0.0-beta.37

## [1.0.0-beta.36](https://github.com/authup/authup/compare/v1.0.0-beta.35...v1.0.0-beta.36) (2026-04-22)


### Bug Fixes

* add duplicate checks to junction entity services ([#3006](https://github.com/authup/authup/issues/3006)) ([2533d09](https://github.com/authup/authup/commit/2533d09be31b018f80290e61ba0a80805aa3bf2c))
* add input validation to junction entity services ([#3005](https://github.com/authup/authup/issues/3005)) ([ab1cb75](https://github.com/authup/authup/commit/ab1cb75c430034124a552221f569a9462d455100))
* **deps:** bump the minorandpatch group across 1 directory with 10 updates ([#3004](https://github.com/authup/authup/issues/3004)) ([4c2cb91](https://github.com/authup/authup/commit/4c2cb918f4d1eb734ddf6a33655679c558cb4623))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.35 to ^1.0.0-beta.36
    * @authup/core-http-kit bumped from ^1.0.0-beta.35 to ^1.0.0-beta.36
    * @authup/core-kit bumped from ^1.0.0-beta.35 to ^1.0.0-beta.36
    * @authup/errors bumped from ^1.0.0-beta.35 to ^1.0.0-beta.36
    * @authup/kit bumped from ^1.0.0-beta.35 to ^1.0.0-beta.36
    * @authup/server-kit bumped from ^1.0.0-beta.35 to ^1.0.0-beta.36
    * @authup/specs bumped from ^1.0.0-beta.35 to ^1.0.0-beta.36
  * devDependencies
    * @authup/client-web-slim bumped from ^1.0.0-beta.35 to ^1.0.0-beta.36

## [1.0.0-beta.35](https://github.com/authup/authup/compare/v1.0.0-beta.34...v1.0.0-beta.35) (2026-04-16)


### Features

* add policy management for permission-binding junctions ([#2992](https://github.com/authup/authup/issues/2992)) ([b4abf9b](https://github.com/authup/authup/commit/b4abf9b5153c39b457ace48ee00d3738e74f2ad9))


### Bug Fixes

* use realm-bound policy for direct entity CUD on realm_admin role ([#2996](https://github.com/authup/authup/issues/2996)) ([b431815](https://github.com/authup/authup/commit/b43181502010d8e2a8a01d155f216ebfe1203ad7))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.34 to ^1.0.0-beta.35
    * @authup/core-http-kit bumped from ^1.0.0-beta.34 to ^1.0.0-beta.35
    * @authup/core-kit bumped from ^1.0.0-beta.34 to ^1.0.0-beta.35
    * @authup/errors bumped from ^1.0.0-beta.34 to ^1.0.0-beta.35
    * @authup/kit bumped from ^1.0.0-beta.34 to ^1.0.0-beta.35
    * @authup/server-kit bumped from ^1.0.0-beta.34 to ^1.0.0-beta.35
    * @authup/specs bumped from ^1.0.0-beta.34 to ^1.0.0-beta.35
  * devDependencies
    * @authup/client-web-slim bumped from ^1.0.0-beta.34 to ^1.0.0-beta.35

## [1.0.0-beta.34](https://github.com/authup/authup/compare/v1.0.0-beta.33...v1.0.0-beta.34) (2026-04-15)


### Bug Fixes

* touched missing file & updated version-bump skill ([9acbca9](https://github.com/authup/authup/commit/9acbca9fd01b042451615f7ba5b76154334aae8a))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.33 to ^1.0.0-beta.34
    * @authup/core-http-kit bumped from ^1.0.0-beta.33 to ^1.0.0-beta.34
    * @authup/core-kit bumped from ^1.0.0-beta.33 to ^1.0.0-beta.34
    * @authup/errors bumped from ^1.0.0-beta.33 to ^1.0.0-beta.34
    * @authup/kit bumped from ^1.0.0-beta.33 to ^1.0.0-beta.34
    * @authup/server-kit bumped from ^1.0.0-beta.33 to ^1.0.0-beta.34
    * @authup/specs bumped from ^1.0.0-beta.33 to ^1.0.0-beta.34
  * devDependencies
    * @authup/client-web-slim bumped from ^1.0.0-beta.33 to ^1.0.0-beta.34

## [1.0.0-beta.33](https://github.com/authup/authup/compare/v1.0.0-beta.32...v1.0.0-beta.33) (2026-04-15)


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 16 updates ([#2973](https://github.com/authup/authup/issues/2973)) ([b95589a](https://github.com/authup/authup/commit/b95589a06e8907cefcb8b1c704682928d513766e))
* **deps:** bump the minorandpatch group with 2 updates ([#2963](https://github.com/authup/authup/issues/2963)) ([9410e03](https://github.com/authup/authup/commit/9410e03b3a65551ea1f9ee752fd40fd1884693f1))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.32 to ^1.0.0-beta.33
    * @authup/core-http-kit bumped from ^1.0.0-beta.32 to ^1.0.0-beta.33
    * @authup/core-kit bumped from ^1.0.0-beta.32 to ^1.0.0-beta.33
    * @authup/errors bumped from ^1.0.0-beta.32 to ^1.0.0-beta.33
    * @authup/kit bumped from ^1.0.0-beta.32 to ^1.0.0-beta.33
    * @authup/server-kit bumped from ^1.0.0-beta.32 to ^1.0.0-beta.33
    * @authup/specs bumped from ^1.0.0-beta.32 to ^1.0.0-beta.33
  * devDependencies
    * @authup/client-web-slim bumped from ^1.0.0-beta.32 to ^1.0.0-beta.33

## [1.0.0-beta.32](https://github.com/authup/authup/compare/v1.0.0-beta.31...v1.0.0-beta.32) (2026-03-30)


### Bug Fixes

* enhance keywoards in package.json ([c45d1fc](https://github.com/authup/authup/commit/c45d1fcd8705192a4d8365ba70772e47f0f23497))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.31 to ^1.0.0-beta.32
    * @authup/core-http-kit bumped from ^1.0.0-beta.31 to ^1.0.0-beta.32
    * @authup/core-kit bumped from ^1.0.0-beta.31 to ^1.0.0-beta.32
    * @authup/errors bumped from ^1.0.0-beta.31 to ^1.0.0-beta.32
    * @authup/kit bumped from ^1.0.0-beta.31 to ^1.0.0-beta.32
    * @authup/server-kit bumped from ^1.0.0-beta.31 to ^1.0.0-beta.32
    * @authup/specs bumped from ^1.0.0-beta.31 to ^1.0.0-beta.32
  * devDependencies
    * @authup/client-web-slim bumped from ^1.0.0-beta.31 to ^1.0.0-beta.32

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
* create no-op logger factory fn ([#2956](https://github.com/authup/authup/issues/2956)) ([1b85535](https://github.com/authup/authup/commit/1b8553545319021ad8a62b74ea942d625fb73eb1))
* **deps:** bump the minorandpatch group across 1 directory with 14 updates ([#2895](https://github.com/authup/authup/issues/2895)) ([7ecc0ad](https://github.com/authup/authup/commit/7ecc0ada93a81d9b57f7c89d4823c5ee06c7d7c0))
* **deps:** bump the minorandpatch group across 1 directory with 6 updates ([#2914](https://github.com/authup/authup/issues/2914)) ([34d2cbb](https://github.com/authup/authup/commit/34d2cbbbc4f5f349e0dbd521b45f0330ce52e5a6))
* **deps:** bump the minorandpatch group across 1 directory with 6 updates ([#2947](https://github.com/authup/authup/issues/2947)) ([918f642](https://github.com/authup/authup/commit/918f6424a1a78a666dd4d6f910564b97074b28b4))
* **deps:** bump the minorandpatch group across 1 directory with 7 updates ([#2918](https://github.com/authup/authup/issues/2918)) ([3115cdd](https://github.com/authup/authup/commit/3115cdd016569cca2164844e2b0c0235cf17c233))
* normalizing dn name in ldap login flow ([6e92c1a](https://github.com/authup/authup/commit/6e92c1a900f9ff60b9397f9b7231b8c8d65219e4))
* replace server-side cookie handling with client-side authorization code flow ([#2937](https://github.com/authup/authup/issues/2937)) ([8edb612](https://github.com/authup/authup/commit/8edb612b179bf979cf7eb54a69fe9345bbffaeb8))
* restrict permissionEvaluator checks to global permissions ([#2939](https://github.com/authup/authup/issues/2939)) ([69d9cc9](https://github.com/authup/authup/commit/69d9cc9ab8d375f4943bf4808694b53bd435a5c9))
* run synchronizeMany provisioning method sequentially ([a133294](https://github.com/authup/authup/commit/a1332949bfbd5aa2c6eb69da778ece093d1754be))
* support realm-scoped permissions in junction permission assignment ([b41b9c7](https://github.com/authup/authup/commit/b41b9c7614a2ca926688b1ccdbbab25e549e420a))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.30 to ^1.0.0-beta.31
    * @authup/core-http-kit bumped from ^1.0.0-beta.30 to ^1.0.0-beta.31
    * @authup/core-kit bumped from ^1.0.0-beta.30 to ^1.0.0-beta.31
    * @authup/errors bumped from ^1.0.0-beta.30 to ^1.0.0-beta.31
    * @authup/kit bumped from ^1.0.0-beta.30 to ^1.0.0-beta.31
    * @authup/server-kit bumped from ^1.0.0-beta.30 to ^1.0.0-beta.31
    * @authup/specs bumped from ^1.0.0-beta.30 to ^1.0.0-beta.31
  * devDependencies
    * @authup/client-web-slim bumped from ^1.0.0-beta.30 to ^1.0.0-beta.31

## [1.0.0-beta.30](https://github.com/authup/authup/compare/v1.0.0-beta.29...v1.0.0-beta.30) (2026-02-26)


### Features

* use constants for local file paths ([54059a8](https://github.com/authup/authup/commit/54059a8b304197495981ddde4a492fa36b2d0db4))


### Bug Fixes

* always groupBy query with aggregate ([#2863](https://github.com/authup/authup/issues/2863)) ([54f96ad](https://github.com/authup/authup/commit/54f96ad68efa69cff1da35d54962deb6058262ca))
* apply groupBy for getOne endpoints ([134dbdc](https://github.com/authup/authup/commit/134dbdc88ea13b9c987ef4858c828fd34c867fed))
* catch error if cli bootstraping fails ([2c63148](https://github.com/authup/authup/commit/2c63148a8e57177cea4caadc2ce621554463af5c))
* **deps:** bump the minorandpatch group across 1 directory with 11 updates ([#2862](https://github.com/authup/authup/issues/2862)) ([b21809a](https://github.com/authup/authup/commit/b21809a82e94646fd2e906fe0ef0c9ee087115bd))
* **deps:** bump the minorandpatch group across 1 directory with 23 updates ([#2856](https://github.com/authup/authup/issues/2856)) ([b037a7a](https://github.com/authup/authup/commit/b037a7ac40b69067fb87db1f5d10562f59bda273))
* passing issues in sanitize error(s) ([bf2d574](https://github.com/authup/authup/commit/bf2d5749a4aba1787956dde17192f115794fdf50))
* remove groupBy for getOne handlers ([893dc1d](https://github.com/authup/authup/commit/893dc1dfda37e2ed40aace0b3072e78ff62370c6))
* src-/dist-path constant ([9507d47](https://github.com/authup/authup/commit/9507d4702e37f813550be1e239c4b5cc85821cba))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.29 to ^1.0.0-beta.30
    * @authup/kit bumped from ^1.0.0-beta.29 to ^1.0.0-beta.30
    * @authup/core-kit bumped from ^1.0.0-beta.29 to ^1.0.0-beta.30
    * @authup/core-http-kit bumped from ^1.0.0-beta.29 to ^1.0.0-beta.30
    * @authup/errors bumped from ^1.0.0-beta.29 to ^1.0.0-beta.30
    * @authup/server-kit bumped from ^1.0.0-beta.29 to ^1.0.0-beta.30
    * @authup/specs bumped from ^1.0.0-beta.29 to ^1.0.0-beta.30
  * devDependencies
    * @authup/client-web-slim bumped from ^1.0.0-beta.29 to ^1.0.0-beta.30

## [1.0.0-beta.29](https://github.com/authup/authup/compare/v1.0.0-beta.28...v1.0.0-beta.29) (2026-02-17)


### Features

* **access:** abstractions for permission checker ([c26a1ce](https://github.com/authup/authup/commit/c26a1ce187296f60dee446bddd0adb70535e9882))
* provisioning module  ([#2836](https://github.com/authup/authup/issues/2836)) ([08398cb](https://github.com/authup/authup/commit/08398cb587b6827108121d59f2c80ed3913b3aa4))
* refactor policy issue/error handling ([#2831](https://github.com/authup/authup/issues/2831)) ([5bf81f5](https://github.com/authup/authup/commit/5bf81f5de8feb1d5e349e9c570618b1321d6ff3b))
* show built_in column in scopes view ([166de87](https://github.com/authup/authup/commit/166de87c4238b3dcef8612f5d950f3bf50dd25d0))


### Bug Fixes

* allow filtering clients by id ([328386d](https://github.com/authup/authup/commit/328386d3173879c8d9f4b3fec04713a7ead94744))
* always set built_in property in default provisioning source entities ([8a02451](https://github.com/authup/authup/commit/8a0245172665bb4efe9022c8b2b49695e7d38f37))
* **deps:** bump the majorprod group across 1 directory with 2 updates ([#2827](https://github.com/authup/authup/issues/2827)) ([2683f17](https://github.com/authup/authup/commit/2683f17f567333a46fe64616e40053a71b6e10b1))
* **deps:** bump the minorandpatch group across 1 directory with 13 updates ([#2833](https://github.com/authup/authup/issues/2833)) ([ab22d62](https://github.com/authup/authup/commit/ab22d62ff8f98bd04e8e960c37be25479a6c77b8))
* **deps:** bump the minorandpatch group across 1 directory with 19 updates ([#2815](https://github.com/authup/authup/issues/2815)) ([e301e20](https://github.com/authup/authup/commit/e301e205d283ee51196495faf6523763a5a632c5))
* **deps:** bump the minorandpatch group across 1 directory with 6 updates ([#2822](https://github.com/authup/authup/issues/2822)) ([f432070](https://github.com/authup/authup/commit/f4320708d9d54348c6f92da4ab23b6abc87f480e))
* **deps:** bump the minorandpatch group across 1 directory with 7 updates ([#2819](https://github.com/authup/authup/issues/2819)) ([7b42a9f](https://github.com/authup/authup/commit/7b42a9f2d6d2bd0d9b4caa5109b3ad3dc0178ff9))
* reset is confidential for system client ([756cab4](https://github.com/authup/authup/commit/756cab4418cd31e46d8e74af154ac098781c2d0b))
* set client_id in robot_credentials flow ([da59254](https://github.com/authup/authup/commit/da592543f85a2018cc6976b7b10c97f0e10ecc88))
* set missing built_in flags for default provisioning source ([437d804](https://github.com/authup/authup/commit/437d804dfaa82616ca2158050a631bd1d6c4b270))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.28 to ^1.0.0-beta.29
    * @authup/kit bumped from ^1.0.0-beta.28 to ^1.0.0-beta.29
    * @authup/core-kit bumped from ^1.0.0-beta.28 to ^1.0.0-beta.29
    * @authup/core-http-kit bumped from ^1.0.0-beta.28 to ^1.0.0-beta.29
    * @authup/errors bumped from ^1.0.0-beta.28 to ^1.0.0-beta.29
    * @authup/server-kit bumped from ^1.0.0-beta.28 to ^1.0.0-beta.29
    * @authup/specs bumped from ^1.0.0-beta.28 to ^1.0.0-beta.29
  * devDependencies
    * @authup/client-web-slim bumped from ^1.0.0-beta.28 to ^1.0.0-beta.29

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
* session management ([#2785](https://github.com/authup/authup/issues/2785)) ([c035b11](https://github.com/authup/authup/commit/c035b118ccdfc76ee61249ebeb4ee149f6792acb))


### Bug Fixes

* authenticatation in ldap identity provider authenticator ([e9365a9](https://github.com/authup/authup/commit/e9365a9c0cc12a31db0c748c76d1137b4123b92e))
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
* isInactive check if oauth2 token verifier ([4b8b2e6](https://github.com/authup/authup/commit/4b8b2e6f519f3237ffad48928f267367a45d3243))
* issue tokens (same jti & ineherited exp) ([da0d7dd](https://github.com/authup/authup/commit/da0d7dde72bb39935fdd19ee5d5d62c51434d367))
* listening on host + port in http module ([95a4623](https://github.com/authup/authup/commit/95a4623b7cde3c192f6784793e97451102f720a2))
* migrate from jest to vitest ([#2754](https://github.com/authup/authup/issues/2754)) ([191fd23](https://github.com/authup/authup/commit/191fd23035ee31eeca444f6d2165256a4f79ae72))
* millisecond cache specification for oauth2 sub entity loading ([16c9df0](https://github.com/authup/authup/commit/16c9df05da2ee0a0f54a210cc36ca367cbc7765c))
* normalize scope names to lower-case + renamed client-scope to scope repo ([cb5e23b](https://github.com/authup/authup/commit/cb5e23b39e8313f7068fdae10be3c83322f47cdd))
* oauth2 scope check in authorize code request verifier ([ddb72d8](https://github.com/authup/authup/commit/ddb72d8eff6cd9964f20aff9064f0d86ff791ebb))
* set dotenv loading option to quiet ([5a1186f](https://github.com/authup/authup/commit/5a1186f8f9f634eda7a97c2e0de747ca0eebc312))
* use explicit type imports + bundler for core package ([7c714e3](https://github.com/authup/authup/commit/7c714e39bd6b476a0e6daf14bd4012a9c430e4ce))
* using session manager in authorization middleware ([c84a7cc](https://github.com/authup/authup/commit/c84a7cc69ea91b76c7620fce4824add9c3790b80))


### Miscellaneous Chores

* set min node engine version ([2d6e8a7](https://github.com/authup/authup/commit/2d6e8a794b731ccaa73f3da8c4e0e81fd1178a58))


### Code Refactoring

* migrated to esm only packages ([f988074](https://github.com/authup/authup/commit/f9880742e8fa6487afaf5878aedc520b37622a37))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.27 to ^1.0.0-beta.28
    * @authup/kit bumped from ^1.0.0-beta.27 to ^1.0.0-beta.28
    * @authup/core-kit bumped from ^1.0.0-beta.27 to ^1.0.0-beta.28
    * @authup/core-http-kit bumped from ^1.0.0-beta.27 to ^1.0.0-beta.28
    * @authup/errors bumped from ^1.0.0-beta.27 to ^1.0.0-beta.28
    * @authup/server-kit bumped from ^1.0.0-beta.27 to ^1.0.0-beta.28
    * @authup/specs bumped from ^1.0.0-beta.27 to ^1.0.0-beta.28
  * devDependencies
    * @authup/client-web-slim bumped from ^1.0.0-beta.27 to ^1.0.0-beta.28

## [1.0.0-beta.27](https://github.com/authup/authup/compare/v1.0.0-beta.26...v1.0.0-beta.27) (2025-07-17)


### Features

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
* **deps:** bump dependencies ([c5e66dd](https://github.com/authup/authup/commit/c5e66ddd50ea4f4b596e47ff99e3a3d6c8133e22))
* **deps:** bump the minorandpatch group across 1 directory with 11 updates ([#2672](https://github.com/authup/authup/issues/2672)) ([242bedd](https://github.com/authup/authup/commit/242bedd9c611b84293ba75cc9427892c7ac962c6))
* **deps:** bump the minorandpatch group across 1 directory with 21 updates ([#2653](https://github.com/authup/authup/issues/2653)) ([eb5cdcd](https://github.com/authup/authup/commit/eb5cdcd775466506ec4d86166e6de55e9868f46b))
* **deps:** bump the minorandpatch group across 1 directory with 22 updates ([#2687](https://github.com/authup/authup/issues/2687)) ([f10970b](https://github.com/authup/authup/commit/f10970b89ae166cb33de9841bb221b40eb28081c))
* **deps:** bump the minorandpatch group across 1 directory with 6 updates ([#2692](https://github.com/authup/authup/issues/2692)) ([b0c963a](https://github.com/authup/authup/commit/b0c963a3135ebfccc908f0b1bec2900faccdc59a))
* remove non unique entries on start up ([cae3df5](https://github.com/authup/authup/commit/cae3df562005936efc6bb9b79c9050ee81b300b0))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.26 to ^1.0.0-beta.27
    * @authup/kit bumped from ^1.0.0-beta.26 to ^1.0.0-beta.27
    * @authup/core-kit bumped from ^1.0.0-beta.26 to ^1.0.0-beta.27
    * @authup/core-http-kit bumped from ^1.0.0-beta.26 to ^1.0.0-beta.27
    * @authup/errors bumped from ^1.0.0-beta.26 to ^1.0.0-beta.27
    * @authup/server-kit bumped from ^1.0.0-beta.26 to ^1.0.0-beta.27
    * @authup/specs bumped from ^1.0.0-beta.26 to ^1.0.0-beta.27
  * devDependencies
    * @authup/client-web-slim bumped from ^1.0.0-beta.26 to ^1.0.0-beta.27

## [1.0.0-beta.26](https://github.com/authup/authup/compare/v1.0.0-beta.25...v1.0.0-beta.26) (2025-04-14)


### Bug Fixes

* add e-mail to LICENSE file + set next version ([004ee6a](https://github.com/authup/authup/commit/004ee6a2a7fb93506535c8baeebff5981667036a))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.25 to ^1.0.0-beta.26
    * @authup/kit bumped from ^1.0.0-beta.25 to ^1.0.0-beta.26
    * @authup/core-kit bumped from ^1.0.0-beta.25 to ^1.0.0-beta.26
    * @authup/core-http-kit bumped from ^1.0.0-beta.25 to ^1.0.0-beta.26
    * @authup/errors bumped from ^1.0.0-beta.25 to ^1.0.0-beta.26
    * @authup/server-kit bumped from ^1.0.0-beta.25 to ^1.0.0-beta.26
    * @authup/specs bumped from ^1.0.0-beta.25 to ^1.0.0-beta.26

## [1.0.0-beta.25](https://github.com/authup/authup/compare/v1.0.0-beta.24...v1.0.0-beta.25) (2025-04-08)


### ⚠ BREAKING CHANGES

* sqlite not longer supported for production

### Features

* add client_id reference in role model + updated unique constraints ([6a1bc89](https://github.com/authup/authup/commit/6a1bc89b87d1cfa40c45f12245137c3a5a5ec896))
* add route (handler) to retrieve expanded policy tree ([3079444](https://github.com/authup/authup/commit/3079444f04eaf16a29dacb4aa3339ccc284029ff))
* client-{permission,role} relations ([#2570](https://github.com/authup/authup/issues/2570)) ([95e5e85](https://github.com/authup/authup/commit/95e5e855083b20fc17e7df9047a97948d66aac3d))
* correct client usage in security context ([#2579](https://github.com/authup/authup/issues/2579)) ([26f0118](https://github.com/authup/authup/commit/26f0118184c98bf04f499d19526b1cf0d034cad6))
* deprecate sqlite for production environment ([#2574](https://github.com/authup/authup/issues/2574)) ([75fc3aa](https://github.com/authup/authup/commit/75fc3aa4164d2ceda9bb8084dca9cf4f51252c5c))
* enable reading explicit root & children policies ([#2561](https://github.com/authup/authup/issues/2561)) ([07ae0db](https://github.com/authup/authup/commit/07ae0dbe8f6975357788bc1af572ccad87f367e7))
* enhance cli migration command ([3ec235b](https://github.com/authup/authup/commit/3ec235b03509bbc36795bb01790f505a1c9c71ca))
* extend tree repository save & find  ([#2559](https://github.com/authup/authup/issues/2559)) ([88f5247](https://github.com/authup/authup/commit/88f52473b048f4a27cd991c01fd9d7aaf50a4bf3))
* initial policy components ([#2562](https://github.com/authup/authup/issues/2562)) ([f73cd74](https://github.com/authup/authup/commit/f73cd7476970f563a07307ee12e1742de9eeaf32))
* permit tree like policy submission ([#2560](https://github.com/authup/authup/issues/2560)) ([b43afdb](https://github.com/authup/authup/commit/b43afdbacf63c3e809b34a50a576e12c9133367c))
* prepare migrations for next release ([#2593](https://github.com/authup/authup/issues/2593)) ([72f69fa](https://github.com/authup/authup/commit/72f69fa5ed11bf2c8596a094e12f5413a1fa2c89))
* remove identity provider slug field ([#2575](https://github.com/authup/authup/issues/2575)) ([19e111b](https://github.com/authup/authup/commit/19e111b96321c915014417ad5148307724dc93ee))
* rename channel & namespace builder heplpers ([e86e18c](https://github.com/authup/authup/commit/e86e18c2821b6a0b9afa7c27efabbc6d0d9b5c7c))
* stricter restrictions for resource name attribute ([57965ea](https://github.com/authup/authup/commit/57965eae29523b59c46e86b6f12e7b44752ae301))
* unified entity picker mechanism ([#2581](https://github.com/authup/authup/issues/2581)) ([831aeb2](https://github.com/authup/authup/commit/831aeb20e1937f8106395e0e8f71c122b89bf256))


### Bug Fixes

* enable reverting mysql migration 1740991051622-Default ([0b0616e](https://github.com/authup/authup/commit/0b0616e2bfe5c07b202f4d91d7c38d4e6d07ed82))
* eplicit restrcit veryfing client credentials for non public clients ([460dbbd](https://github.com/authup/authup/commit/460dbbd4b57fcd732d8178d3822b59f44cbbd4de))
* if non global policy is assigned to permission, realms must match ([c6167b5](https://github.com/authup/authup/commit/c6167b522546613b50c2b563e8a4954bdfae29fa))
* policy ancestor assignment ([#2568](https://github.com/authup/authup/issues/2568)) ([ca4cad7](https://github.com/authup/authup/commit/ca4cad73d3051ea4da53b56a7d7848a0e2e15f95))
* rename domain-type to resource-type ([c01ec66](https://github.com/authup/authup/commit/c01ec66ff0cb8c06c6e360878b4f40a7eed30fb7))
* rename domain-type-map to resource-type-map ([131b296](https://github.com/authup/authup/commit/131b29665df32c82456e9543b50710278e90c479))
* renamed types & interfaces ([45c2fb7](https://github.com/authup/authup/commit/45c2fb78e8948fcc2d41e3615dad35d906e94b2f))
* update year range in LICENSE file ([8dd6da9](https://github.com/authup/authup/commit/8dd6da98cbfd8f910397de7391402af1e7517cc9))
* use uncrypto to support web crypto api with different targets ([e37a0ba](https://github.com/authup/authup/commit/e37a0bad390fe7984fc9d68bf4572e5e1aa9e442))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.24 to ^1.0.0-beta.25
    * @authup/kit bumped from ^1.0.0-beta.24 to ^1.0.0-beta.25
    * @authup/core-kit bumped from ^1.0.0-beta.24 to ^1.0.0-beta.25
    * @authup/core-http-kit bumped from ^1.0.0-beta.24 to ^1.0.0-beta.25
    * @authup/errors bumped from ^1.0.0-beta.24 to ^1.0.0-beta.25
    * @authup/server-kit bumped from ^1.0.0-beta.24 to ^1.0.0-beta.25
    * @authup/specs bumped from ^1.0.0-beta.24 to ^1.0.0-beta.25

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


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.23 to ^1.0.0-beta.24
    * @authup/kit bumped from ^1.0.0-beta.23 to ^1.0.0-beta.24
    * @authup/core-kit bumped from ^1.0.0-beta.23 to ^1.0.0-beta.24
    * @authup/core-http-kit bumped from ^1.0.0-beta.23 to ^1.0.0-beta.24
    * @authup/errors bumped from ^1.0.0-beta.23 to ^1.0.0-beta.24
    * @authup/server-kit bumped from ^1.0.0-beta.23 to ^1.0.0-beta.24
    * @authup/specs bumped from ^1.0.0-beta.23 to ^1.0.0-beta.24

## [1.0.0-beta.23](https://github.com/authup/authup/compare/v1.0.0-beta.22...v1.0.0-beta.23) (2024-11-10)


### Bug Fixes

* **deps:** bump better-sqlite3 from 11.3.0 to 11.5.0 ([#2422](https://github.com/authup/authup/issues/2422)) ([ba8a783](https://github.com/authup/authup/commit/ba8a7831533007275925e9ed5f4c15e9e43fc6e2))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/kit bumped from ^1.0.0-beta.22 to ^1.0.0-beta.23
    * @authup/core-kit bumped from ^1.0.0-beta.22 to ^1.0.0-beta.23
    * @authup/core-http-kit bumped from ^1.0.0-beta.22 to ^1.0.0-beta.23
    * @authup/server-kit bumped from ^1.0.0-beta.22 to ^1.0.0-beta.23

## [1.0.0-beta.22](https://github.com/authup/authup/compare/v1.0.0-beta.21...v1.0.0-beta.22) (2024-10-23)


### Features

* cache access of permission-db-provider ([a0ee2f7](https://github.com/authup/authup/commit/a0ee2f7455f2bc2a9f71cf67af0a49a885fc7174))
* enhance identity provider picker view ([6e44be9](https://github.com/authup/authup/commit/6e44be986dd59d124cf91d88e9b9fdfe5ed5c0ac))
* moved and seperated domains directory ([#2424](https://github.com/authup/authup/issues/2424)) ([fde5757](https://github.com/authup/authup/commit/fde5757243868cc1a5af0d2c9f75ab82dd2af8a2))
* refactor oauth2 module & initial (oauth2-) cache implementation ([#2413](https://github.com/authup/authup/issues/2413)) ([88fc07d](https://github.com/authup/authup/commit/88fc07de1cb795f659a8d6d02572da1e77a4004f))
* support in-memory cache for db ([#2417](https://github.com/authup/authup/issues/2417)) ([c8e4cc6](https://github.com/authup/authup/commit/c8e4cc6a73c7b25ca52e740047c3f4e49c384684))
* token revoke endpoint & oauth2 grant flow refactor ([#2409](https://github.com/authup/authup/issues/2409)) ([d287ddc](https://github.com/authup/authup/commit/d287ddc0b5d177fa015c3892baf052a999de6686))


### Bug Fixes

* align setting response cookies ([86fce96](https://github.com/authup/authup/commit/86fce964626732c90ff721f8084493c54eca4e3b))
* bump vuecs packages & cleaned up layout config ([3e5cbdb](https://github.com/authup/authup/commit/3e5cbdbccfc723b72a9d69c21c181a6685d1c6e7))
* enhance strategy to normalize config ([0b87f8e](https://github.com/authup/authup/commit/0b87f8e571acb22e65a4facfb565cbd08da93b5c))
* reading own identity without permisisons ([c62ac57](https://github.com/authup/authup/commit/c62ac578cf3eb8cfd941c805091e066155696c3d))
* saving user-roles & user-permissions via identity-provider ([25e836f](https://github.com/authup/authup/commit/25e836f2aa66ddced4e6dceb945eb6fb13bea277))
* simplify request env key access ([12a5011](https://github.com/authup/authup/commit/12a5011fb703b105671cb259e15e94fa419996a9))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/kit bumped from ^1.0.0-beta.21 to ^1.0.0-beta.22
    * @authup/core-kit bumped from ^1.0.0-beta.21 to ^1.0.0-beta.22
    * @authup/core-http-kit bumped from ^1.0.0-beta.21 to ^1.0.0-beta.22
    * @authup/server-kit bumped from ^1.0.0-beta.21 to ^1.0.0-beta.22

## [1.0.0-beta.21](https://github.com/authup/authup/compare/v1.0.0-beta.20...v1.0.0-beta.21) (2024-10-13)


### Bug Fixes

* creating user (+ roles & permissions) by idp identity ([#2391](https://github.com/authup/authup/issues/2391)) ([7362886](https://github.com/authup/authup/commit/7362886c5aede960c7005df2655f859dd9d48e1d))
* **deps:** bump docker node image to v20.x & typeorm-extension ([36c4f57](https://github.com/authup/authup/commit/36c4f57d743795fb191daa939c5a7a88b9910cc3))
* **deps:** bump locter from 2.1.3 to 2.1.4 ([#2392](https://github.com/authup/authup/issues/2392)) ([d1dce83](https://github.com/authup/authup/commit/d1dce831f021029c9f370adcd7323c2fba0a47a2))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/kit bumped from ^1.0.0-beta.20 to ^1.0.0-beta.21
    * @authup/core-kit bumped from ^1.0.0-beta.20 to ^1.0.0-beta.21
    * @authup/core-http-kit bumped from ^1.0.0-beta.20 to ^1.0.0-beta.21
    * @authup/server-kit bumped from ^1.0.0-beta.20 to ^1.0.0-beta.21

## [1.0.0-beta.20](https://github.com/authup/authup/compare/v1.0.0-beta.19...v1.0.0-beta.20) (2024-09-28)


### Features

* add built_in & display_name attribute to few entities ([#2193](https://github.com/authup/authup/issues/2193)) ([42d062f](https://github.com/authup/authup/commit/42d062f3e600aed43f69164b2f6297851d402070))
* add cookieDomain option ([32e933c](https://github.com/authup/authup/commit/32e933c8839a8592af4c937adc33a51bd3ba1da7))
* clean up user-, role- & robot-repository ([#2313](https://github.com/authup/authup/issues/2313)) ([b74ab1a](https://github.com/authup/authup/commit/b74ab1a1b172f2428299c18df7b379905fb54ed1))
* different errors for permission-checker check fn(s) ([a040838](https://github.com/authup/authup/commit/a0408389c847f1bd9b70bcd770ff2569f784c6fc))
* don't build policy identity for req if oauth2 scope is not global ([0b04d93](https://github.com/authup/authup/commit/0b04d93f7f179176479cc17d1e40b388f776be81))
* fix policy parserFn names + strict mode ([120bdea](https://github.com/authup/authup/commit/120bdea866fcadb45c8096c9f0b855d73b7603c9))
* initial realm-match policy & remove explicit resource realm restriction ([#2210](https://github.com/authup/authup/issues/2210)) ([1f51863](https://github.com/authup/authup/commit/1f51863b6a46d6a116877b0734876502de7eb669))
* introduce identity_provider_role- & client_scope permissions ([ada3183](https://github.com/authup/authup/commit/ada31831c0ce72358cf87ba25b5c9162a3f9e3a1))
* make permission/ability fns async ([#2116](https://github.com/authup/authup/issues/2116)) ([c0491c1](https://github.com/authup/authup/commit/c0491c1ea3fdec651c7ad83d60b929c42cca715a))
* merge commands to application class ([0f52e0c](https://github.com/authup/authup/commit/0f52e0c1b1cb6edd67d2b2e985e79ddb67d3b3b5))
* move permission & policy logic to new package ([#2128](https://github.com/authup/authup/issues/2128)) ([53f9b33](https://github.com/authup/authup/commit/53f9b33b15e08d6a2def0f7d4659129a03a51252))
* moved built-in policy parser, attributes query fixer, ... ([0599b54](https://github.com/authup/authup/commit/0599b5423d203583845782c74cd1755ef06bd7c6))
* permisison-binding policy & policy-engine + permission-checker override ([#2298](https://github.com/authup/authup/issues/2298)) ([5871d72](https://github.com/authup/authup/commit/5871d72e0404e71c372b3d70875c4b84c56f02e4))
* permission check api endpoint ([#2319](https://github.com/authup/authup/issues/2319)) ([9e57f84](https://github.com/authup/authup/commit/9e57f8479f98bf96d99632a0d1a52b9df6f740aa))
* permission repository for permission manager ([#2129](https://github.com/authup/authup/issues/2129)) ([afe3700](https://github.com/authup/authup/commit/afe3700e9822e3983b8867cad927ea74b9747133))
* permit non owned permissions to be checked ([#2294](https://github.com/authup/authup/issues/2294)) ([2c44a8d](https://github.com/authup/authup/commit/2c44a8daa9e50903dee146cb548500972287f209))
* policy check api endpoint ([#2330](https://github.com/authup/authup/issues/2330)) ([37e5389](https://github.com/authup/authup/commit/37e53891641b388d93d7eb23e9f55924ec245cce))
* refactor http controller validation ([#2177](https://github.com/authup/authup/issues/2177)) ([bea9db9](https://github.com/authup/authup/commit/bea9db902b7f1ed8f8b01e7342198d454cd6917c))
* refactored db-cache, aggregators & bump redis-extension ([#2198](https://github.com/authup/authup/issues/2198)) ([5736d5a](https://github.com/authup/authup/commit/5736d5ab0d52332ced1b92e60f7b109c706ca920))
* relocate subject & subject-kind helper fns ([e7a6ee0](https://github.com/authup/authup/commit/e7a6ee070728a37de6393b78e8d60acfec972072))
* remove isRealmResourceWritable checks where possible ([f1172f0](https://github.com/authup/authup/commit/f1172f082e43aafef4dbe22451bec0eeaab8b0af))
* simplify permission manager & merge permissions of same realm ([#2133](https://github.com/authup/authup/issues/2133)) ([08c5cf7](https://github.com/authup/authup/commit/08c5cf7697f140663b6ffc396ec8028a3057c2e2))
* use citty instead of yargs for server-core package ([#2293](https://github.com/authup/authup/issues/2293)) ([cade65d](https://github.com/authup/authup/commit/cade65d137f346fadc18b9ac0063ca635245bcf6))
* write handlers for controllers ([#2185](https://github.com/authup/authup/issues/2185)) ([ae8997a](https://github.com/authup/authup/commit/ae8997aae542ccb75dff03f7656c74d20f128e33))


### Bug Fixes

* auto generate robot secret if not defined via payload ([7bf3135](https://github.com/authup/authup/commit/7bf31354be4ea3a8ccb1312dcc40f4480678503b))
* **deps:** bump @routup/decorators from 3.4.0 to 3.4.1 ([#2337](https://github.com/authup/authup/issues/2337)) ([bf2ae8d](https://github.com/authup/authup/commit/bf2ae8d73b26b9b44a81bb037e68dc4488b34155))
* **deps:** bump @routup/swagger from 2.4.0 to 2.4.1 ([#2322](https://github.com/authup/authup/issues/2322)) ([ca6873e](https://github.com/authup/authup/commit/ca6873e23a2d39ab7a5d8286ff78358275866839))
* **deps:** bump @validup/adapter-routup from 0.1.6 to 0.1.7 ([#2272](https://github.com/authup/authup/issues/2272)) ([b08fac1](https://github.com/authup/authup/commit/b08fac14b45f9aa097ec066e39f95b66cad7ec37))
* **deps:** bump @validup/adapter-validator from 0.1.5 to 0.1.6 ([#2274](https://github.com/authup/authup/issues/2274)) ([5f6ca59](https://github.com/authup/authup/commit/5f6ca5930cec46bbf0cc6b341d61af1c2d86f159))
* **deps:** bump @validup/adapter-zod from 0.1.5 to 0.1.6 ([#2273](https://github.com/authup/authup/issues/2273)) ([eac473c](https://github.com/authup/authup/commit/eac473c49cb81b52cc5ae609ccd36957ed228c20))
* **deps:** bump better-sqlite3 from 11.1.2 to 11.2.1 ([#2246](https://github.com/authup/authup/issues/2246)) ([b63fcc4](https://github.com/authup/authup/commit/b63fcc411ee4bed68f99abfb320d1174a76b5c42))
* **deps:** bump better-sqlite3 from 11.2.1 to 11.3.0 ([#2302](https://github.com/authup/authup/issues/2302)) ([7072746](https://github.com/authup/authup/commit/7072746499f10f3c8b9759a349a8bb14b809a0df))
* **deps:** bump locter from 2.1.0 to 2.1.1 ([#2252](https://github.com/authup/authup/issues/2252)) ([1b5b413](https://github.com/authup/authup/commit/1b5b4138a36337442f8246fe0f887bc7e761c01f))
* **deps:** bump locter from 2.1.1 to 2.1.2 ([#2362](https://github.com/authup/authup/issues/2362)) ([a439d1c](https://github.com/authup/authup/commit/a439d1c4fee377c908805e790b538078a5de73cd))
* **deps:** bump mysql2 from 3.10.0 to 3.10.1 ([#2065](https://github.com/authup/authup/issues/2065)) ([a9c7d44](https://github.com/authup/authup/commit/a9c7d44c8f3d4119f763d97ab5b59318923565df))
* **deps:** bump mysql2 from 3.10.2 to 3.11.0 ([#2184](https://github.com/authup/authup/issues/2184)) ([c6ea31e](https://github.com/authup/authup/commit/c6ea31e7be3de6c51a2d929e529d855a164b4290))
* **deps:** bump mysql2 from 3.11.0 to 3.11.3 ([#2328](https://github.com/authup/authup/issues/2328)) ([c710f04](https://github.com/authup/authup/commit/c710f04583df4b91c6ddfad3c62e531deaf9df94))
* **deps:** bump nodemailer and @types/nodemailer ([#2344](https://github.com/authup/authup/issues/2344)) ([6dd1adb](https://github.com/authup/authup/commit/6dd1adba8e87f857636eaeeab40012a4b501a6b2))
* **deps:** bump pg from 8.12.0 to 8.13.0 ([#2340](https://github.com/authup/authup/issues/2340)) ([997a0af](https://github.com/authup/authup/commit/997a0afae7624711b53ecb8e64354c5fdb6c35b6))
* **deps:** bump typeorm-extension from 3.6.0 to 3.6.1 ([#2219](https://github.com/authup/authup/issues/2219)) ([381e722](https://github.com/authup/authup/commit/381e72221a1099fcf19e7c41b5840e1bd212f903))
* **deps:** bump validup from 0.1.5 to 0.1.6 ([#2275](https://github.com/authup/authup/issues/2275)) ([8aac82f](https://github.com/authup/authup/commit/8aac82f8edcc955046ea42f410c937686390911d))
* enforce uniqueness for all database types ([48cd4a7](https://github.com/authup/authup/commit/48cd4a70b62993ee99864aa68babbc29eacfa0a1))
* fallback to authorization header in token introspect endpoint handler ([4d08cc5](https://github.com/authup/authup/commit/4d08cc57c038cd5fccf5af482911f6b29ebffb52))
* rate-limit middleware & fix permission db provider ([66e43f3](https://github.com/authup/authup/commit/66e43f39d45cd1f6e0139d00bf9d16984c2b2b5a))
* remove permission-item aggregate fn helper ([66a1d92](https://github.com/authup/authup/commit/66a1d92fea12805e7fbb3dc386bf069e90fbeb94))
* renamed helper buildPolicyDataForRequest ([6810bc3](https://github.com/authup/authup/commit/6810bc3a65947e614be23ca0d68fd8daaabf1243))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/kit bumped from ^1.0.0-beta.19 to ^1.0.0-beta.20
    * @authup/core-kit bumped from ^1.0.0-beta.19 to ^1.0.0-beta.20
    * @authup/core-http-kit bumped from ^1.0.0-beta.19 to ^1.0.0-beta.20
    * @authup/server-kit bumped from ^1.0.0-beta.19 to ^1.0.0-beta.20

## [1.0.0-beta.19](https://github.com/authup/authup/compare/v1.0.0-beta.18...v1.0.0-beta.19) (2024-06-30)


### Features

* add http api client for policy entity ([bee1f3a](https://github.com/authup/authup/commit/bee1f3a9d0acbf600f4f1b1f6b7dd89a3d9288fa))
* add policy (event context, domain type, subscriber, ...) ([42fbbb3](https://github.com/authup/authup/commit/42fbbb30211db0ad867a290d7571f2bcdd2118e6))
* reworked ability management and access ([#2102](https://github.com/authup/authup/issues/2102)) ([b3dc45c](https://github.com/authup/authup/commit/b3dc45c2a1d0cd403e8ab545bd87ce4e49738758))
* validate req id param + adjusted role repository ([#2109](https://github.com/authup/authup/issues/2109)) ([a05f1ad](https://github.com/authup/authup/commit/a05f1ad81b10f2b59b99d3e0b1d9a659a16fda6c))


### Bug Fixes

* cookie access in vue plugin & allow read on common attributes (realm/identity-provider) ([1cbb1a7](https://github.com/authup/authup/commit/1cbb1a7a08c1dce5aa7f7c60f776117e45dfdddc))
* **deps:** bump better-sqlite3 from 11.0.0 to 11.1.1 ([#2104](https://github.com/authup/authup/issues/2104)) ([6df6aee](https://github.com/authup/authup/commit/6df6aeef481a21d338d7e2e751e8864b08096229))
* remove console.log statement ([8ffda96](https://github.com/authup/authup/commit/8ffda96a625ec810fcea2190de2a06cfd00e1000))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/config bumped from ^1.0.0-beta.18 to ^1.0.1-beta.18
    * @authup/kit bumped from ^1.0.0-beta.18 to ^1.0.0-beta.19
    * @authup/core-kit bumped from ^1.0.0-beta.18 to ^1.0.0-beta.19
    * @authup/core-http-kit bumped from ^1.0.0-beta.18 to ^1.0.0-beta.19
    * @authup/server-kit bumped from ^1.0.0-beta.18 to ^1.0.1-beta.18

## [1.0.0-beta.18](https://github.com/authup/authup/compare/v1.0.0-beta.18...v1.0.0-beta.18) (2024-06-24)


### Features

* add client_id column to permission entity ([47d2d63](https://github.com/authup/authup/commit/47d2d636707e910cd62485e368decabda2d5467c))
* add realm_id property to policy-attribute entity ([09ff4de](https://github.com/authup/authup/commit/09ff4ded550540e2a22838c4b19711df0bc2539e))
* allow defining custom policies ([#2088](https://github.com/authup/authup/issues/2088)) ([45496cf](https://github.com/authup/authup/commit/45496cfac3a9300ac1cf7fa587105dcc808158fd))
* allow filtering permissions by built_in attribute ([2ad788a](https://github.com/authup/authup/commit/2ad788aaa53c7d9f9ab4f68351750f389cb38c8b))
* better naming for policy evaluator methods ([1801bb9](https://github.com/authup/authup/commit/1801bb940dd2893286fde3c5a1ac9b932e3fd4e5))
* enable local/global permissions & unqiueness by name + realm_id ([#1985](https://github.com/authup/authup/issues/1985)) ([56b366a](https://github.com/authup/authup/commit/56b366af26b63e41c75080800e8c8cf638f2813b))
* identity-provider-{attribute,role,permission}-mapping ([#2058](https://github.com/authup/authup/issues/2058)) ([b5c5f15](https://github.com/authup/authup/commit/b5c5f15a22242152a3a573e7cbf8a01b9a719773))
* initial policy implementation ([#2038](https://github.com/authup/authup/issues/2038)) ([deeaffc](https://github.com/authup/authup/commit/deeaffcf0b4a72d9e1d6cf99dbf70d582b98c257))
* optimized pinia based store + renamed ability manager ([f309e99](https://github.com/authup/authup/commit/f309e99c93c73e5b5a217e207e706768106f9442))
* refacotring of http controller request validation ([#2082](https://github.com/authup/authup/issues/2082)) ([6be6ff8](https://github.com/authup/authup/commit/6be6ff858db9527651f8abacabe99280ce9a2a08))
* refactored domain entities properties and controllers ([#2075](https://github.com/authup/authup/issues/2075)) ([9a237d8](https://github.com/authup/authup/commit/9a237d8fa8b8cd7eabeecb534906510d31cd28b8))
* refactored domain event publishing + fixed cache invalidation ([#1928](https://github.com/authup/authup/issues/1928)) ([53f2fba](https://github.com/authup/authup/commit/53f2fbaeeb4190a48bb920bc4595fef27a4cf2d5))
* refactored ea-repo implementation + use ea-repo for policy entity ([abd9cdb](https://github.com/authup/authup/commit/abd9cdb529e1d6ebab315abc1f2d2eae60dd7339))
* refactored service singleton usage ([#1933](https://github.com/authup/authup/issues/1933)) ([cbf2f58](https://github.com/authup/authup/commit/cbf2f5836d5f3bf4cd26ab0add44e78222d54602))
* renamed group-policy to composite-policy ([42e9702](https://github.com/authup/authup/commit/42e9702419824e459cb3311ae0766d0871a2d92a))
* reorganized code ([#1945](https://github.com/authup/authup/issues/1945)) ([f5622d3](https://github.com/authup/authup/commit/f5622d3d75c83bdbb5e89ef82ae5ce2aa56416e6))
* restrictions for role,permission-assignemnts ([#2071](https://github.com/authup/authup/issues/2071)) ([c851f76](https://github.com/authup/authup/commit/c851f76777cf0018d55f62511536b5f73a080868))


### Bug Fixes

* **deps:** bump @types/jsonwebtoken from 9.0.4 to 9.0.5 ([#1507](https://github.com/authup/authup/issues/1507)) ([598b9af](https://github.com/authup/authup/commit/598b9af61e739e74ace804941dc05f1cc79e6e14))
* **deps:** bump @types/nodemailer from 6.4.13 to 6.4.14 ([#1543](https://github.com/authup/authup/issues/1543)) ([b67c556](https://github.com/authup/authup/commit/b67c556bd5ef799d97456b67de5cfcb57ddeca1d))
* **deps:** bump better-sqlite3 from 10.0.0 to 11.0.0 ([#2030](https://github.com/authup/authup/issues/2030)) ([0b65564](https://github.com/authup/authup/commit/0b65564c53357061e3f333ed906c13092e2a4d70))
* **deps:** bump better-sqlite3 from 9.5.0 to 9.6.0 ([#1935](https://github.com/authup/authup/issues/1935)) ([e835eff](https://github.com/authup/authup/commit/e835eff9e5de0a919cbb7117d7f5ce8cdc686916))
* **deps:** bump better-sqlite3 from 9.6.0 to 10.0.0 ([#2000](https://github.com/authup/authup/issues/2000)) ([776509c](https://github.com/authup/authup/commit/776509c702854326b9a75d43699503019530d247))
* **deps:** bump mysql2 from 3.9.5 to 3.9.6 ([#1905](https://github.com/authup/authup/issues/1905)) ([5d9cbd3](https://github.com/authup/authup/commit/5d9cbd3219a32cd09284be62265b73396a5325e8))
* **deps:** bump mysql2 from 3.9.7 to 3.10.0 ([#2026](https://github.com/authup/authup/issues/2026)) ([168b9a2](https://github.com/authup/authup/commit/168b9a2a5a32922738b872e700362f8c13800abf))
* **deps:** bump pg from 8.11.5 to 8.12.0 ([#2036](https://github.com/authup/authup/issues/2036)) ([db4f668](https://github.com/authup/authup/commit/db4f6686cc8893e75cf9bba150ffd9238fc6801d))
* **deps:** bump zod from 3.22.4 to 3.22.5 ([#1912](https://github.com/authup/authup/issues/1912)) ([366b48e](https://github.com/authup/authup/commit/366b48e952f10b98ffe4f4885bf0b03bba185884))
* **deps:** bump zod from 3.23.0 to 3.23.7 ([#1958](https://github.com/authup/authup/issues/1958)) ([0cf64ca](https://github.com/authup/authup/commit/0cf64ca8f9a63e253e32c011c050e5c45b260f88))
* **deps:** bump zod from 3.23.7 to 3.23.8 ([#1962](https://github.com/authup/authup/issues/1962)) ([25f63cb](https://github.com/authup/authup/commit/25f63cb29e9bcd1f3e5a8eb0cfdd27f95f4912fc))
* encforcing entity unique constraints on create/update operation ([a9680df](https://github.com/authup/authup/commit/a9680df90c7f24bc463051068f8afba3493c36b7))
* only log non 400/500 status code in dev and test env ([cff84e0](https://github.com/authup/authup/commit/cff84e0cc1900d827d3df5a80002851aa2a6a7f6))
* realm target in policy attribute entity ([03c5ec1](https://github.com/authup/authup/commit/03c5ec1a9b78d2ce918a0f4cac0619a26c544b0f))
* throwing error on token decoding issue ([1617abe](https://github.com/authup/authup/commit/1617abe754d0dec9ad93867ffa0271a33f7c05dd))
* throwing token error ([35663eb](https://github.com/authup/authup/commit/35663eb994ee18980298b173afb31c2983a9c91d))
* zod construct for attribute built-in policy ([2e964ec](https://github.com/authup/authup/commit/2e964ecaf859dfdf2565fc1be08c88739121b00b))

## [1.0.0-beta.18](https://github.com/authup/authup/compare/v1.0.0-beta.17...v1.0.0-beta.18) (2024-06-23)


### Features

* allow defining custom policies ([#2088](https://github.com/authup/authup/issues/2088)) ([45496cf](https://github.com/authup/authup/commit/45496cfac3a9300ac1cf7fa587105dcc808158fd))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-kit bumped from ^1.0.0-beta.17 to ^1.0.0-beta.18
    * @authup/core-http-kit bumped from ^1.0.0-beta.17 to ^1.0.1-beta.17

## [1.0.0-beta.17](https://github.com/authup/authup/compare/v1.0.0-beta.17...v1.0.0-beta.17) (2024-06-23)


### Features

* add client_id column to permission entity ([47d2d63](https://github.com/authup/authup/commit/47d2d636707e910cd62485e368decabda2d5467c))
* add realm_id property to policy-attribute entity ([09ff4de](https://github.com/authup/authup/commit/09ff4ded550540e2a22838c4b19711df0bc2539e))
* allow filtering permissions by built_in attribute ([2ad788a](https://github.com/authup/authup/commit/2ad788aaa53c7d9f9ab4f68351750f389cb38c8b))
* better naming for policy evaluator methods ([1801bb9](https://github.com/authup/authup/commit/1801bb940dd2893286fde3c5a1ac9b932e3fd4e5))
* enable local/global permissions & unqiueness by name + realm_id ([#1985](https://github.com/authup/authup/issues/1985)) ([56b366a](https://github.com/authup/authup/commit/56b366af26b63e41c75080800e8c8cf638f2813b))
* identity-provider-{attribute,role,permission}-mapping ([#2058](https://github.com/authup/authup/issues/2058)) ([b5c5f15](https://github.com/authup/authup/commit/b5c5f15a22242152a3a573e7cbf8a01b9a719773))
* initial policy implementation ([#2038](https://github.com/authup/authup/issues/2038)) ([deeaffc](https://github.com/authup/authup/commit/deeaffcf0b4a72d9e1d6cf99dbf70d582b98c257))
* optimized pinia based store + renamed ability manager ([f309e99](https://github.com/authup/authup/commit/f309e99c93c73e5b5a217e207e706768106f9442))
* refacotring of http controller request validation ([#2082](https://github.com/authup/authup/issues/2082)) ([6be6ff8](https://github.com/authup/authup/commit/6be6ff858db9527651f8abacabe99280ce9a2a08))
* refactored domain entities properties and controllers ([#2075](https://github.com/authup/authup/issues/2075)) ([9a237d8](https://github.com/authup/authup/commit/9a237d8fa8b8cd7eabeecb534906510d31cd28b8))
* refactored domain event publishing + fixed cache invalidation ([#1928](https://github.com/authup/authup/issues/1928)) ([53f2fba](https://github.com/authup/authup/commit/53f2fbaeeb4190a48bb920bc4595fef27a4cf2d5))
* refactored ea-repo implementation + use ea-repo for policy entity ([abd9cdb](https://github.com/authup/authup/commit/abd9cdb529e1d6ebab315abc1f2d2eae60dd7339))
* refactored service singleton usage ([#1933](https://github.com/authup/authup/issues/1933)) ([cbf2f58](https://github.com/authup/authup/commit/cbf2f5836d5f3bf4cd26ab0add44e78222d54602))
* renamed group-policy to composite-policy ([42e9702](https://github.com/authup/authup/commit/42e9702419824e459cb3311ae0766d0871a2d92a))
* reorganized code ([#1945](https://github.com/authup/authup/issues/1945)) ([f5622d3](https://github.com/authup/authup/commit/f5622d3d75c83bdbb5e89ef82ae5ce2aa56416e6))
* restrictions for role,permission-assignemnts ([#2071](https://github.com/authup/authup/issues/2071)) ([c851f76](https://github.com/authup/authup/commit/c851f76777cf0018d55f62511536b5f73a080868))


### Bug Fixes

* **deps:** bump @types/jsonwebtoken from 9.0.4 to 9.0.5 ([#1507](https://github.com/authup/authup/issues/1507)) ([598b9af](https://github.com/authup/authup/commit/598b9af61e739e74ace804941dc05f1cc79e6e14))
* **deps:** bump @types/nodemailer from 6.4.13 to 6.4.14 ([#1543](https://github.com/authup/authup/issues/1543)) ([b67c556](https://github.com/authup/authup/commit/b67c556bd5ef799d97456b67de5cfcb57ddeca1d))
* **deps:** bump better-sqlite3 from 10.0.0 to 11.0.0 ([#2030](https://github.com/authup/authup/issues/2030)) ([0b65564](https://github.com/authup/authup/commit/0b65564c53357061e3f333ed906c13092e2a4d70))
* **deps:** bump better-sqlite3 from 9.5.0 to 9.6.0 ([#1935](https://github.com/authup/authup/issues/1935)) ([e835eff](https://github.com/authup/authup/commit/e835eff9e5de0a919cbb7117d7f5ce8cdc686916))
* **deps:** bump better-sqlite3 from 9.6.0 to 10.0.0 ([#2000](https://github.com/authup/authup/issues/2000)) ([776509c](https://github.com/authup/authup/commit/776509c702854326b9a75d43699503019530d247))
* **deps:** bump mysql2 from 3.9.5 to 3.9.6 ([#1905](https://github.com/authup/authup/issues/1905)) ([5d9cbd3](https://github.com/authup/authup/commit/5d9cbd3219a32cd09284be62265b73396a5325e8))
* **deps:** bump mysql2 from 3.9.7 to 3.10.0 ([#2026](https://github.com/authup/authup/issues/2026)) ([168b9a2](https://github.com/authup/authup/commit/168b9a2a5a32922738b872e700362f8c13800abf))
* **deps:** bump pg from 8.11.5 to 8.12.0 ([#2036](https://github.com/authup/authup/issues/2036)) ([db4f668](https://github.com/authup/authup/commit/db4f6686cc8893e75cf9bba150ffd9238fc6801d))
* **deps:** bump zod from 3.22.4 to 3.22.5 ([#1912](https://github.com/authup/authup/issues/1912)) ([366b48e](https://github.com/authup/authup/commit/366b48e952f10b98ffe4f4885bf0b03bba185884))
* **deps:** bump zod from 3.23.0 to 3.23.7 ([#1958](https://github.com/authup/authup/issues/1958)) ([0cf64ca](https://github.com/authup/authup/commit/0cf64ca8f9a63e253e32c011c050e5c45b260f88))
* **deps:** bump zod from 3.23.7 to 3.23.8 ([#1962](https://github.com/authup/authup/issues/1962)) ([25f63cb](https://github.com/authup/authup/commit/25f63cb29e9bcd1f3e5a8eb0cfdd27f95f4912fc))
* encforcing entity unique constraints on create/update operation ([a9680df](https://github.com/authup/authup/commit/a9680df90c7f24bc463051068f8afba3493c36b7))
* only log non 400/500 status code in dev and test env ([cff84e0](https://github.com/authup/authup/commit/cff84e0cc1900d827d3df5a80002851aa2a6a7f6))
* realm target in policy attribute entity ([03c5ec1](https://github.com/authup/authup/commit/03c5ec1a9b78d2ce918a0f4cac0619a26c544b0f))
* throwing error on token decoding issue ([1617abe](https://github.com/authup/authup/commit/1617abe754d0dec9ad93867ffa0271a33f7c05dd))
* throwing token error ([35663eb](https://github.com/authup/authup/commit/35663eb994ee18980298b173afb31c2983a9c91d))
* zod construct for attribute built-in policy ([2e964ec](https://github.com/authup/authup/commit/2e964ecaf859dfdf2565fc1be08c88739121b00b))

## [1.0.0-beta.17](https://github.com/authup/authup/compare/v1.0.0-beta.16...v1.0.0-beta.17) (2024-06-23)


### Features

* add client_id column to permission entity ([47d2d63](https://github.com/authup/authup/commit/47d2d636707e910cd62485e368decabda2d5467c))
* add realm_id property to policy-attribute entity ([09ff4de](https://github.com/authup/authup/commit/09ff4ded550540e2a22838c4b19711df0bc2539e))
* allow filtering permissions by built_in attribute ([2ad788a](https://github.com/authup/authup/commit/2ad788aaa53c7d9f9ab4f68351750f389cb38c8b))
* better naming for policy evaluator methods ([1801bb9](https://github.com/authup/authup/commit/1801bb940dd2893286fde3c5a1ac9b932e3fd4e5))
* enable local/global permissions & unqiueness by name + realm_id ([#1985](https://github.com/authup/authup/issues/1985)) ([56b366a](https://github.com/authup/authup/commit/56b366af26b63e41c75080800e8c8cf638f2813b))
* identity-provider-{attribute,role,permission}-mapping ([#2058](https://github.com/authup/authup/issues/2058)) ([b5c5f15](https://github.com/authup/authup/commit/b5c5f15a22242152a3a573e7cbf8a01b9a719773))
* initial policy implementation ([#2038](https://github.com/authup/authup/issues/2038)) ([deeaffc](https://github.com/authup/authup/commit/deeaffcf0b4a72d9e1d6cf99dbf70d582b98c257))
* optimized pinia based store + renamed ability manager ([f309e99](https://github.com/authup/authup/commit/f309e99c93c73e5b5a217e207e706768106f9442))
* refacotring of http controller request validation ([#2082](https://github.com/authup/authup/issues/2082)) ([6be6ff8](https://github.com/authup/authup/commit/6be6ff858db9527651f8abacabe99280ce9a2a08))
* refactored domain entities properties and controllers ([#2075](https://github.com/authup/authup/issues/2075)) ([9a237d8](https://github.com/authup/authup/commit/9a237d8fa8b8cd7eabeecb534906510d31cd28b8))
* refactored domain event publishing + fixed cache invalidation ([#1928](https://github.com/authup/authup/issues/1928)) ([53f2fba](https://github.com/authup/authup/commit/53f2fbaeeb4190a48bb920bc4595fef27a4cf2d5))
* refactored ea-repo implementation + use ea-repo for policy entity ([abd9cdb](https://github.com/authup/authup/commit/abd9cdb529e1d6ebab315abc1f2d2eae60dd7339))
* refactored service singleton usage ([#1933](https://github.com/authup/authup/issues/1933)) ([cbf2f58](https://github.com/authup/authup/commit/cbf2f5836d5f3bf4cd26ab0add44e78222d54602))
* renamed group-policy to composite-policy ([42e9702](https://github.com/authup/authup/commit/42e9702419824e459cb3311ae0766d0871a2d92a))
* reorganized code ([#1945](https://github.com/authup/authup/issues/1945)) ([f5622d3](https://github.com/authup/authup/commit/f5622d3d75c83bdbb5e89ef82ae5ce2aa56416e6))
* restrictions for role,permission-assignemnts ([#2071](https://github.com/authup/authup/issues/2071)) ([c851f76](https://github.com/authup/authup/commit/c851f76777cf0018d55f62511536b5f73a080868))


### Bug Fixes

* **deps:** bump @types/jsonwebtoken from 9.0.4 to 9.0.5 ([#1507](https://github.com/authup/authup/issues/1507)) ([598b9af](https://github.com/authup/authup/commit/598b9af61e739e74ace804941dc05f1cc79e6e14))
* **deps:** bump @types/nodemailer from 6.4.13 to 6.4.14 ([#1543](https://github.com/authup/authup/issues/1543)) ([b67c556](https://github.com/authup/authup/commit/b67c556bd5ef799d97456b67de5cfcb57ddeca1d))
* **deps:** bump better-sqlite3 from 10.0.0 to 11.0.0 ([#2030](https://github.com/authup/authup/issues/2030)) ([0b65564](https://github.com/authup/authup/commit/0b65564c53357061e3f333ed906c13092e2a4d70))
* **deps:** bump better-sqlite3 from 9.5.0 to 9.6.0 ([#1935](https://github.com/authup/authup/issues/1935)) ([e835eff](https://github.com/authup/authup/commit/e835eff9e5de0a919cbb7117d7f5ce8cdc686916))
* **deps:** bump better-sqlite3 from 9.6.0 to 10.0.0 ([#2000](https://github.com/authup/authup/issues/2000)) ([776509c](https://github.com/authup/authup/commit/776509c702854326b9a75d43699503019530d247))
* **deps:** bump mysql2 from 3.9.5 to 3.9.6 ([#1905](https://github.com/authup/authup/issues/1905)) ([5d9cbd3](https://github.com/authup/authup/commit/5d9cbd3219a32cd09284be62265b73396a5325e8))
* **deps:** bump mysql2 from 3.9.7 to 3.10.0 ([#2026](https://github.com/authup/authup/issues/2026)) ([168b9a2](https://github.com/authup/authup/commit/168b9a2a5a32922738b872e700362f8c13800abf))
* **deps:** bump pg from 8.11.5 to 8.12.0 ([#2036](https://github.com/authup/authup/issues/2036)) ([db4f668](https://github.com/authup/authup/commit/db4f6686cc8893e75cf9bba150ffd9238fc6801d))
* **deps:** bump zod from 3.22.4 to 3.22.5 ([#1912](https://github.com/authup/authup/issues/1912)) ([366b48e](https://github.com/authup/authup/commit/366b48e952f10b98ffe4f4885bf0b03bba185884))
* **deps:** bump zod from 3.23.0 to 3.23.7 ([#1958](https://github.com/authup/authup/issues/1958)) ([0cf64ca](https://github.com/authup/authup/commit/0cf64ca8f9a63e253e32c011c050e5c45b260f88))
* **deps:** bump zod from 3.23.7 to 3.23.8 ([#1962](https://github.com/authup/authup/issues/1962)) ([25f63cb](https://github.com/authup/authup/commit/25f63cb29e9bcd1f3e5a8eb0cfdd27f95f4912fc))
* encforcing entity unique constraints on create/update operation ([a9680df](https://github.com/authup/authup/commit/a9680df90c7f24bc463051068f8afba3493c36b7))
* only log non 400/500 status code in dev and test env ([cff84e0](https://github.com/authup/authup/commit/cff84e0cc1900d827d3df5a80002851aa2a6a7f6))
* realm target in policy attribute entity ([03c5ec1](https://github.com/authup/authup/commit/03c5ec1a9b78d2ce918a0f4cac0619a26c544b0f))
* throwing error on token decoding issue ([1617abe](https://github.com/authup/authup/commit/1617abe754d0dec9ad93867ffa0271a33f7c05dd))
* throwing token error ([35663eb](https://github.com/authup/authup/commit/35663eb994ee18980298b173afb31c2983a9c91d))
* zod construct for attribute built-in policy ([2e964ec](https://github.com/authup/authup/commit/2e964ecaf859dfdf2565fc1be08c88739121b00b))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/kit bumped from ^1.0.0-beta.13 to ^1.0.0-beta.17
    * @authup/core-kit bumped from ^1.0.0-beta.13 to ^1.0.0-beta.17
    * @authup/core-http-kit bumped from ^1.0.0-beta.13 to ^1.0.0-beta.17
    * @authup/server-kit bumped from ^1.0.0-beta.16 to ^1.0.0-beta.17

## [1.0.0-beta.16](https://github.com/authup/authup/compare/v1.0.0-beta.13...v1.0.0-beta.16) (2024-06-07)


### Features

* allow filtering permissions by built_in attribute ([2ad788a](https://github.com/authup/authup/commit/2ad788aaa53c7d9f9ab4f68351750f389cb38c8b))


### Bug Fixes

* **deps:** bump better-sqlite3 from 10.0.0 to 11.0.0 ([#2030](https://github.com/authup/authup/issues/2030)) ([0b65564](https://github.com/authup/authup/commit/0b65564c53357061e3f333ed906c13092e2a4d70))
* **deps:** bump better-sqlite3 from 9.6.0 to 10.0.0 ([#2000](https://github.com/authup/authup/issues/2000)) ([776509c](https://github.com/authup/authup/commit/776509c702854326b9a75d43699503019530d247))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/server-kit bumped from ^1.0.0-beta.13 to ^1.0.0-beta.16

## [1.0.0-beta.13](https://github.com/authup/authup/compare/v1.0.0-beta.12...v1.0.0-beta.13) (2024-05-13)


### Features

* enable local/global permissions & unqiueness by name + realm_id ([#1985](https://github.com/authup/authup/issues/1985)) ([56b366a](https://github.com/authup/authup/commit/56b366af26b63e41c75080800e8c8cf638f2813b))
* optimized pinia based store + renamed ability manager ([f309e99](https://github.com/authup/authup/commit/f309e99c93c73e5b5a217e207e706768106f9442))


### Bug Fixes

* encforcing entity unique constraints on create/update operation ([a9680df](https://github.com/authup/authup/commit/a9680df90c7f24bc463051068f8afba3493c36b7))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/config bumped from ^1.0.0-beta.12 to ^1.0.0-beta.13
    * @authup/kit bumped from ^1.0.0-beta.12 to ^1.0.0-beta.13
    * @authup/core-kit bumped from ^1.0.0-beta.12 to ^1.0.0-beta.13
    * @authup/core-http-kit bumped from ^1.0.0-beta.12 to ^1.0.0-beta.13
    * @authup/server-kit bumped from ^1.0.0-beta.12 to ^1.0.0-beta.13

## [1.0.0-beta.12](https://github.com/authup/authup/compare/v1.0.0-beta.11...v1.0.0-beta.12) (2024-05-10)


### Features

* refactored domain event publishing + fixed cache invalidation ([#1928](https://github.com/authup/authup/issues/1928)) ([53f2fba](https://github.com/authup/authup/commit/53f2fbaeeb4190a48bb920bc4595fef27a4cf2d5))
* refactored service singleton usage ([#1933](https://github.com/authup/authup/issues/1933)) ([cbf2f58](https://github.com/authup/authup/commit/cbf2f5836d5f3bf4cd26ab0add44e78222d54602))
* reorganized code ([#1945](https://github.com/authup/authup/issues/1945)) ([f5622d3](https://github.com/authup/authup/commit/f5622d3d75c83bdbb5e89ef82ae5ce2aa56416e6))


### Bug Fixes

* **deps:** bump @types/jsonwebtoken from 9.0.3 to 9.0.4 ([#1444](https://github.com/authup/authup/issues/1444)) ([185bee1](https://github.com/authup/authup/commit/185bee120615e5c51a9d643b9af03d73c35e56d0))
* **deps:** bump @types/jsonwebtoken from 9.0.4 to 9.0.5 ([#1507](https://github.com/authup/authup/issues/1507)) ([598b9af](https://github.com/authup/authup/commit/598b9af61e739e74ace804941dc05f1cc79e6e14))
* **deps:** bump @types/nodemailer from 6.4.13 to 6.4.14 ([#1543](https://github.com/authup/authup/issues/1543)) ([b67c556](https://github.com/authup/authup/commit/b67c556bd5ef799d97456b67de5cfcb57ddeca1d))
* **deps:** bump better-sqlite3 from 9.5.0 to 9.6.0 ([#1935](https://github.com/authup/authup/issues/1935)) ([e835eff](https://github.com/authup/authup/commit/e835eff9e5de0a919cbb7117d7f5ce8cdc686916))
* **deps:** bump mysql2 from 3.9.5 to 3.9.6 ([#1905](https://github.com/authup/authup/issues/1905)) ([5d9cbd3](https://github.com/authup/authup/commit/5d9cbd3219a32cd09284be62265b73396a5325e8))
* **deps:** bump nodemailer and @types/nodemailer ([#1448](https://github.com/authup/authup/issues/1448)) ([026830c](https://github.com/authup/authup/commit/026830c71255d400ba24584b390012cc79cd136a))
* **deps:** bump nodemailer from 6.9.5 to 6.9.6 ([#1418](https://github.com/authup/authup/issues/1418)) ([bf4eb3d](https://github.com/authup/authup/commit/bf4eb3de649e89b1585bdced3af5a81bdd3eb365))
* **deps:** bump zod from 3.22.4 to 3.22.5 ([#1912](https://github.com/authup/authup/issues/1912)) ([366b48e](https://github.com/authup/authup/commit/366b48e952f10b98ffe4f4885bf0b03bba185884))
* **deps:** bump zod from 3.23.0 to 3.23.7 ([#1958](https://github.com/authup/authup/issues/1958)) ([0cf64ca](https://github.com/authup/authup/commit/0cf64ca8f9a63e253e32c011c050e5c45b260f88))
* only log non 400/500 status code in dev and test env ([cff84e0](https://github.com/authup/authup/commit/cff84e0cc1900d827d3df5a80002851aa2a6a7f6))
* throwing error on token decoding issue ([1617abe](https://github.com/authup/authup/commit/1617abe754d0dec9ad93867ffa0271a33f7c05dd))
* throwing token error ([35663eb](https://github.com/authup/authup/commit/35663eb994ee18980298b173afb31c2983a9c91d))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/kit bumped from ^1.0.0-beta.11 to ^1.0.0-beta.12
    * @authup/core-kit bumped from ^1.0.0-beta.11 to ^1.0.0-beta.12
    * @authup/core-http-kit bumped from ^1.0.0-beta.11 to ^1.0.0-beta.12
    * @authup/server-kit bumped from ^1.0.0-beta.11 to ^1.0.0-beta.12

## [1.0.1-beta.10](https://github.com/authup/authup/compare/v1.0.0-beta.10...v1.0.1-beta.10) (2024-05-09)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/server-kit bumped from ^1.0.0-beta.10 to ^1.0.0-beta.11

## [1.0.0-beta.10](https://github.com/authup/authup/compare/v1.0.0-beta.9...v1.0.0-beta.10) (2024-05-08)


### Features

* refactored domain event publishing + fixed cache invalidation ([#1928](https://github.com/authup/authup/issues/1928)) ([53f2fba](https://github.com/authup/authup/commit/53f2fbaeeb4190a48bb920bc4595fef27a4cf2d5))
* refactored service singleton usage ([#1933](https://github.com/authup/authup/issues/1933)) ([cbf2f58](https://github.com/authup/authup/commit/cbf2f5836d5f3bf4cd26ab0add44e78222d54602))
* reorganized code ([#1945](https://github.com/authup/authup/issues/1945)) ([f5622d3](https://github.com/authup/authup/commit/f5622d3d75c83bdbb5e89ef82ae5ce2aa56416e6))


### Bug Fixes

* **deps:** bump better-sqlite3 from 9.5.0 to 9.6.0 ([#1935](https://github.com/authup/authup/issues/1935)) ([e835eff](https://github.com/authup/authup/commit/e835eff9e5de0a919cbb7117d7f5ce8cdc686916))
* **deps:** bump mysql2 from 3.9.5 to 3.9.6 ([#1905](https://github.com/authup/authup/issues/1905)) ([5d9cbd3](https://github.com/authup/authup/commit/5d9cbd3219a32cd09284be62265b73396a5325e8))
* **deps:** bump zod from 3.22.4 to 3.22.5 ([#1912](https://github.com/authup/authup/issues/1912)) ([366b48e](https://github.com/authup/authup/commit/366b48e952f10b98ffe4f4885bf0b03bba185884))
* **deps:** bump zod from 3.23.0 to 3.23.7 ([#1958](https://github.com/authup/authup/issues/1958)) ([0cf64ca](https://github.com/authup/authup/commit/0cf64ca8f9a63e253e32c011c050e5c45b260f88))
* only log non 400/500 status code in dev and test env ([cff84e0](https://github.com/authup/authup/commit/cff84e0cc1900d827d3df5a80002851aa2a6a7f6))
* throwing error on token decoding issue ([1617abe](https://github.com/authup/authup/commit/1617abe754d0dec9ad93867ffa0271a33f7c05dd))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/config bumped from ^1.0.0-beta.9 to ^1.0.1-beta.9
    * @authup/kit bumped from ^1.0.0-beta.9 to ^1.0.0-beta.10
    * @authup/core-kit bumped from ^1.0.0-beta.9 to ^1.0.0-beta.10
    * @authup/core-http-kit bumped from ^1.0.0-beta.9 to ^1.0.0-beta.10
    * @authup/server-kit bumped from ^1.0.0-beta.9 to ^1.0.0-beta.10

## [1.0.0-beta.9](https://github.com/authup/authup/compare/server-core-v1.0.0-beta.8...server-core-v1.0.0-beta.9) (2024-04-10)


### Features

* check composite unique constraints on resource creation for sqlite ([#1870](https://github.com/authup/authup/issues/1870)) ([d07fcb9](https://github.com/authup/authup/commit/d07fcb9e30cfe8429aad007adcb75bed14894eff))


### Bug Fixes

* column names for sqlite uniqueness enforcement should be based on property name ([5de8c5f](https://github.com/authup/authup/commit/5de8c5f27592e4b106dac7afda602a3c9fb43dd1))
* **deps:** bump @hapic/oauth2 from 2.4.1 to 2.4.2 ([#1835](https://github.com/authup/authup/issues/1835)) ([d870a11](https://github.com/authup/authup/commit/d870a117850b1c0ccb3fbc988e43478d1d1cb826))
* **deps:** bump @hapic/vault from 2.3.2 to 2.3.3 ([#1836](https://github.com/authup/authup/issues/1836)) ([a51ef81](https://github.com/authup/authup/commit/a51ef81ccc04175cef233f1ea3836d6a3bca1b4d))
* **deps:** bump @routup/basic from 1.3.1 to 1.3.2 ([#1865](https://github.com/authup/authup/issues/1865)) ([7c00221](https://github.com/authup/authup/commit/7c0022156a488e4f9f9bef6cf12aa6d4e042a451))
* **deps:** bump @routup/decorators from 3.3.1 to 3.3.2 ([#1873](https://github.com/authup/authup/issues/1873)) ([0fdff25](https://github.com/authup/authup/commit/0fdff25b8dcf32ea7472983ca3795425b8d64993))
* **deps:** bump @routup/swagger from 2.3.5 to 2.3.6 ([#1875](https://github.com/authup/authup/issues/1875)) ([cf13487](https://github.com/authup/authup/commit/cf134873f7c450e83b865620fdd65bc729089e78))
* **deps:** bump better-sqlite3 from 9.4.3 to 9.4.5 ([#1868](https://github.com/authup/authup/issues/1868)) ([941324f](https://github.com/authup/authup/commit/941324f9b3cc2bfde7f2af816b681b5412618cd7))
* **deps:** bump hapic from 2.5.0 to 2.5.1 ([#1834](https://github.com/authup/authup/issues/1834)) ([4f815b1](https://github.com/authup/authup/commit/4f815b1894e3fa793e6553cf04c710790ac730f1))
* **deps:** bump locter from 2.0.2 to 2.1.0 ([#1855](https://github.com/authup/authup/issues/1855)) ([3628d76](https://github.com/authup/authup/commit/3628d76c0f5e7722bb6809cd8cab7228b1509850))
* **deps:** bump mysql2 from 3.9.3 to 3.9.4 ([#1883](https://github.com/authup/authup/issues/1883)) ([c5118a7](https://github.com/authup/authup/commit/c5118a75a3ab154b3acc30fd4dca938f64091cdf))
* **deps:** bump pg from 8.11.3 to 8.11.5 ([#1856](https://github.com/authup/authup/issues/1856)) ([8cb11c7](https://github.com/authup/authup/commit/8cb11c77c6857e62dffebe30f643e97f60cfe783))
* **deps:** bump reflect-metadata from 0.2.1 to 0.2.2 ([#1841](https://github.com/authup/authup/issues/1841)) ([ee73bf7](https://github.com/authup/authup/commit/ee73bf792bd64e34474ac7c9e61df9047f96da2c))
* **deps:** bump routup from 3.2.0 to 3.3.0 ([#1847](https://github.com/authup/authup/issues/1847)) ([3f80b81](https://github.com/authup/authup/commit/3f80b8167906085a4d4ecf7002867c10215dc45f))
* **deps:** bump smob from 1.4.1 to 1.5.0 ([#1843](https://github.com/authup/authup/issues/1843)) ([4741a8a](https://github.com/authup/authup/commit/4741a8a93ea069fe4fcb7ab897d789414e372d69))
* **deps:** bump typeorm-extension from 3.5.0 to 3.5.1 ([#1884](https://github.com/authup/authup/issues/1884)) ([f349c80](https://github.com/authup/authup/commit/f349c80dbd6d3b143041407d3c51c174470ac3cb))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/config bumped from ^1.0.0-beta.8 to ^1.0.0-beta.9
    * @authup/core bumped from ^1.0.0-beta.8 to ^1.0.0-beta.9
    * @authup/server-kit bumped from ^1.0.0-beta.8 to ^1.0.0-beta.9

## [1.0.0-beta.8](https://github.com/authup/authup/compare/server-core-v1.0.0-beta.7...server-core-v1.0.0-beta.8) (2024-03-26)


### Features

* use mysql2 driver package to support mysql v8 ([#1831](https://github.com/authup/authup/issues/1831)) ([d8fd28b](https://github.com/authup/authup/commit/d8fd28b9302bbf77ece1fb2837e2ada9510721cf))


### Bug Fixes

* **deps:** bump winston from 3.12.0 to 3.13.0 ([#1833](https://github.com/authup/authup/issues/1833)) ([7c9766c](https://github.com/authup/authup/commit/7c9766cef39343dff6276774166fef512333b62f))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/config bumped from ^1.0.0-beta.7 to ^1.0.0-beta.8
    * @authup/core bumped from ^1.0.0-beta.7 to ^1.0.0-beta.8
    * @authup/server-kit bumped from ^1.0.0-beta.7 to ^1.0.0-beta.8

## [1.0.0-beta.7](https://github.com/authup/authup/compare/server-core-v1.0.0-beta.6...server-core-v1.0.0-beta.7) (2024-03-06)


### Features

* bind default role to robot instead of individual permissions ([#1781](https://github.com/authup/authup/issues/1781)) ([bcc51d2](https://github.com/authup/authup/commit/bcc51d241a38541a2dcd1c83f9f149b37fde44d9))
* use rust bindings to speed up bcrypt and jsonwebtokens ([#1784](https://github.com/authup/authup/issues/1784)) ([3a1fcf3](https://github.com/authup/authup/commit/3a1fcf3705acce2564e4d3692e3161c6f1c5021d))


### Bug Fixes

* **deps:** bump winston from 3.11.0 to 3.12.0 ([#1794](https://github.com/authup/authup/issues/1794)) ([ab2a496](https://github.com/authup/authup/commit/ab2a4966577a662a68aa7caff813bb16e8c46301))
* maxAge assignment of refresh- & access-token ([5f112a0](https://github.com/authup/authup/commit/5f112a001f484cc81b2af9ccc928791829777efd))
* minor cleanup for jwt sign/verify & remove unnecessary dependencies ([8ca8600](https://github.com/authup/authup/commit/8ca8600b9ebf635b6cacd30ce246a640ed507c25))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/config bumped from ^1.0.0-beta.6 to ^1.0.0-beta.7
    * @authup/core bumped from ^1.0.0-beta.6 to ^1.0.0-beta.7
    * @authup/server-kit bumped from ^1.0.0-beta.6 to ^1.0.0-beta.7

## [1.0.0-beta.6](https://github.com/authup/authup/compare/server-core-v1.0.0-beta.5...server-core-v1.0.0-beta.6) (2024-02-28)


### Bug Fixes

* paring of server core options ([ac5709f](https://github.com/authup/authup/commit/ac5709ffa867db28b4fdea0ebd0aef5d8a55c9f9))
* robot integrity http handler ([ba5e08e](https://github.com/authup/authup/commit/ba5e08e5aa725760b37033f2fdac0bf97ddcef5a))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/config bumped from ^1.0.0-beta.5 to ^1.0.0-beta.6
    * @authup/core bumped from ^1.0.0-beta.5 to ^1.0.0-beta.6
    * @authup/server-kit bumped from ^1.0.0-beta.5 to ^1.0.0-beta.6

## [1.0.0-beta.5](https://github.com/authup/authup/compare/server-core-v1.0.0-beta.4...server-core-v1.0.0-beta.5) (2024-02-26)


### Features

* allow {client,robot,user}-authentication via id or name ([2c06e42](https://github.com/authup/authup/commit/2c06e42c0b835e135af3c285ad4ac5f8a34a6421))
* better & consistent naming for configuration options ([#1773](https://github.com/authup/authup/issues/1773)) ([a4f966e](https://github.com/authup/authup/commit/a4f966e223181966b6bf3f63edd34d864ff5d29d))
* configurable name of default robot account ([#1771](https://github.com/authup/authup/issues/1771)) ([4ec7cdc](https://github.com/authup/authup/commit/4ec7cdc23a5deb5f6019558f592909e60a1fd95d))
* guarantee hashed robot vault secret is equal to db secret ([#1767](https://github.com/authup/authup/issues/1767)) ([9928256](https://github.com/authup/authup/commit/99282569585632659161eb2e1053e068f19129cd))
* manage {user,robot,client}-basic-auth by configuration ([#1768](https://github.com/authup/authup/issues/1768)) ([2b66063](https://github.com/authup/authup/commit/2b66063ba24ef33dcfe6470801de1413c2f2aa04))
* remove permission name regex restriction ([#1754](https://github.com/authup/authup/issues/1754)) ([c81a249](https://github.com/authup/authup/commit/c81a2499fe48cdbe258cac89d6084cb777ac27fc))
* simplified and enhanced ability-manager ([#1758](https://github.com/authup/authup/issues/1758)) ([641be51](https://github.com/authup/authup/commit/641be51163afedb296301f16e2ee127121e46796))


### Bug Fixes

* client repository naming ([d213faa](https://github.com/authup/authup/commit/d213faaf6bee4b01ff36d149ad1b58f43c87e15d))
* **deps:** bump better-sqlite3 from 9.4.1 to 9.4.3 ([#1760](https://github.com/authup/authup/issues/1760)) ([fdfd877](https://github.com/authup/authup/commit/fdfd877364d7f86223f44504fb177b44769abc25))
* **deps:** bump dotenv from 16.4.4 to 16.4.5 ([#1750](https://github.com/authup/authup/issues/1750)) ([e19c93d](https://github.com/authup/authup/commit/e19c93da9757f9bdc9f3b93706545f5906c55271))
* keys in build config fn ([b8deb00](https://github.com/authup/authup/commit/b8deb0017b3b94c8bcf81402b60e077c5622c2ce))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/config bumped from ^1.0.0-beta.4 to ^1.0.0-beta.5
    * @authup/core bumped from ^1.0.0-beta.4 to ^1.0.0-beta.5
    * @authup/server-kit bumped from ^1.0.0-beta.4 to ^1.0.0-beta.5

## [1.0.0-beta.4](https://github.com/authup/authup/compare/server-core-v1.0.0-beta.3...server-core-v1.0.0-beta.4) (2024-02-19)


### Features

* enable condition validation for permission-relation entities ([#1733](https://github.com/authup/authup/issues/1733)) ([bb96e9a](https://github.com/authup/authup/commit/bb96e9aa10d825191b79e5971701ba8135acba55))
* ldap identity provider ([#1721](https://github.com/authup/authup/issues/1721)) ([3cf6858](https://github.com/authup/authup/commit/3cf68587b8ed44c3dbbf745fcbec6166e615f85b))
* ldap identity-provider {user,role}-filter attribute ([#1743](https://github.com/authup/authup/issues/1743)) ([f36f70e](https://github.com/authup/authup/commit/f36f70e67fddbe7c37c8dff82075598757e39599))
* serialize/deserialize {user,role,identity-provider}-attribute values ([#1731](https://github.com/authup/authup/issues/1731)) ([2283cca](https://github.com/authup/authup/commit/2283cca200ced41305f430c6a73e954dfd89bbf5))
* store email of identity-provider flow & optimized account creation ([df97c1a](https://github.com/authup/authup/commit/df97c1ad4cb0502bfbf16cdad34edc833ca522c7))
* use envix for environment variable interaction ([8d5a8fc](https://github.com/authup/authup/commit/8d5a8fc261cd34caea2a9d42222118cc54cef55f))


### Bug Fixes

* **deps:** bump @routup/swagger from 2.3.4 to 2.3.5 ([#1745](https://github.com/authup/authup/issues/1745)) ([0c8b7ab](https://github.com/authup/authup/commit/0c8b7ab35fd94f922d846539477cce5a3732c0b2))
* **deps:** bump better-sqlite3 from 9.3.0 to 9.4.1 ([#1717](https://github.com/authup/authup/issues/1717)) ([6c587cc](https://github.com/authup/authup/commit/6c587cc31ad8c8476b3612891ed850d56202bbdc))
* **deps:** bump dotenv from 16.4.1 to 16.4.4 ([#1728](https://github.com/authup/authup/issues/1728)) ([0952c01](https://github.com/authup/authup/commit/0952c013e5b26efece6f59974a5e584f64f97032))
* **deps:** bump envix from 1.2.0 to 1.3.0 ([#1714](https://github.com/authup/authup/issues/1714)) ([c922704](https://github.com/authup/authup/commit/c9227042f021ac062fa7eeb36030d5aa9eda40ec))
* **deps:** bump envix from 1.3.0 to 1.5.0 ([#1718](https://github.com/authup/authup/issues/1718)) ([68158fe](https://github.com/authup/authup/commit/68158fe5d41cc710da780b7d558d6990e88e8936))
* **deps:** bump typeorm-extension from 3.4.0 to 3.5.0 ([#1724](https://github.com/authup/authup/issues/1724)) ([b95f0bc](https://github.com/authup/authup/commit/b95f0bcb1261f444429919f0108afced24551a51))
* ldap identity-provider login flow + added idp ldap test suite ([bc78964](https://github.com/authup/authup/commit/bc7896472d4840a9197ef716ead1c4344c2f1679))
* remove env.ts~ ([e2d68df](https://github.com/authup/authup/commit/e2d68dfee5238f6a9311ad6adab8d0796fd42960))
* stricter implementation of ldap resolveDn fn ([135e66b](https://github.com/authup/authup/commit/135e66b6fecbbd312f23b9e337c95e7d60c1b169))
* use read-int instead of read-number ([cb01c5e](https://github.com/authup/authup/commit/cb01c5e1fe59008fcd792f04ce581ec10254538d))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/config bumped from ^1.0.0-beta.3 to ^1.0.0-beta.4
    * @authup/core bumped from ^1.0.0-beta.3 to ^1.0.0-beta.4
    * @authup/server-kit bumped from ^1.0.0-beta.3 to ^1.0.0-beta.4

## [1.0.0-beta.3](https://github.com/authup/authup/compare/server-core-v1.0.0-beta.2...server-core-v1.0.0-beta.3) (2024-02-06)


### Bug Fixes

* bump locter to v2 & reset lock file ([d129f14](https://github.com/authup/authup/commit/d129f14fcfbd4e20b07d15dd87691452f0941842))
* **deps:** bump @routup/swagger from 2.3.3 to 2.3.4 ([#1675](https://github.com/authup/authup/issues/1675)) ([5fb5373](https://github.com/authup/authup/commit/5fb537330b8113622b50989cdc736cead9841644))
* **deps:** bump better-sqlite3 from 9.2.2 to 9.3.0 ([#1662](https://github.com/authup/authup/issues/1662)) ([a1e8763](https://github.com/authup/authup/commit/a1e876332081e36b0b16fe7859cec2ba3463c7ab))
* **deps:** bump dotenv from 16.3.1 to 16.4.1 ([#1678](https://github.com/authup/authup/issues/1678)) ([ba5421c](https://github.com/authup/authup/commit/ba5421c0226ead1660fbe70e7d1c1a642b5892bd))
* **deps:** bump typeorm from 0.3.19 to 0.3.20 ([#1677](https://github.com/authup/authup/issues/1677)) ([e929396](https://github.com/authup/authup/commit/e929396712c0618353aff39cae3043ab9f0e585b))
* **deps:** bump typeorm-extension from 3.3.0 to 3.4.0 ([#1674](https://github.com/authup/authup/issues/1674)) ([87ca11b](https://github.com/authup/authup/commit/87ca11b0dbd5fa474cda0a61efaff60f30aec047))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/config bumped from ^1.0.0-beta.2 to ^1.0.0-beta.3
    * @authup/core bumped from ^1.0.0-beta.2 to ^1.0.0-beta.3
    * @authup/server-kit bumped from ^1.0.0-beta.2 to ^1.0.0-beta.3

## [1.0.0-beta.2](https://github.com/authup/authup/compare/server-core-v1.0.0-beta.1...server-core-v1.0.0-beta.2) (2024-01-14)


### Bug Fixes

* **deps:** bump @routup/basic from 1.3.0 to 1.3.1 ([#1636](https://github.com/authup/authup/issues/1636)) ([0e3acb1](https://github.com/authup/authup/commit/0e3acb146a984e795e63c32149862a0de14af2eb))
* **deps:** bump @routup/decorators from 3.3.0 to 3.3.1 ([#1637](https://github.com/authup/authup/issues/1637)) ([4ee0314](https://github.com/authup/authup/commit/4ee031486e156b1def4e8dd887ce502552505f94))
* **deps:** bump @routup/swagger from 2.3.1 to 2.3.2 ([#1635](https://github.com/authup/authup/issues/1635)) ([f889e38](https://github.com/authup/authup/commit/f889e3869b3cd8ddfa6c7329339de42a91d170d1))
* **deps:** bump @routup/swagger from 2.3.2 to 2.3.3 ([#1644](https://github.com/authup/authup/issues/1644)) ([c3dfa71](https://github.com/authup/authup/commit/c3dfa71509677b2dc368a721de311be7061ebe18))
* **deps:** bump locter from 1.2.3 to 1.3.0 ([#1632](https://github.com/authup/authup/issues/1632)) ([6c1ced2](https://github.com/authup/authup/commit/6c1ced2a309a3719970a837c07459511a9084e48))
* **deps:** bump typeorm-extension from 3.2.0 to 3.3.0 ([#1642](https://github.com/authup/authup/issues/1642)) ([55ee6a5](https://github.com/authup/authup/commit/55ee6a5cd62f890ffdb294ec38dfc75c36ec5a64))
* setting publicURL to swagger http middleware ([d5eabbd](https://github.com/authup/authup/commit/d5eabbd2c0fbf020ed0dd7c698e7be59f395feff))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/config bumped from ^1.0.0-beta.1 to ^1.0.0-beta.2
    * @authup/core bumped from ^1.0.0-beta.1 to ^1.0.0-beta.2
    * @authup/server-kit bumped from ^1.0.0-beta.1 to ^1.0.0-beta.2

## [1.0.0-beta.1](https://github.com/authup/authup/compare/server-core-v1.0.0-beta.0...server-core-v1.0.0-beta.1) (2024-01-09)


### Bug Fixes

* **deps:** bump @hapic/oauth2 from 2.4.0 to 2.4.1 ([#1628](https://github.com/authup/authup/issues/1628)) ([e963096](https://github.com/authup/authup/commit/e963096552ff0fca2e9685d6d7712d0d6f5202a7))
* **deps:** bump @hapic/vault from 2.3.1 to 2.3.2 ([#1629](https://github.com/authup/authup/issues/1629)) ([d9d3c25](https://github.com/authup/authup/commit/d9d3c25e46df759a34dbd393f01e0a84e8dfc9b9))
* **deps:** bump hapic from 2.4.0 to 2.5.0 ([#1627](https://github.com/authup/authup/issues/1627)) ([4adea8e](https://github.com/authup/authup/commit/4adea8e84bb0188cac35be82bca77379f32db7cd))
* remove proxy sub-module ([d52cd63](https://github.com/authup/authup/commit/d52cd63864ab32a3035ba803487de413ccad3df7))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/config bumped from ^1.0.0-beta.0 to ^1.0.0-beta.1
    * @authup/core bumped from ^1.0.0-beta.0 to ^1.0.0-beta.1
    * @authup/server-kit bumped from ^1.0.0-beta.0 to ^1.0.0-beta.1

## [1.0.0-beta.0](https://github.com/authup/authup/compare/server-core-v0.45.10...server-core-v1.0.0-beta.0) (2024-01-05)


### Miscellaneous Chores

* **server-core:** Synchronize main versions


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/config bumped from ^0.0.0 to ^1.0.0-beta.0
    * @authup/core bumped from ^0.45.10 to ^1.0.0-beta.0
    * @authup/server-kit bumped from ^0.45.10 to ^1.0.0-beta.0

## 0.45.10

### Patch Changes

- [`ecf8797f`](https://github.com/authup/authup/commit/ecf8797fcacff6a560564fb9d01561c04b56cc63) Thanks [@tada5hi](https://github.com/tada5hi)! - fix throwing error

- Updated dependencies [[`ecf8797f`](https://github.com/authup/authup/commit/ecf8797fcacff6a560564fb9d01561c04b56cc63)]:
  - @authup/core@0.45.10
  - @authup/server-core@0.45.10

## 0.45.9

### Patch Changes

- [`f0b015a0`](https://github.com/authup/authup/commit/f0b015a07c960610031412368f83fc07ba4dde40) Thanks [@tada5hi](https://github.com/tada5hi)! - patch ecosystem

- Updated dependencies [[`f0b015a0`](https://github.com/authup/authup/commit/f0b015a07c960610031412368f83fc07ba4dde40)]:
  - @authup/core@0.45.9
  - @authup/server-core@0.45.9

## 0.45.8

### Patch Changes

- [`63b4414e`](https://github.com/authup/authup/commit/63b4414eed4442a40dd25aab7c0dd69d0bd46f26) Thanks [@tada5hi](https://github.com/tada5hi)! - fix docker build

- Updated dependencies [[`63b4414e`](https://github.com/authup/authup/commit/63b4414eed4442a40dd25aab7c0dd69d0bd46f26)]:
  - @authup/core@0.45.8
  - @authup/server-core@0.45.8

## 0.45.7

### Patch Changes

- [`7faa3d10`](https://github.com/authup/authup/commit/7faa3d10dc0a048a84792d6d0d7a2dc717f13e1b) Thanks [@tada5hi](https://github.com/tada5hi)! - next patch release

- Updated dependencies [[`7faa3d10`](https://github.com/authup/authup/commit/7faa3d10dc0a048a84792d6d0d7a2dc717f13e1b)]:
  - @authup/core@0.45.7
  - @authup/server-core@0.45.7

## 0.45.6

### Patch Changes

- [`9b94d2be`](https://github.com/authup/authup/commit/9b94d2be82498faa4e28d63450d8e8c1beda5d37) Thanks [@tada5hi](https://github.com/tada5hi)! - force docker publish to docker.io

- Updated dependencies [[`9b94d2be`](https://github.com/authup/authup/commit/9b94d2be82498faa4e28d63450d8e8c1beda5d37)]:
  - @authup/core@0.45.6
  - @authup/server-core@0.45.6

## 0.45.5

### Patch Changes

- [`3f5d3d72`](https://github.com/authup/authup/commit/3f5d3d728576a51ec96fac740a2738451d2d2cd1) Thanks [@tada5hi](https://github.com/tada5hi)! - release docker

- Updated dependencies [[`3f5d3d72`](https://github.com/authup/authup/commit/3f5d3d728576a51ec96fac740a2738451d2d2cd1)]:
  - @authup/core@0.45.5
  - @authup/server-core@0.45.5

## 0.45.4

### Patch Changes

- [`622729b0`](https://github.com/authup/authup/commit/622729b086d0a833b4e18bcb0ce9c046ebe0d1d8) Thanks [@tada5hi](https://github.com/tada5hi)! - force docker release

- Updated dependencies [[`622729b0`](https://github.com/authup/authup/commit/622729b086d0a833b4e18bcb0ce9c046ebe0d1d8)]:
  - @authup/core@0.45.4
  - @authup/server-core@0.45.4

## 0.45.3

### Patch Changes

- [`05849783`](https://github.com/authup/authup/commit/058497834a176c5efa4412408fda5de144a3bc61) Thanks [@tada5hi](https://github.com/tada5hi)! - trigger release workflow

- Updated dependencies [[`05849783`](https://github.com/authup/authup/commit/058497834a176c5efa4412408fda5de144a3bc61)]:
  - @authup/core@0.45.3
  - @authup/server-core@0.45.3

## 0.45.2

### Patch Changes

- [`c4f56913`](https://github.com/authup/authup/commit/c4f56913ceb64100ec86f443d1eceddb4adc0d1c) Thanks [@tada5hi](https://github.com/tada5hi)! - bump to next patch version

- Updated dependencies [[`c4f56913`](https://github.com/authup/authup/commit/c4f56913ceb64100ec86f443d1eceddb4adc0d1c)]:
  - @authup/core@0.45.2
  - @authup/server-core@0.45.2

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [0.45.0](https://github.com/authup/authup/compare/v0.44.0...v0.45.0) (2023-10-23)

### Bug Fixes

- **deps:** bump better-sqlite3 from 8.7.0 to 9.0.0 ([#1422](https://github.com/authup/authup/issues/1422)) ([ad64135](https://github.com/authup/authup/commit/ad64135aadfb4c08166de5aac75dfd4f34a5fc6f))
- **deps:** bump typeorm-extension from 3.0.2 to 3.1.0 ([#1447](https://github.com/authup/authup/issues/1447)) ([1325522](https://github.com/authup/authup/commit/13255222e9859362977e31f7abc29ec25df7acc2))
- **deps:** bump winston from 3.10.0 to 3.11.0 ([#1420](https://github.com/authup/authup/issues/1420)) ([834e4f1](https://github.com/authup/authup/commit/834e4f19601ea5aa918378aeb8371c5f54e1f556))

### Features

- bump routup and plugins ([d44c33e](https://github.com/authup/authup/commit/d44c33e8cebd6bed0f5414774aa02e632a327e73))

# [0.44.0](https://github.com/authup/authup/compare/v0.42.0...v0.44.0) (2023-10-07)

### Bug Fixes

- error status code comparision range ([9013350](https://github.com/authup/authup/commit/9013350e8dd04d6bb9ce57c1a5ca96d42f317059))
- exposing client errors via API ([00098fb](https://github.com/authup/authup/commit/00098fb0971247f2748b928942d0aa169190e7b9))

# [0.43.0](https://github.com/authup/authup/compare/v0.42.0...v0.43.0) (2023-10-05)

**Note:** Version bump only for package @authup/server-api

# [0.42.0](https://github.com/authup/authup/compare/v0.41.0...v0.42.0) (2023-10-05)

### Bug Fixes

- **deps:** bump better-sqlite3 from 8.6.0 to 8.7.0 ([#1403](https://github.com/authup/authup/issues/1403)) ([477802e](https://github.com/authup/authup/commit/477802e7a1463ffee0b5183ccae390e30d446f3e))
- **deps:** bump routup to v2.0 ([aff4988](https://github.com/authup/authup/commit/aff49883ff3ee0c728a34f5ecf9fc6b7d1cbef64))
- **deps:** bump typeorm-extension from 3.0.1 to 3.0.2 ([#1367](https://github.com/authup/authup/issues/1367)) ([02f8743](https://github.com/authup/authup/commit/02f8743ebde1b6db07150fb7b2ca56c55540aaa4))
- **deps:** bump zod from 3.22.2 to 3.22.3 ([#1386](https://github.com/authup/authup/issues/1386)) ([1663dc8](https://github.com/authup/authup/commit/1663dc845aa8235db9f73aaa9c5dd1324da87f03))
- **deps:** bump zod from 3.22.3 to 3.22.4 ([#1404](https://github.com/authup/authup/issues/1404)) ([abcedb9](https://github.com/authup/authup/commit/abcedb929cff68c3c6105b023563fd30d7c4119d))

### Features

- bump routup to v3.0 ([f46f066](https://github.com/authup/authup/commit/f46f0661923a64b392fd62a845a5bab9a2f0891c))

# [0.41.0](https://github.com/authup/authup/compare/v0.40.3...v0.41.0) (2023-09-01)

### Bug Fixes

- allways set migrations folder for datasource options ([e49199c](https://github.com/authup/authup/commit/e49199c9f996bfb8e72a73809837d2e8eb23cf17))
- data-source options migration path ([582f8c6](https://github.com/authup/authup/commit/582f8c62e379b7ce0097ab4a857722c012746c85))
- **deps:** bump @ebec/http from 1.1.0 to 1.1.1 ([#1343](https://github.com/authup/authup/issues/1343)) ([2e92c03](https://github.com/authup/authup/commit/2e92c03836b087e3a4499951f5e6f1032f5bb113))
- **deps:** bump better-sqlite3 from 8.5.1 to 8.5.2 ([#1352](https://github.com/authup/authup/issues/1352)) ([1216567](https://github.com/authup/authup/commit/121656768c349141466e78066048bc55d10124cc))
- **deps:** bump hapic to v2.3.0 ([23d59bd](https://github.com/authup/authup/commit/23d59bd02f09ffbdfbae7534914b7004894b1b52))
- **deps:** bump zod from 3.22.1 to 3.22.2 ([#1346](https://github.com/authup/authup/issues/1346)) ([584e804](https://github.com/authup/authup/commit/584e804fb2f6ac4288297ccf2814abff82dce328))

## [0.40.2](https://github.com/authup/authup/compare/v0.40.1...v0.40.2) (2023-08-20)

### Bug Fixes

- **deps:** bump better-sqlite3 from 8.5.0 to 8.5.1 ([#1318](https://github.com/authup/authup/issues/1318)) ([f70d222](https://github.com/authup/authup/commit/f70d22243a405c6417cc0f6b0f6808b9e852a2c7))
- **deps:** bump pg from 8.11.2 to 8.11.3 ([#1321](https://github.com/authup/authup/issues/1321)) ([8907b24](https://github.com/authup/authup/commit/8907b24609478fa5bdc063f78bbc3bff5dd050ea))

## [0.40.1](https://github.com/authup/authup/compare/v0.40.0...v0.40.1) (2023-08-16)

### Bug Fixes

- **deps:** bump pg from 8.11.1 to 8.11.2 ([#1315](https://github.com/authup/authup/issues/1315)) ([7120c9c](https://github.com/authup/authup/commit/7120c9c3ed3157ce5466ab1e24aa4ecb101baa53))
- **deps:** bump typeorm-extension from 3.0.0 to 3.0.1 ([#1309](https://github.com/authup/authup/issues/1309)) ([f188501](https://github.com/authup/authup/commit/f188501116f6312e60dbb96167cb6f257461b54f))
- **deps:** bump zod from 3.21.4 to 3.22.1 ([#1312](https://github.com/authup/authup/issues/1312)) ([976bdf5](https://github.com/authup/authup/commit/976bdf54059da4d47d10eab2402ac5abced77f84))

# [0.40.0](https://github.com/authup/authup/compare/v0.39.1...v0.40.0) (2023-08-15)

### Bug Fixes

- **deps:** bump locter from 1.2.0 to 1.2.1 ([#1283](https://github.com/authup/authup/issues/1283)) ([c490e3e](https://github.com/authup/authup/commit/c490e3e7bc3292dfaf88a39508ef5a3dc21654ce))
- **deps:** bump typeorm-extension to v3 ([8bf3d9a](https://github.com/authup/authup/commit/8bf3d9a6ba9fc79c5e9cffca08b336603d82dc73))

### Features

- simplified entity assign actions ([c22ab45](https://github.com/authup/authup/commit/c22ab4528b1df0e81500bfdc59ab6bcf08517a08))

## [0.39.1](https://github.com/authup/authup/compare/v0.39.0...v0.39.1) (2023-07-22)

### Bug Fixes

- **deps:** bump better-sqlite3 from 8.4.0 to 8.5.0 ([#1275](https://github.com/authup/authup/issues/1275)) ([f7ea369](https://github.com/authup/authup/commit/f7ea36936dd4058a2761cffa024d182c07f4e7ce))
- **deps:** bump locter from 1.1.2 to 1.2.0 ([#1274](https://github.com/authup/authup/issues/1274)) ([e17da05](https://github.com/authup/authup/commit/e17da057d7c612654ddc7c333f0a8daec0a2d488))
- **deps:** bump routup from 1.0.1 to 1.0.2 ([#1270](https://github.com/authup/authup/issues/1270)) ([ddc541b](https://github.com/authup/authup/commit/ddc541b8196719cfb39fb3c60d99f185569d22e6))
- **deps:** bump typeorm-extension to v3.0.0-alpha.8 ([f77c239](https://github.com/authup/authup/commit/f77c239424ce41193c0099d9733aec32480273bb))
- migration location for non lazy execution ([4663b58](https://github.com/authup/authup/commit/4663b584c682daf38606b350a8970d86cabe8cb1))

# [0.39.0](https://github.com/authup/authup/compare/v0.38.0...v0.39.0) (2023-07-18)

### Bug Fixes

- **deps:** bump winston from 3.9.0 to 3.10.0 ([#1252](https://github.com/authup/authup/issues/1252)) ([865d44d](https://github.com/authup/authup/commit/865d44deaebb66f9357f4f5ca1b3dca247bba1dd))
- oauth2 github identity-provider workflow ([f6843e2](https://github.com/authup/authup/commit/f6843e2957224f87ff8cd2dc44a94623afc84016))
- only require identity-provider protocol or protocol-config ([5caacf4](https://github.com/authup/authup/commit/5caacf4abcefe701805bf22f5b36d5488fe5c9ce))
- rename identity-provider protocol_config column to preset ([bf4020e](https://github.com/authup/authup/commit/bf4020e7033de7584fb3f27a4b58452afd8a6eeb))
- rename realm column drop_able to built_in ([dd93239](https://github.com/authup/authup/commit/dd932393ba7391b9b0196dc3bbb63718a1f89ec0))

### Features

- implemented (social)login flow for identity provider authorization & redirect ([8db22c9](https://github.com/authup/authup/commit/8db22c9ef7adb29487c3bb6068ed34c53a7670b9))
- implemented entity-manager + created domain entity components ([391969d](https://github.com/authup/authup/commit/391969d4c4ba0abd325a2fbc032da4eef0eab66c))
- initial social login provider configuration ([5a17ebf](https://github.com/authup/authup/commit/5a17ebf24e6fb4339f8ba96f95924ab3a4e944ab))
- split identity-provider form fields + additional utitlity components ([a50a695](https://github.com/authup/authup/commit/a50a695614f8261083776e1d0d34418dba2ceeec))
- updated migration files for mysql,postgres & sqlite3 ([af6fa0f](https://github.com/authup/authup/commit/af6fa0f54e4e4c1271fd4b30bc522d349786dbbc))

# [0.38.0](https://github.com/authup/authup/compare/v0.37.1...v0.38.0) (2023-06-29)

### Bug Fixes

- **deps:** bump dotenv from 16.1.4 to 16.3.1 ([#1185](https://github.com/authup/authup/issues/1185)) ([9e79d23](https://github.com/authup/authup/commit/9e79d23c9205e9194d779fecf6b220de79d629af))
- **deps:** bump pg from 8.11.0 to 8.11.1 ([#1218](https://github.com/authup/authup/issues/1218)) ([eaec72b](https://github.com/authup/authup/commit/eaec72b4c859b17d62b4965c8aed484dd2272785))
- **deps:** bump typeorm from 0.3.16 to 0.3.17 ([#1188](https://github.com/authup/authup/issues/1188)) ([e645a97](https://github.com/authup/authup/commit/e645a97ec98466316ae20f873697653ab43a98ae))
- extended status endpoint information ([b889f68](https://github.com/authup/authup/commit/b889f688d8d9a92c950c8b167bc752ea7c807d37))

## [0.37.1](https://github.com/authup/authup/compare/v0.37.0...v0.37.1) (2023-06-14)

### Bug Fixes

- bump hapic to v2.x ([2dd66ed](https://github.com/authup/authup/commit/2dd66ed87e89338be682a93bec4fe12ca86be712))
- bump vue-layout dependencies + rename validation create fn ([ea0c679](https://github.com/authup/authup/commit/ea0c679207cd0d3cd6503d80779a825fdb6091d5))
- **deps:** bump dotenv from 16.1.1 to 16.1.3 ([#1151](https://github.com/authup/authup/issues/1151)) ([a96cb80](https://github.com/authup/authup/commit/a96cb80a81abd3caf3a67131afcdabc45419dd36))
- **deps:** bump dotenv from 16.1.3 to 16.1.4 ([#1157](https://github.com/authup/authup/issues/1157)) ([1a91140](https://github.com/authup/authup/commit/1a91140f1779555d53d74b2a412fef9e9ade9179))

# [0.37.0](https://github.com/authup/authup/compare/v0.36.0...v0.37.0) (2023-05-31)

### Bug Fixes

- **deps:** bump @ebec/http from 1.0.0 to 1.1.0 ([#1148](https://github.com/authup/authup/issues/1148)) ([9f3de59](https://github.com/authup/authup/commit/9f3de59114efc3cb8bb37d9de5de71f3b24843bd))
- **deps:** bump dotenv from 16.0.3 to 16.1.1 ([#1142](https://github.com/authup/authup/issues/1142)) ([d68c905](https://github.com/authup/authup/commit/d68c905d95570b08699c7c53446cd09af641b704))
- **deps:** bump locter from 1.1.0 to 1.1.2 ([#1149](https://github.com/authup/authup/issues/1149)) ([74628fe](https://github.com/authup/authup/commit/74628fe7566e9789f46ac9f2ff2959fa51ce1b55))
- **deps:** bump routup to v1.0.1 ([17bfa57](https://github.com/authup/authup/commit/17bfa57fb4a1004238a9b28ebfd7df98876da7b8))
- **deps:** bump smob to v1.4.0 ([8eefa83](https://github.com/authup/authup/commit/8eefa83a55271ad139dde2e0ccbacc8c937e6a4e))
- **deps:** bump typeorm-extension from 2.8.0 to 2.8.1 ([#1143](https://github.com/authup/authup/issues/1143)) ([27c9779](https://github.com/authup/authup/commit/27c97793ad21f0251aafd3ac9795cac8873a611d))

# [0.36.0](https://github.com/authup/authup/compare/v0.35.0...v0.36.0) (2023-05-27)

### Bug Fixes

- **deps:** bump winston from 3.8.2 to 3.9.0 ([#1132](https://github.com/authup/authup/issues/1132)) ([c08fa7e](https://github.com/authup/authup/commit/c08fa7ec8c9a2e0b5655e0a51b72ec2dcf667b17))
- dont't log requests to root api path ([164ae82](https://github.com/authup/authup/commit/164ae824cb393a0afd97ea70a6d131ced5e3729d))

### Features

- cleanup and relocate auth store + set token max age for oauth2 grant types ([13643fd](https://github.com/authup/authup/commit/13643fd76e8c471f8d90b555c386041a34bcb2ff))
- refactor and optimized client response error token hook ([fae52c8](https://github.com/authup/authup/commit/fae52c8cfcc0aa563d6edd0702f3438ab76e6e5a))

# [0.35.0](https://github.com/authup/authup/compare/v0.34.0...v0.35.0) (2023-05-25)

### Features

- add callback handler for token creator ([515bdee](https://github.com/authup/authup/commit/515bdee793de15a8bbe8ad97a1f1db483984383a))

# [0.34.0](https://github.com/authup/authup/compare/v0.33.0...v0.34.0) (2023-05-24)

### Bug Fixes

- better token error handling + token error verification ([e323e83](https://github.com/authup/authup/commit/e323e834b2f4f695fd9b0c8dc1629d6a4b265ebe))
- **deps:** bump better-sqlite3 from 8.3.0 to 8.4.0 ([#1116](https://github.com/authup/authup/issues/1116)) ([42d832f](https://github.com/authup/authup/commit/42d832f7424a2ae870ddaa0be7881a356cb0716b))
- **deps:** bump pg from 8.10.0 to 8.11.0 ([#1098](https://github.com/authup/authup/issues/1098)) ([f82a76c](https://github.com/authup/authup/commit/f82a76c8b47bacfc77845032fea1fa5dc237a992))
- **deps:** bump routup to v1.0.0 ([b3e1686](https://github.com/authup/authup/commit/b3e1686041d14ea852d8f7d5c3df6e44d25bd7d4))
- **deps:** bump routup to v1.0.0-alpha ([c6a3d11](https://github.com/authup/authup/commit/c6a3d11fae1c1af1c88b4214caa54a898772c51f))
- **deps:** bump smob from 1.0.0 to 1.1.1 ([#1122](https://github.com/authup/authup/issues/1122)) ([0dc6667](https://github.com/authup/authup/commit/0dc66679c7b65c37f2eec5793727d00b0c35c013))
- **deps:** bump typeorm from 0.3.15 to 0.3.16 ([#1088](https://github.com/authup/authup/issues/1088)) ([a7fc5a8](https://github.com/authup/authup/commit/a7fc5a86b615bd62fdea073ca1854695d9a568d9))
- **deps:** bump typeorm-extension from 2.7.0 to 2.8.0 ([#1069](https://github.com/authup/authup/issues/1069)) ([715cfa6](https://github.com/authup/authup/commit/715cfa6c1b55c7165167ee3c5642ba1e130191af))
- **deps:** bump yargs from 17.7.1 to 17.7.2 ([#1065](https://github.com/authup/authup/issues/1065)) ([78f22dd](https://github.com/authup/authup/commit/78f22dd3bfba919fd84343a169485db3e1f1fd42))

### Features

- better error messages for refresh_token grant type ([13f3239](https://github.com/authup/authup/commit/13f32392cf234c81b3d1c787f0c586036e2c4968))
- guarantee that refresh token max age is bigger than access token age ([2b72207](https://github.com/authup/authup/commit/2b72207e897787399009a49061621703cac563b1))
- switch to bootstrap table view for domain lists ([2faa379](https://github.com/authup/authup/commit/2faa37910732863bb730588b6e3334c27b353c16))

# [0.33.0](https://github.com/authup/authup/compare/v0.32.3...v0.33.0) (2023-04-24)

### Bug Fixes

- bump express-validator to v7 ([f88a039](https://github.com/authup/authup/commit/f88a0392625fe1aa64f5ce8454eee337c7d2dd7a))
- **deps:** bump better-sqlite3 from 8.2.0 to 8.3.0 ([#1015](https://github.com/authup/authup/issues/1015)) ([d80cb17](https://github.com/authup/authup/commit/d80cb17ea9624db06e56ad8affe59c1c306cc3f8))
- **deps:** bump continu from 1.2.0 to 1.3.1 ([#1010](https://github.com/authup/authup/issues/1010)) ([21730dd](https://github.com/authup/authup/commit/21730dd64284198c6111f14f5cf31a55774d89fb))
- **deps:** bump typeorm from 0.3.12 to 0.3.13 ([#1005](https://github.com/authup/authup/issues/1005)) ([1f636d3](https://github.com/authup/authup/commit/1f636d35ed53d89fe63dcc6bd6847f189f4bd1da))
- **deps:** bump typeorm from 0.3.13 to 0.3.14 ([#1016](https://github.com/authup/authup/issues/1016)) ([0330aec](https://github.com/authup/authup/commit/0330aec58ebf1c1001edeb94455c302e5db5ff4d))
- don't log metrics and root path ([4d4ca5c](https://github.com/authup/authup/commit/4d4ca5c351e88370360fc630f22c17220026e977))
- http client (error) hook implementation ([86ddd6c](https://github.com/authup/authup/commit/86ddd6c341a36ab37cf76844129552031618c926))

### Features

- bump hapic to v2.0.0-alpha.x (axios -> fetch) ([#1036](https://github.com/authup/authup/issues/1036)) ([e09c919](https://github.com/authup/authup/commit/e09c91930d65b41725e5b1c4e26c21f9a5c67342))
- implemented hapic v2.0 alpha ([f1da95b](https://github.com/authup/authup/commit/f1da95bb3be6d1fe0cfd195a44a63c5a8d60dc6c))

## [0.32.2](https://github.com/authup/authup/compare/v0.32.1...v0.32.2) (2023-04-05)

### Bug Fixes

- restructured ability-manger in module + force version bump ([b59f485](https://github.com/authup/authup/commit/b59f485eec2e6e7ddf6d771f7eaad0f1ef46b569))

## [0.32.1](https://github.com/authup/authup/compare/v0.32.0...v0.32.1) (2023-04-04)

### Bug Fixes

- remove metrics controller ([d6b82bc](https://github.com/authup/authup/commit/d6b82bc408cb89da1fed30426901b5ef21fa7de8))

# [0.32.0](https://github.com/authup/authup/compare/v0.31.3...v0.32.0) (2023-04-03)

**Note:** Version bump only for package @authup/server-api

## [0.31.3](https://github.com/authup/authup/compare/v0.31.2...v0.31.3) (2023-04-03)

### Bug Fixes

- config database option validator ([82afa32](https://github.com/authup/authup/commit/82afa3286fbd84cce8a9bdedc29fcbb84aa92962))

## [0.31.2](https://github.com/authup/authup/compare/v0.31.1...v0.31.2) (2023-04-03)

**Note:** Version bump only for package @authup/server-api

## [0.31.1](https://github.com/authup/authup/compare/v0.31.0...v0.31.1) (2023-04-03)

**Note:** Version bump only for package @authup/server-api

# [0.31.0](https://github.com/authup/authup/compare/v0.30.1...v0.31.0) (2023-04-03)

**Note:** Version bump only for package @authup/server-api

## [0.30.1](https://github.com/authup/authup/compare/v0.30.0...v0.30.1) (2023-04-03)

**Note:** Version bump only for package @authup/server-api

# [0.30.0](https://github.com/authup/authup/compare/v0.29.0...v0.30.0) (2023-04-03)

### Bug Fixes

- move vault configuration to server-api package from server-core package ([4783326](https://github.com/authup/authup/commit/4783326e2c0984bb10615d25d76e5cddff936e94))

### Features

- support interceptor mounting on client and client driver instance ([a26dafe](https://github.com/authup/authup/commit/a26dafe8174cf9c6de0bf85c294baf8e32d6261a))

# [0.29.0](https://github.com/authup/authup/compare/v0.28.0...v0.29.0) (2023-04-01)

### Bug Fixes

- adjusted README.md, package.json files + renamed http client ([fcf8423](https://github.com/authup/authup/commit/fcf8423228fa73aa2a61ba8de96c0af51dfb0c5f))
- enhance executorÂ ([31624c1](https://github.com/authup/authup/commit/31624c1a6a91c33a0fd29a9e33f451e9133d5cf1))

# [0.28.0](https://github.com/authup/authup/compare/v0.27.0...v0.28.0) (2023-04-01)

### Bug Fixes

- resolve http controller path for swagger generation ([4612cc5](https://github.com/authup/authup/commit/4612cc55e4531d9b4fe3d1e91302802304f13cc4))

### Features

- allow database configuration via config file ([077cd11](https://github.com/authup/authup/commit/077cd1124f37c116cedd1dbafb4d9d685c8a7e50))

# [0.27.0](https://github.com/authup/authup/compare/v0.26.0...v0.27.0) (2023-04-01)

### Bug Fixes

- **deps:** bump redis-extension from 1.2.3 to 1.3.0 ([#992](https://github.com/authup/authup/issues/992)) ([2ac9ede](https://github.com/authup/authup/commit/2ac9ede2692c9d3cd19a2c7fc201f993b5a35cce))
- swagger look-up path for controllers ([ea75c11](https://github.com/authup/authup/commit/ea75c11363785365a03f1fba5c1015322c53b927))
- use constants for env variable names ([3122698](https://github.com/authup/authup/commit/3122698db86acc38729e74bd0bc546c41201882f))

# [0.26.0](https://github.com/authup/authup/compare/v0.25.0...v0.26.0) (2023-03-30)

**Note:** Version bump only for package @authup/server-api

# [0.25.0](https://github.com/authup/authup/compare/v0.24.0...v0.25.0) (2023-03-30)

### Bug Fixes

- move domains from database sub-folder to root src folder ([5e0d9b6](https://github.com/authup/authup/commit/5e0d9b610994f8ce83568cfd5d3df461d22e422c))
- remove console.log for config logging ([e39eb34](https://github.com/authup/authup/commit/e39eb34e8e3e23f8e17bb8ebfeded5327612c709))

### Features

- add https proxy tunnel support for identity providers ([6a7b859](https://github.com/authup/authup/commit/6a7b859e31bad6f10dd2fde22cdc6dfab3da2285))

# [0.24.0](https://github.com/authup/authup/compare/v0.23.1...v0.24.0) (2023-03-30)

### Features

- dynamic config getter for public-url ([5e17b05](https://github.com/authup/authup/commit/5e17b055c4e29fe43938fda90e465eccc7157d8e))

## [0.23.1](https://github.com/authup/authup/compare/v0.23.0...v0.23.1) (2023-03-30)

### Bug Fixes

- config validation for redis-,smtp- & vault-config ([19dd368](https://github.com/authup/authup/commit/19dd368cc833a1592676df2e1387f0699cc72f0f))

# [0.23.0](https://github.com/authup/authup/compare/v0.22.0...v0.23.0) (2023-03-30)

### Bug Fixes

- adjusted docker entrypoint + typos + cli start script ([f63296c](https://github.com/authup/authup/commit/f63296ce48e3ce20d8926fd5473f140379b89a02))
- **deps:** bump continu from 1.0.5 to 1.1.0 ([#982](https://github.com/authup/authup/issues/982)) ([91d901d](https://github.com/authup/authup/commit/91d901d1200cacf140dbda407813db5ad1a1f2b3))

### Features

- add support for docker image to run multiple apps simultanously ([dfae6d5](https://github.com/authup/authup/commit/dfae6d54539a2d14620eed4d97aec56f6817b50f))
- merge server-{,http,database} packages ([488070d](https://github.com/authup/authup/commit/488070dd73f8ba972fc5e01433b935d48e77bccd))
- refactored config loading & building ([07de0e3](https://github.com/authup/authup/commit/07de0e38542f2760d00ba3df77c76d673f76b6a8))
- replaced manual proxy parsing with http client detection ([18c3751](https://github.com/authup/authup/commit/18c3751f3dd3defdd9dfa34ec41522ac14d3b476))

# [0.22.0](https://github.com/Tada5hi/authup/compare/v0.21.0...v0.22.0) (2023-03-26)

**Note:** Version bump only for package @authup/server-api

# [0.21.0](https://github.com/Tada5hi/authup/compare/v0.20.1...v0.21.0) (2023-03-26)

### Bug Fixes

- replaced migration generate utility fn ([73a6e4a](https://github.com/Tada5hi/authup/commit/73a6e4a83092009956540a9e165bdcfbfcd12d38))
- soft robot credentials save on startup ([0340dd5](https://github.com/Tada5hi/authup/commit/0340dd50f7144247dc8aed22b0f02b859db2c603))

## [0.20.1](https://github.com/Tada5hi/authup/compare/v0.20.0...v0.20.1) (2023-03-25)

### Bug Fixes

- vault config load/apply + error middleware + http user-attributes reading ([411df82](https://github.com/Tada5hi/authup/commit/411df829439a0a52982a78048858e80ae745ebe7))

# [0.20.0](https://github.com/Tada5hi/authup/compare/v0.19.0...v0.20.0) (2023-03-24)

**Note:** Version bump only for package @authup/server-api

# [0.19.0](https://github.com/Tada5hi/authup/compare/v0.18.0...v0.19.0) (2023-03-23)

**Note:** Version bump only for package @authup/server-api

# [0.18.0](https://github.com/Tada5hi/authup/compare/v0.17.2...v0.18.0) (2023-03-23)

### Bug Fixes

- **deps:** bump smob from 0.1.0 to 1.0.0 ([#952](https://github.com/Tada5hi/authup/issues/952)) ([363fc69](https://github.com/Tada5hi/authup/commit/363fc6902848a16982626f4fbe3cb7e5c1afd053))

### Features

- add vault client support for robot credentials syncing ([66b2300](https://github.com/Tada5hi/authup/commit/66b23007fdfa4221c48f2d66f5524fdb5b4f3ed3))

## [0.17.2](https://github.com/Tada5hi/authup/compare/v0.17.1...v0.17.2) (2023-03-20)

**Note:** Version bump only for package @authup/server-api

## [0.17.1](https://github.com/Tada5hi/authup/compare/v0.17.0...v0.17.1) (2023-03-14)

### Bug Fixes

- **deps:** bump better-sqlite3 from 8.1.0 to 8.2.0 ([#935](https://github.com/Tada5hi/authup/issues/935)) ([29908c1](https://github.com/Tada5hi/authup/commit/29908c1b774c951166232940add6933700103b90))
- **deps:** bump pg from 8.9.0 to 8.10.0 ([#934](https://github.com/Tada5hi/authup/issues/934)) ([3e5d857](https://github.com/Tada5hi/authup/commit/3e5d857888f071e6bf5593872b94ff107df7fd66))
- **deps:** bump typeorm-extension from 2.5.3 to 2.5.4 ([#929](https://github.com/Tada5hi/authup/issues/929)) ([7884f49](https://github.com/Tada5hi/authup/commit/7884f49b200ad90717ed165ab817e569dfaa6b25))
- **deps:** bump typeorm-extension to v2.5.3 ([abe31c1](https://github.com/Tada5hi/authup/commit/abe31c18fbd2ecf61a7681f0812fea7b23560f44))

# [0.17.0](https://github.com/Tada5hi/authup/compare/v0.16.0...v0.17.0) (2023-03-13)

### Bug Fixes

- **deps:** bump zod from 3.20.6 to 3.21.4 ([#919](https://github.com/Tada5hi/authup/issues/919)) ([e24a5ef](https://github.com/Tada5hi/authup/commit/e24a5efcc7201aba2b747d9352927a648d88e954))

# [0.16.0](https://github.com/Tada5hi/authup/compare/v0.15.4...v0.16.0) (2023-02-28)

**Note:** Version bump only for package @authup/server-api

## [0.15.4](https://github.com/Tada5hi/authup/compare/v0.15.3...v0.15.4) (2023-02-24)

**Note:** Version bump only for package @authup/server-api

## [0.15.3](https://github.com/Tada5hi/authup/compare/v0.15.2...v0.15.3) (2023-02-23)

### Bug Fixes

- bum routup dependencies + adjusted docs url in star command ([cdd7f5a](https://github.com/Tada5hi/authup/commit/cdd7f5acde04155d3fd4d694583265bd5724dcba))
- **deps:** bump typeorm-extension from 2.5.0 to 2.5.2 ([#884](https://github.com/Tada5hi/authup/issues/884)) ([7689aea](https://github.com/Tada5hi/authup/commit/7689aea07323e28fac7f97e692fb3c11e44d3f80))
- **deps:** bump yargs from 17.6.2 to 17.7.0 ([#874](https://github.com/Tada5hi/authup/issues/874)) ([e1aa371](https://github.com/Tada5hi/authup/commit/e1aa371bf833a255dfa07da33ce88fd7f1ee61ff))
- **deps:** bump yargs from 17.7.0 to 17.7.1 ([#890](https://github.com/Tada5hi/authup/issues/890)) ([2035fd8](https://github.com/Tada5hi/authup/commit/2035fd8fe70bbbdc4fbf51f646b9c5344790cf4b))
- **deps:** updated typeorm-extension ([fc74f4a](https://github.com/Tada5hi/authup/commit/fc74f4ad114904a74d0e46416aa564306ec32082))

## [0.15.2](https://github.com/Tada5hi/authup/compare/v0.15.1...v0.15.2) (2023-02-14)

### Bug Fixes

- **deps:** bump zod from 3.20.2 to 3.20.6 ([#843](https://github.com/Tada5hi/authup/issues/843)) ([b94e056](https://github.com/Tada5hi/authup/commit/b94e056c8d4fe100845bb446019da381a61322e5))

## [0.15.1](https://github.com/Tada5hi/authup/compare/v0.15.0...v0.15.1) (2023-02-08)

### Bug Fixes

- **deps:** bump better-sqlite3 from 8.0.1 to 8.1.0 ([#837](https://github.com/Tada5hi/authup/issues/837)) ([74879e9](https://github.com/Tada5hi/authup/commit/74879e9d69c49bc5dbc14ae69d5022d9ac955d0d))
- **deps:** bump typeorm from 0.3.11 to 0.3.12 ([#838](https://github.com/Tada5hi/authup/issues/838)) ([ead58dd](https://github.com/Tada5hi/authup/commit/ead58dd35f18659d7a2df6f244d40919ec78b167))

# [0.15.0](https://github.com/Tada5hi/authup/compare/v0.14.1...v0.15.0) (2023-02-07)

### Bug Fixes

- **deps:** bump redis-extension from 1.2.2 to 1.2.3 ([#824](https://github.com/Tada5hi/authup/issues/824)) ([914fe7e](https://github.com/Tada5hi/authup/commit/914fe7e6c72989eeaf4c5b0134e419340c5c964a))

### Features

- renamed process env handling ([4fbdef2](https://github.com/Tada5hi/authup/commit/4fbdef2a661948969a8bfad5bfced5a4289ed465))

## [0.14.1](https://github.com/Tada5hi/authup/compare/v0.14.0...v0.14.1) (2023-01-30)

### Bug Fixes

- **server:** bump locter dependency ([d0d0ad2](https://github.com/Tada5hi/authup/commit/d0d0ad2ea29c7d6ab0a64beb37835f4df40afde5))
- **server:** saving seeder result on setup command ([d75f9ba](https://github.com/Tada5hi/authup/commit/d75f9ba82a76d07f3d337d45ca8877f41c3c810d))

# [0.14.0](https://github.com/Tada5hi/authup/compare/v0.13.0...v0.14.0) (2023-01-29)

### Features

- minor code cleanup + fixed redis caching strategy ([a5286b7](https://github.com/Tada5hi/authup/commit/a5286b716e6432bd872cda2e06def8f0c3ab9111))

# [0.13.0](https://github.com/Tada5hi/authup/compare/v0.12.1...v0.13.0) (2023-01-28)

**Note:** Version bump only for package @authup/server-api

## [0.12.1](https://github.com/Tada5hi/authup/compare/v0.12.0...v0.12.1) (2023-01-28)

### Bug Fixes

- peer-dependency version + updated license information ([f693215](https://github.com/Tada5hi/authup/commit/f69321538afbd2923287209593cdebcedaa29637))

# [0.12.0](https://github.com/Tada5hi/authup/compare/v0.11.1...v0.12.0) (2023-01-28)

### Features

- use tsc for transpiling of decorator packages ([2c41385](https://github.com/Tada5hi/authup/commit/2c41385201f6555b0bacaf09af5ad9779ab2a6c5))

## [0.11.1](https://github.com/Tada5hi/authup/compare/v0.11.0...v0.11.1) (2023-01-27)

### Bug Fixes

- **deps:** bump pg from 8.8.0 to 8.9.0 ([#807](https://github.com/Tada5hi/authup/issues/807)) ([9b607d6](https://github.com/Tada5hi/authup/commit/9b607d6c170fb79e35300c8e074a5cbac4353ec8))
- **deps:** updated dependencies ([b3d221c](https://github.com/Tada5hi/authup/commit/b3d221c862c4f4dbd0ccf018566ef00796fcd591))

# [0.11.0](https://github.com/Tada5hi/authup/compare/v0.10.1...v0.11.0) (2023-01-27)

### Bug Fixes

- **deps:** bump rc9 from 2.0.0 to 2.0.1 ([#789](https://github.com/Tada5hi/authup/issues/789)) ([943df77](https://github.com/Tada5hi/authup/commit/943df77563c2d282ff1fc716179409fd41e30036))
- **deps:** bump redis-extension from 1.2.0 to 1.2.1 ([#795](https://github.com/Tada5hi/authup/issues/795)) ([17afd4e](https://github.com/Tada5hi/authup/commit/17afd4e3ffaaf4320d1f5847a91ef160a5acbafe))

## [0.10.1](https://github.com/Tada5hi/authup/compare/v0.10.0...v0.10.1) (2023-01-23)

**Note:** Version bump only for package @authup/server-api

# [0.10.0](https://github.com/Tada5hi/authup/compare/v0.9.0...v0.10.0) (2023-01-20)

**Note:** Version bump only for package @authup/server-api

# [0.9.0](https://github.com/Tada5hi/authup/compare/v0.8.0...v0.9.0) (2023-01-20)

### Bug Fixes

- **deps:** bump locter from 0.6.2 to 0.7.1 ([9e1d44b](https://github.com/Tada5hi/authup/commit/9e1d44b580826202f8e210c7e4f2e45531398b22))
- **deps:** updated typeorm-extension ([3b0aee9](https://github.com/Tada5hi/authup/commit/3b0aee95c23fbe619b611f67c11f77832c2a582e))

# [0.8.0](https://github.com/Tada5hi/authup/compare/v0.7.0...v0.8.0) (2023-01-16)

### Bug Fixes

- **deps:** bump smob from 0.0.6 to 0.0.7 ([535685c](https://github.com/Tada5hi/authup/commit/535685cfb55e58dfa88635d1f08c0e3909d417dd))

# [0.7.0](https://github.com/Tada5hi/authup/compare/v0.6.3...v0.7.0) (2023-01-11)

### Bug Fixes

- **deps:** bump locter from 0.6.1 to 0.6.2 ([b50a892](https://github.com/Tada5hi/authup/commit/b50a892101f677a91d8661c1d74627310c8d54c6))

### Features

- unified entity columns for sqlite, mysql & postgres ([f379caa](https://github.com/Tada5hi/authup/commit/f379caac7b7f95145629734b692a7d38a472c9b2))

## [0.6.3](https://github.com/Tada5hi/authup/compare/v0.6.2...v0.6.3) (2023-01-10)

**Note:** Version bump only for package @authup/server-api

## [0.6.2](https://github.com/Tada5hi/authup/compare/v0.6.1...v0.6.2) (2023-01-10)

**Note:** Version bump only for package @authup/server-api

## [0.6.1](https://github.com/Tada5hi/authup/compare/v0.6.0...v0.6.1) (2023-01-08)

**Note:** Version bump only for package @authup/server-api

# [0.6.0](https://github.com/Tada5hi/authup/compare/v0.5.0...v0.6.0) (2023-01-08)

**Note:** Version bump only for package @authup/server-api

# [0.5.0](https://github.com/Tada5hi/authup/compare/v0.4.0...v0.5.0) (2023-01-08)

### Bug Fixes

- **deps:** bump typeorm-extension from 2.4.0 to 2.4.1 ([406b70b](https://github.com/Tada5hi/authup/commit/406b70b95ee7be043ca09b5b2c2057422f1d33dc))
- **server:** reset migrations + run migration transaction individually ([82d70a5](https://github.com/Tada5hi/authup/commit/82d70a56250bb18a29d32832571db6e13c1652a5))

### Features

- add healthcheck cli command ([208c62f](https://github.com/Tada5hi/authup/commit/208c62fbde68da0c1ae63378e47692d9a889d3cc))

# [0.4.0](https://github.com/Tada5hi/authup/compare/v0.3.1...v0.4.0) (2022-12-21)

### Bug Fixes

- **deps:** bump locter from 0.6.0 to 0.6.1 ([236bf62](https://github.com/Tada5hi/authup/commit/236bf627fc338e670671615c2a6b036811aff086))
- **deps:** bump typeorm-extension from 2.3.1 to 2.4.0 ([17b1307](https://github.com/Tada5hi/authup/commit/17b1307b5d466cdf95523dec42688f6564fb8069))
- **deps:** bump zod from 3.19.1 to 3.20.1 ([8c7075e](https://github.com/Tada5hi/authup/commit/8c7075e27f7105f89dddf7bec2c341e146788771))
- **deps:** bump zod from 3.20.1 to 3.20.2 ([4477c61](https://github.com/Tada5hi/authup/commit/4477c6160da7a579db589e49f81c22aaca4e414c))

### Features

- add scope management (http-endpoint, db-entity, ...) ([2ab4236](https://github.com/Tada5hi/authup/commit/2ab42364e44f032cb93c9946c40a9fd71f287c44))
- further enhancement for client & scope management ([29d1f3e](https://github.com/Tada5hi/authup/commit/29d1f3ee5ecde14afa0b692dd9589887bc2df54e))
- use continu for config management ([88b057d](https://github.com/Tada5hi/authup/commit/88b057dd6f15fb77c6a25197b51e6e0765e4fbe5))

# [0.3.0](https://github.com/Tada5hi/authup/compare/v0.2.2...v0.3.0) (2022-12-12)

### Bug Fixes

- **server-http:** minor issue with user validation ([1bc4a65](https://github.com/Tada5hi/authup/commit/1bc4a655e6f3ed6b9dca5679a13db32d1978da9b))

### Features

- refactored db schema - uuid as primary key for realm & perms ([9f9d10e](https://github.com/Tada5hi/authup/commit/9f9d10e5e1e2fc739f9f3c26a0eb0b4449097d19))

## [0.2.2](https://github.com/Tada5hi/authup/compare/v0.2.1...v0.2.2) (2022-12-09)

### Bug Fixes

- **deps:** bump typeorm-extension from 2.3.0 to 2.3.1 ([aaccef7](https://github.com/Tada5hi/authup/commit/aaccef744d37f10146c9905611d9b819bc080a30))

## [0.2.1](https://github.com/Tada5hi/authup/compare/v0.2.0...v0.2.1) (2022-12-09)

**Note:** Version bump only for package @authup/server-api

# [0.2.0](https://github.com/Tada5hi/authup/compare/v0.1.6...v0.2.0) (2022-12-09)

### Features

- **server-database:** add migration generate fn ([7a5b364](https://github.com/Tada5hi/authup/commit/7a5b364eebf5f0e0da0c9bc3e51fed89b2a2e547))

## [0.1.1](https://github.com/Tada5hi/authup/compare/v0.1.0...v0.1.1) (2022-12-08)

**Note:** Version bump only for package @authup/server-api

# 0.1.0 (2022-12-08)

### Bug Fixes

- **deps:** bump better-sqlite3 from 7.6.2 to 8.0.0 ([0a0a3b4](https://github.com/Tada5hi/authup/commit/0a0a3b4075c60864d55ac3e7f163b0c18c092e5a))

### Features

- add global cli & enhanced config handling ([95a1549](https://github.com/Tada5hi/authup/commit/95a1549c70ed18e9bc58e2f4fb5734712ab20a35))
- better config handling ([b1582b7](https://github.com/Tada5hi/authup/commit/b1582b798174c2c44e06271f3250db637a159bfd))
- only allow robot/role permission assignment for owned permissions ([9dfd9d3](https://github.com/Tada5hi/authup/commit/9dfd9d39ed4420f5d42b4fa9e03e88f04f840189))
- prepare global cli ([ed4539c](https://github.com/Tada5hi/authup/commit/ed4539c0b736f8b522e7a1af716ff6e3ab2d8200))
