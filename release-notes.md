:robot: I have created a release *beep* *boop*
---


<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


###   BREAKING CHANGES

* **access:** judge each name under an inverted composite policy ([#4218](https://github.com/authup/authup/issues/4218))
* a record read under an attributeNames policy answers the record without the withheld fields instead of a 403. Reads of junction records, user and role attributes, session tokens and client certificate identities still refuse.
* a list read under an attributeNames policy is judged by the requested fields and by its filter and sort keys. A grant whose policy withholds one of them grants no record for that read.
* a policy on a user or role grant is evaluated against the user or role on /user-attributes and /role-attributes, with the attribute under attributes, instead of against the attribute row.
* an attribute names allowlist must name every key its callers filter or sort by, also when their requests project other fields.
* **server-core:** require the global scope for own-account routes ([#4199](https://github.com/authup/authup/issues/4199))
* `RecordTarget.owner` is now `RecordTarget.client`: the argument of `evaluateRecord`, `evaluateRecordOneOf`, `reachesRecord`, `reachesRecordOneOf`, each target of `evaluateRecordUpdate` and the result of the `recordTarget` callback of `readScoped`. The `owner` resolver of `AbstractEntityService.evaluateUpdate` in `@authup/server-kit` is `client` as well.

### Features

* filter users by email and hold query keys to attribute name policies ([#4208](https://github.com/authup/authup/issues/4208)) ([8ada8da](https://github.com/authup/authup/commit/8ada8da16ec235c97727103e16fe54a06a004c45)), refs [#4206](https://github.com/authup/authup/issues/4206)
* leave a withheld field out of a record read ([#4216](https://github.com/authup/authup/issues/4216)) ([3fc0125](https://github.com/authup/authup/commit/3fc012597fdd1f0b5bd76d2b57a8b92feb656abe))
* settle attribute names policies field by field ([#4211](https://github.com/authup/authup/issues/4211)) ([4d3e424](https://github.com/authup/authup/commit/4d3e4246766250ec35e43be1423641e57b77eedd))


### Bug Fixes

* **access:** judge each name under an inverted composite policy ([#4218](https://github.com/authup/authup/issues/4218)) ([b28a719](https://github.com/authup/authup/commit/b28a7190a50d3c5f5046269328d327430efeb85f))
* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* **deps:** bump the minorandpatch group across 1 directory with 14 updates ([#4194](https://github.com/authup/authup/issues/4194)) ([2e995ef](https://github.com/authup/authup/commit/2e995ef644c5248f8748f4c3112423c14e95fed5))
* **deps:** bump the minorandpatch group with 2 updates ([#4170](https://github.com/authup/authup/issues/4170)) ([4ce5bb2](https://github.com/authup/authup/commit/4ce5bb2ba76a0eb252cdc108122c1279ad0ce05f))
* gate collection reads once and rename the record owner to client ([#4196](https://github.com/authup/authup/issues/4196)) ([a38afc6](https://github.com/authup/authup/commit/a38afc6d2bca08bc085d4b9c0f8399a39ad033de))
* judge custom attributes on their owner and close smaller hardening gaps ([#4209](https://github.com/authup/authup/issues/4209)) ([1acb074](https://github.com/authup/authup/commit/1acb074f939cf582fef14c9f379fa207fbfe3167))
* **server-core:** require the global scope for own-account routes ([#4199](https://github.com/authup/authup/issues/4199)) ([83f7775](https://github.com/authup/authup/commit/83f7775b81110e861910f84b8032055539be3ffe))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Features

* **client-web-kit:** check a permission against a record's realm ([#4161](https://github.com/authup/authup/issues/4161)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))
* **client-web-kit:** pick up a login made in another tab ([#4164](https://github.com/authup/authup/issues/4164)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))


### Bug Fixes

* **client-web-kit:** end a session only on a refused refresh grant ([#4165](https://github.com/authup/authup/issues/4165)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))
* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* **deps:** bump the minorandpatch group across 1 directory with 14 updates ([#4194](https://github.com/authup/authup/issues/4194)) ([2e995ef](https://github.com/authup/authup/commit/2e995ef644c5248f8748f4c3112423c14e95fed5))
* **deps:** bump the minorandpatch group with 2 updates ([#4170](https://github.com/authup/authup/issues/4170)) ([4ce5bb2](https://github.com/authup/authup/commit/4ce5bb2ba76a0eb252cdc108122c1279ad0ce05f))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-components bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/client-web-components-theme bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/client-web-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/client-web-theme bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-http-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/i18n bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/specs bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Features

* **client-web-admin:** add the admin package with sections and host context ([#4176](https://github.com/authup/authup/issues/4176)) ([6d79938](https://github.com/authup/authup/commit/6d79938fb30c64e04fdf7d0c148531689c037f8c))
* **client-web-admin:** add the route builder and move five sections' pages ([#4181](https://github.com/authup/authup/issues/4181)) ([9d29860](https://github.com/authup/authup/commit/9d298606fff3fd2380f62165953a09b53c512fd1))
* **client-web-admin:** define the admin area once, with own tabs and plain labels ([#4185](https://github.com/authup/authup/issues/4185)) ([414fe1a](https://github.com/authup/authup/commit/414fe1ad782dcbfd9cf46283e7ad039c084571cd))
* **client-web-components-theme:** style the admin page headings by default ([#4186](https://github.com/authup/authup/issues/4186)) ([dc2b38a](https://github.com/authup/authup/commit/dc2b38abf08ebf16df33d9e8c965a9c19a984013))
* **client-web-kit:** check a permission against a record's realm ([#4161](https://github.com/authup/authup/issues/4161)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))
* **client-web-kit:** pick up a login made in another tab ([#4164](https://github.com/authup/authup/issues/4164)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))


### Bug Fixes

* **client-web-admin:** support a Nuxt host ([#4184](https://github.com/authup/authup/issues/4184)) ([6349be6](https://github.com/authup/authup/commit/6349be662e98c74aa13397e83c03bf5e33a9eca7))
* **client-web-kit:** end a session only on a refused refresh grant ([#4165](https://github.com/authup/authup/issues/4165)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))
* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* **deps:** bump the minorandpatch group across 1 directory with 14 updates ([#4194](https://github.com/authup/authup/issues/4194)) ([2e995ef](https://github.com/authup/authup/commit/2e995ef644c5248f8748f4c3112423c14e95fed5))
* **deps:** bump the minorandpatch group with 2 updates ([#4170](https://github.com/authup/authup/issues/4170)) ([4ce5bb2](https://github.com/authup/authup/commit/4ce5bb2ba76a0eb252cdc108122c1279ad0ce05f))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/access bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/client-web-admin bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/client-web-components bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/client-web-components-theme bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/client-web-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/client-web-theme bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-http-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/errors bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/i18n bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/specs bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Features

* **client-web-kit:** check a permission against a record's realm ([#4161](https://github.com/authup/authup/issues/4161)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))
* **client-web-kit:** pick up a login made in another tab ([#4164](https://github.com/authup/authup/issues/4164)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))


### Bug Fixes

* **client-web-kit:** end a session only on a refused refresh grant ([#4165](https://github.com/authup/authup/issues/4165)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))
* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* **deps:** bump the minorandpatch group across 1 directory with 14 updates ([#4194](https://github.com/authup/authup/issues/4194)) ([2e995ef](https://github.com/authup/authup/commit/2e995ef644c5248f8748f4c3112423c14e95fed5))
* **deps:** bump the minorandpatch group with 2 updates ([#4170](https://github.com/authup/authup/issues/4170)) ([4ce5bb2](https://github.com/authup/authup/commit/4ce5bb2ba76a0eb252cdc108122c1279ad0ce05f))
* log failed mails and render the hosted pages in the browser language ([#4226](https://github.com/authup/authup/issues/4226)) ([8500464](https://github.com/authup/authup/commit/850046439cf79a1d2ab1a8b84b656de43c72c8ca))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
  * devDependencies
    * @authup/client-web-components bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/client-web-components-theme bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/client-web-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/client-web-theme bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/i18n bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Features

* **client-web-admin:** add the admin package with sections and host context ([#4176](https://github.com/authup/authup/issues/4176)) ([6d79938](https://github.com/authup/authup/commit/6d79938fb30c64e04fdf7d0c148531689c037f8c))
* **client-web-admin:** add the route builder and move five sections' pages ([#4181](https://github.com/authup/authup/issues/4181)) ([9d29860](https://github.com/authup/authup/commit/9d298606fff3fd2380f62165953a09b53c512fd1))
* **client-web-admin:** define the admin area once, with own tabs and plain labels ([#4185](https://github.com/authup/authup/issues/4185)) ([414fe1a](https://github.com/authup/authup/commit/414fe1ad782dcbfd9cf46283e7ad039c084571cd))
* **client-web-components-theme:** style the admin page headings by default ([#4186](https://github.com/authup/authup/issues/4186)) ([dc2b38a](https://github.com/authup/authup/commit/dc2b38abf08ebf16df33d9e8c965a9c19a984013))


### Bug Fixes

* **client-web-admin:** share the page frames and keep a new session on a late refusal ([#4222](https://github.com/authup/authup/issues/4222)) ([eff4ad7](https://github.com/authup/authup/commit/eff4ad7d00d544db17c651d31adfe9cf4c32dbe1))
* **client-web-admin:** support a Nuxt host ([#4184](https://github.com/authup/authup/issues/4184)) ([6349be6](https://github.com/authup/authup/commit/6349be662e98c74aa13397e83c03bf5e33a9eca7))
* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* **deps:** bump the minorandpatch group across 1 directory with 14 updates ([#4194](https://github.com/authup/authup/issues/4194)) ([2e995ef](https://github.com/authup/authup/commit/2e995ef644c5248f8748f4c3112423c14e95fed5))
* log failed mails and render the hosted pages in the browser language ([#4226](https://github.com/authup/authup/issues/4226)) ([8500464](https://github.com/authup/authup/commit/850046439cf79a1d2ab1a8b84b656de43c72c8ca))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/client-web-components bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/client-web-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-http-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/i18n bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/specs bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


###   BREAKING CHANGES

* **server-core:** require the global scope for own-account routes ([#4199](https://github.com/authup/authup/issues/4199))
* adopt repoly for the repositories and the attribute store ([#4188](https://github.com/authup/authup/issues/4188))

### Features

* **client-web-admin:** define the admin area once, with own tabs and plain labels ([#4185](https://github.com/authup/authup/issues/4185)) ([414fe1a](https://github.com/authup/authup/commit/414fe1ad782dcbfd9cf46283e7ad039c084571cd))
* **server-core:** adopt repoly 0.4.0 and typeorm-extension 4.9.0 ([#4213](https://github.com/authup/authup/issues/4213)) ([e31f6c9](https://github.com/authup/authup/commit/e31f6c9f30748b85cac02914954c664e3f35ed4f))
* **server-core:** adopt the bulk writes and the atomic removal of repoly 0.2.0 ([#4192](https://github.com/authup/authup/issues/4192)) ([e45d577](https://github.com/authup/authup/commit/e45d577e0970b3a14a4aff2a1d16af2c2f3bd692))


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* **deps:** bump the minorandpatch group across 1 directory with 14 updates ([#4194](https://github.com/authup/authup/issues/4194)) ([2e995ef](https://github.com/authup/authup/commit/2e995ef644c5248f8748f4c3112423c14e95fed5))
* **deps:** bump the minorandpatch group with 2 updates ([#4170](https://github.com/authup/authup/issues/4170)) ([4ce5bb2](https://github.com/authup/authup/commit/4ce5bb2ba76a0eb252cdc108122c1279ad0ce05f))
* **server-core:** require the global scope for own-account routes ([#4199](https://github.com/authup/authup/issues/4199)) ([83f7775](https://github.com/authup/authup/commit/83f7775b81110e861910f84b8032055539be3ffe))


### Code Refactoring

* adopt repoly for the repositories and the attribute store ([#4188](https://github.com/authup/authup/issues/4188)) ([6d53a1a](https://github.com/authup/authup/commit/6d53a1a51e63f530ba4e991b0dd128366cb389b7))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/client-web-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-http-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-realtime-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/errors bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/i18n bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/specs bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Features

* **client-web-admin:** add the admin package with sections and host context ([#4176](https://github.com/authup/authup/issues/4176)) ([6d79938](https://github.com/authup/authup/commit/6d79938fb30c64e04fdf7d0c148531689c037f8c))
* **client-web-components-theme:** style the admin page headings by default ([#4186](https://github.com/authup/authup/issues/4186)) ([dc2b38a](https://github.com/authup/authup/commit/dc2b38abf08ebf16df33d9e8c965a9c19a984013))


### Bug Fixes

* **client-web-admin:** support a Nuxt host ([#4184](https://github.com/authup/authup/issues/4184)) ([6349be6](https://github.com/authup/authup/commit/6349be662e98c74aa13397e83c03bf5e33a9eca7))
* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-admin bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/client-web-components bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


###   BREAKING CHANGES

* a policy on a user or role grant is evaluated against the user or role on /user-attributes and /role-attributes, with the attribute under attributes, instead of against the attribute row.

### Features

* **client-web-kit:** check a permission against a record's realm ([#4161](https://github.com/authup/authup/issues/4161)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))
* **client-web-kit:** pick up a login made in another tab ([#4164](https://github.com/authup/authup/issues/4164)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))


### Bug Fixes

* **client-web-admin:** share the page frames and keep a new session on a late refusal ([#4222](https://github.com/authup/authup/issues/4222)) ([eff4ad7](https://github.com/authup/authup/commit/eff4ad7d00d544db17c651d31adfe9cf4c32dbe1))
* **client-web-kit:** end a session only on a refused refresh grant ([#4165](https://github.com/authup/authup/issues/4165)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))
* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* **deps:** bump the minorandpatch group across 1 directory with 14 updates ([#4194](https://github.com/authup/authup/issues/4194)) ([2e995ef](https://github.com/authup/authup/commit/2e995ef644c5248f8748f4c3112423c14e95fed5))
* **deps:** bump the minorandpatch group with 2 updates ([#4170](https://github.com/authup/authup/issues/4170)) ([4ce5bb2](https://github.com/authup/authup/commit/4ce5bb2ba76a0eb252cdc108122c1279ad0ce05f))
* judge custom attributes on their owner and close smaller hardening gaps ([#4209](https://github.com/authup/authup/issues/4209)) ([1acb074](https://github.com/authup/authup/commit/1acb074f939cf582fef14c9f379fa207fbfe3167))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-http-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-realtime-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/errors bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/i18n bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/specs bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Features

* **client-web-kit:** check a permission against a record's realm ([#4161](https://github.com/authup/authup/issues/4161)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))
* **client-web-kit:** pick up a login made in another tab ([#4164](https://github.com/authup/authup/issues/4164)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))


### Bug Fixes

* **client-web-admin:** support a Nuxt host ([#4184](https://github.com/authup/authup/issues/4184)) ([6349be6](https://github.com/authup/authup/commit/6349be662e98c74aa13397e83c03bf5e33a9eca7))
* **client-web-kit:** end a session only on a refused refresh grant ([#4165](https://github.com/authup/authup/issues/4165)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))
* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* **deps:** bump the minorandpatch group across 1 directory with 14 updates ([#4194](https://github.com/authup/authup/issues/4194)) ([2e995ef](https://github.com/authup/authup/commit/2e995ef644c5248f8748f4c3112423c14e95fed5))
* **deps:** bump the minorandpatch group with 2 updates ([#4170](https://github.com/authup/authup/issues/4170)) ([4ce5bb2](https://github.com/authup/authup/commit/4ce5bb2ba76a0eb252cdc108122c1279ad0ce05f))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/client-web-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-http-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Bug Fixes

* **client-web-admin:** support a Nuxt host ([#4184](https://github.com/authup/authup/issues/4184)) ([6349be6](https://github.com/authup/authup/commit/6349be662e98c74aa13397e83c03bf5e33a9eca7))
* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web-components-theme bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


###   BREAKING CHANGES

* **server-core:** require the global scope for own-account routes ([#4199](https://github.com/authup/authup/issues/4199))
* `RecordTarget.owner` is now `RecordTarget.client`: the argument of `evaluateRecord`, `evaluateRecordOneOf`, `reachesRecord`, `reachesRecordOneOf`, each target of `evaluateRecordUpdate` and the result of the `recordTarget` callback of `readScoped`. The `owner` resolver of `AbstractEntityService.evaluateUpdate` in `@authup/server-kit` is `client` as well.
* adopt repoly for the repositories and the attribute store ([#4188](https://github.com/authup/authup/issues/4188))

### Features

* **client-web-kit:** check a permission against a record's realm ([#4161](https://github.com/authup/authup/issues/4161)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))
* **client-web-kit:** pick up a login made in another tab ([#4164](https://github.com/authup/authup/issues/4164)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))


### Bug Fixes

* **client-web-admin:** share the page frames and keep a new session on a late refusal ([#4222](https://github.com/authup/authup/issues/4222)) ([eff4ad7](https://github.com/authup/authup/commit/eff4ad7d00d544db17c651d31adfe9cf4c32dbe1))
* **client-web-kit:** end a session only on a refused refresh grant ([#4165](https://github.com/authup/authup/issues/4165)) ([fb426d3](https://github.com/authup/authup/commit/fb426d3e65effddcbff56761ea97c42349e6e265))
* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* gate collection reads once and rename the record owner to client ([#4196](https://github.com/authup/authup/issues/4196)) ([a38afc6](https://github.com/authup/authup/commit/a38afc6d2bca08bc085d4b9c0f8399a39ad033de))
* **server-core:** require the global scope for own-account routes ([#4199](https://github.com/authup/authup/issues/4199)) ([83f7775](https://github.com/authup/authup/commit/83f7775b81110e861910f84b8032055539be3ffe))


### Code Refactoring

* adopt repoly for the repositories and the attribute store ([#4188](https://github.com/authup/authup/issues/4188)) ([6d53a1a](https://github.com/authup/authup/commit/6d53a1a51e63f530ba4e991b0dd128366cb389b7))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/specs bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


###   BREAKING CHANGES

* adopt repoly for the repositories and the attribute store ([#4188](https://github.com/authup/authup/issues/4188))

### Features

* **server-core:** adopt repoly 0.4.0 and typeorm-extension 4.9.0 ([#4213](https://github.com/authup/authup/issues/4213)) ([e31f6c9](https://github.com/authup/authup/commit/e31f6c9f30748b85cac02914954c664e3f35ed4f))
* **server-core:** adopt the bulk writes and the atomic removal of repoly 0.2.0 ([#4192](https://github.com/authup/authup/issues/4192)) ([e45d577](https://github.com/authup/authup/commit/e45d577e0970b3a14a4aff2a1d16af2c2f3bd692))


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* ensure consistent version for release ([eed7d2f](https://github.com/authup/authup/commit/eed7d2f5e2e3ca6cd5cb9e52d40ea956be07c8ed))
* **server-core:** keep a misbehaving LDAP provider from ending the process ([#4198](https://github.com/authup/authup/issues/4198)) ([2130755](https://github.com/authup/authup/commit/213075594e0859be288b832604d4dea166c37ea7))


### Code Refactoring

* adopt repoly for the repositories and the attribute store ([#4188](https://github.com/authup/authup/issues/4188)) ([6d53a1a](https://github.com/authup/authup/commit/6d53a1a51e63f530ba4e991b0dd128366cb389b7))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/specs bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* ensure consistent version for release ([eed7d2f](https://github.com/authup/authup/commit/eed7d2f5e2e3ca6cd5cb9e52d40ea956be07c8ed))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* ensure consistent version for release ([eed7d2f](https://github.com/authup/authup/commit/eed7d2f5e2e3ca6cd5cb9e52d40ea956be07c8ed))
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* ensure consistent version for release ([eed7d2f](https://github.com/authup/authup/commit/eed7d2f5e2e3ca6cd5cb9e52d40ea956be07c8ed))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/errors bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* ensure consistent version for release ([eed7d2f](https://github.com/authup/authup/commit/eed7d2f5e2e3ca6cd5cb9e52d40ea956be07c8ed))
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


###   BREAKING CHANGES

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
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Features

* adopt confinity 3.0.0 features ([#4173](https://github.com/authup/authup/issues/4173)) ([b04cbc8](https://github.com/authup/authup/commit/b04cbc81bf21612ce0a19cc014fb3af937320d72)), refs [#4171](https://github.com/authup/authup/issues/4171)


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* **deps:** bump the minorandpatch group with 2 updates ([#4203](https://github.com/authup/authup/issues/4203)) ([fc1426a](https://github.com/authup/authup/commit/fc1426ae352bd64641953fd36bdd544c49246f29))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-account-console bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/server-config bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/server-console-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* ensure consistent version for release ([eed7d2f](https://github.com/authup/authup/commit/eed7d2f5e2e3ca6cd5cb9e52d40ea956be07c8ed))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/errors bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/specs bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
  * devDependencies
    * @authup/server-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* ensure consistent version for release ([eed7d2f](https://github.com/authup/authup/commit/eed7d2f5e2e3ca6cd5cb9e52d40ea956be07c8ed))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/server-adapter-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* ensure consistent version for release ([eed7d2f](https://github.com/authup/authup/commit/eed7d2f5e2e3ca6cd5cb9e52d40ea956be07c8ed))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/server-adapter-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* ensure consistent version for release ([eed7d2f](https://github.com/authup/authup/commit/eed7d2f5e2e3ca6cd5cb9e52d40ea956be07c8ed))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/server-adapter-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* ensure consistent version for release ([eed7d2f](https://github.com/authup/authup/commit/eed7d2f5e2e3ca6cd5cb9e52d40ea956be07c8ed))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/errors bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/server-adapter-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
  * devDependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/server-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/specs bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Features

* adopt confinity 3.0.0 features ([#4173](https://github.com/authup/authup/issues/4173)) ([b04cbc8](https://github.com/authup/authup/commit/b04cbc81bf21612ce0a19cc014fb3af937320d72)), refs [#4171](https://github.com/authup/authup/issues/4171)


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* **deps:** bump the minorandpatch group with 2 updates ([#4203](https://github.com/authup/authup/issues/4203)) ([fc1426a](https://github.com/authup/authup/commit/fc1426ae352bd64641953fd36bdd544c49246f29))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-admin-console bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/server-config bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/server-console-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Features

* adopt confinity 3.0.0 features ([#4173](https://github.com/authup/authup/issues/4173)) ([b04cbc8](https://github.com/authup/authup/commit/b04cbc81bf21612ce0a19cc014fb3af937320d72)), refs [#4171](https://github.com/authup/authup/issues/4171)


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* **deps:** bump the minorandpatch group with 2 updates ([#4203](https://github.com/authup/authup/issues/4203)) ([fc1426a](https://github.com/authup/authup/commit/fc1426ae352bd64641953fd36bdd544c49246f29))
* log failed mails and render the hosted pages in the browser language ([#4226](https://github.com/authup/authup/issues/4226)) ([8500464](https://github.com/authup/authup/commit/850046439cf79a1d2ab1a8b84b656de43c72c8ca))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-http-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/errors bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/server-config bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/server-console-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/specs bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


###   BREAKING CHANGES

* judge an update by its changed fields and fix the release review findings ([#4220](https://github.com/authup/authup/issues/4220))
* **access:** judge each name under an inverted composite policy ([#4218](https://github.com/authup/authup/issues/4218))

### Features

* adopt confinity 3.0.0 features ([#4173](https://github.com/authup/authup/issues/4173)) ([b04cbc8](https://github.com/authup/authup/commit/b04cbc81bf21612ce0a19cc014fb3af937320d72)), refs [#4171](https://github.com/authup/authup/issues/4171)
* **server-core:** name the relation a refused foreign key belongs to ([#4225](https://github.com/authup/authup/issues/4225)) ([8b5d96b](https://github.com/authup/authup/commit/8b5d96b237e51a81c8b51ffa8ddf4e1a51da4d44))


### Bug Fixes

* **access:** judge each name under an inverted composite policy ([#4218](https://github.com/authup/authup/issues/4218)) ([b28a719](https://github.com/authup/authup/commit/b28a7190a50d3c5f5046269328d327430efeb85f))
* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* **deps:** bump the minorandpatch group with 2 updates ([#4203](https://github.com/authup/authup/issues/4203)) ([fc1426a](https://github.com/authup/authup/commit/fc1426ae352bd64641953fd36bdd544c49246f29))
* judge an update by its changed fields and fix the release review findings ([#4220](https://github.com/authup/authup/issues/4220)) ([7be62c6](https://github.com/authup/authup/commit/7be62c6f2f56982885d6320d804d403015393b27))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* ensure consistent version for release ([eed7d2f](https://github.com/authup/authup/commit/eed7d2f5e2e3ca6cd5cb9e52d40ea956be07c8ed))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


###   BREAKING CHANGES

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
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


###   BREAKING CHANGES

* judge an update by its changed fields and fix the release review findings ([#4220](https://github.com/authup/authup/issues/4220))
* **server-core:** require the global scope for own-account routes ([#4199](https://github.com/authup/authup/issues/4199))
* `RecordTarget.owner` is now `RecordTarget.client`: the argument of `evaluateRecord`, `evaluateRecordOneOf`, `reachesRecord`, `reachesRecordOneOf`, each target of `evaluateRecordUpdate` and the result of the `recordTarget` callback of `readScoped`. The `owner` resolver of `AbstractEntityService.evaluateUpdate` in `@authup/server-kit` is `client` as well.
* adopt repoly for the repositories and the attribute store ([#4188](https://github.com/authup/authup/issues/4188))

### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* **deps:** bump the majorprod group across 1 directory with 2 updates ([#4205](https://github.com/authup/authup/issues/4205)) ([a42b6a0](https://github.com/authup/authup/commit/a42b6a03fc12283a3611335f46ed8eb6178bba5d))
* ensure consistent version for release ([eed7d2f](https://github.com/authup/authup/commit/eed7d2f5e2e3ca6cd5cb9e52d40ea956be07c8ed))
* gate collection reads once and rename the record owner to client ([#4196](https://github.com/authup/authup/issues/4196)) ([a38afc6](https://github.com/authup/authup/commit/a38afc6d2bca08bc085d4b9c0f8399a39ad033de))
* judge an update by its changed fields and fix the release review findings ([#4220](https://github.com/authup/authup/issues/4220)) ([7be62c6](https://github.com/authup/authup/commit/7be62c6f2f56982885d6320d804d403015393b27))
* **server-core:** require the global scope for own-account routes ([#4199](https://github.com/authup/authup/issues/4199)) ([83f7775](https://github.com/authup/authup/commit/83f7775b81110e861910f84b8032055539be3ffe))


### Code Refactoring

* adopt repoly for the repositories and the attribute store ([#4188](https://github.com/authup/authup/issues/4188)) ([6d53a1a](https://github.com/authup/authup/commit/6d53a1a51e63f530ba4e991b0dd128366cb389b7))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-realtime-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/errors bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/specs bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


###   BREAKING CHANGES

* adopt repoly for the repositories and the attribute store ([#4188](https://github.com/authup/authup/issues/4188))

### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* ensure consistent version for release ([eed7d2f](https://github.com/authup/authup/commit/eed7d2f5e2e3ca6cd5cb9e52d40ea956be07c8ed))


### Code Refactoring

* adopt repoly for the repositories and the attribute store ([#4188](https://github.com/authup/authup/issues/4188)) ([6d53a1a](https://github.com/authup/authup/commit/6d53a1a51e63f530ba4e991b0dd128366cb389b7))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/server-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* ensure consistent version for release ([eed7d2f](https://github.com/authup/authup/commit/eed7d2f5e2e3ca6cd5cb9e52d40ea956be07c8ed))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


###   BREAKING CHANGES

* a policy on a user or role grant is evaluated against the user or role on /user-attributes and /role-attributes, with the attribute under attributes, instead of against the attribute row.

### Features

* adopt confinity 3.0.0 features ([#4173](https://github.com/authup/authup/issues/4173)) ([b04cbc8](https://github.com/authup/authup/commit/b04cbc81bf21612ce0a19cc014fb3af937320d72)), refs [#4171](https://github.com/authup/authup/issues/4171)


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* **deps:** bump the minorandpatch group across 1 directory with 14 updates ([#4194](https://github.com/authup/authup/issues/4194)) ([2e995ef](https://github.com/authup/authup/commit/2e995ef644c5248f8748f4c3112423c14e95fed5))
* **deps:** bump the minorandpatch group with 2 updates ([#4203](https://github.com/authup/authup/issues/4203)) ([fc1426a](https://github.com/authup/authup/commit/fc1426ae352bd64641953fd36bdd544c49246f29))
* judge custom attributes on their owner and close smaller hardening gaps ([#4209](https://github.com/authup/authup/issues/4209)) ([1acb074](https://github.com/authup/authup/commit/1acb074f939cf582fef14c9f379fa207fbfe3167))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/core-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/errors bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/server-account-console bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/server-admin-console bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/server-auth-console bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/server-config bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/server-console-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/server-core bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/specs bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

<details><summary>1.0.0-beta.83</summary>

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* **deps:** bump the minorandpatch group with 2 updates ([#4203](https://github.com/authup/authup/issues/4203)) ([fc1426a](https://github.com/authup/authup/commit/fc1426ae352bd64641953fd36bdd544c49246f29))
* ensure consistent version for release ([eed7d2f](https://github.com/authup/authup/commit/eed7d2f5e2e3ca6cd5cb9e52d40ea956be07c8ed))
* harden the userinfo path check, session-token list and password recovery ([#4200](https://github.com/authup/authup/issues/4200)) ([abb2f03](https://github.com/authup/authup/commit/abb2f03812837fa38df7e1691d100b05154eb985))
* **server-core:** deliver events after the commit and finish failed session revocations ([#4219](https://github.com/authup/authup/issues/4219)) ([46c46da](https://github.com/authup/authup/commit/46c46da4a62ece25f5f1c6c1f540d1716bb95423))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/server-config bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
</details>

---
This PR was generated with [Release Please](https://github.com/googleapis/release-please). See [documentation](https://github.com/googleapis/release-please#release-please).