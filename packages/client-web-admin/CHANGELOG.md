# Changelog

## [1.0.0-beta.84](https://github.com/authup/authup/compare/v1.0.0-beta.83...v1.0.0-beta.84) (2027-01-01)


### ⚠ BREAKING CHANGES

* **client-web-kit:** deny a permission check whose realm is undefined
* **server-core:** `usePermissionCheck` denies while a passed `realm` is `undefined`

### Features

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
    * @authup/client-web-components bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/client-web-kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/core-http-kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/core-kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/i18n bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/specs bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84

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
