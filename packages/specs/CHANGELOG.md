# Changelog

## [1.0.0-beta.84](https://github.com/authup/authup/compare/v1.0.0-beta.83...v1.0.0-beta.84) (2027-01-01)


### Bug Fixes

* ensure consistent version for release ([2a0278e](https://github.com/authup/authup/commit/2a0278ea2c8df5f6055b25fdbb9b426b64115a48))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* ensure consistent version for release ([eed7d2f](https://github.com/authup/authup/commit/eed7d2f5e2e3ca6cd5cb9e52d40ea956be07c8ed))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83

## [1.0.0-beta.82](https://github.com/authup/authup/compare/v1.0.0-beta.81...v1.0.0-beta.82) (2026-12-21)


### Bug Fixes

* ensure consistent version for release ([c8ee10a](https://github.com/authup/authup/commit/c8ee10a65aa8fd71243482841aaec320312b8102))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82

## [1.0.0-beta.81](https://github.com/authup/authup/compare/v1.0.0-beta.80...v1.0.0-beta.81) (2026-12-21)


### ⚠ BREAKING CHANGES

* follow openid connect for scopes, claims and endpoints ([#4139](https://github.com/authup/authup/issues/4139))
* GET / no longer redirects an API client to the status document. Read /.well-known/authup-configuration instead. /authorize refuses the plain code_challenge_method and a code_challenge without a method. OAuth2AuthorizationCodeChallengeMethod.PLAIN is removed from the specs package.

### Features

* add a client_name token claim and regroup the access package ([#4145](https://github.com/authup/authup/issues/4145)) ([acf484c](https://github.com/authup/authup/commit/acf484c642060d72ff2d0eb021c5771dd8dd422e))
* redirect GET / to the landing page and require S256 for PKCE ([#4127](https://github.com/authup/authup/issues/4127)) ([4acc0c0](https://github.com/authup/authup/commit/4acc0c0f74614056b4acaf86e1eadd514763d777))


### Bug Fixes

* follow openid connect for scopes, claims and endpoints ([#4139](https://github.com/authup/authup/issues/4139)) ([d643855](https://github.com/authup/authup/commit/d6438552401c12204af9886cedaca0f768b2df82))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81

## [1.0.0-beta.80](https://github.com/authup/authup/compare/v1.0.0-beta.79...v1.0.0-beta.80) (2026-12-17)


### Bug Fixes

* ensure consistent version for release ([60d30b5](https://github.com/authup/authup/commit/60d30b5789ae2c1aeea900a4a542dba1cc3df089))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Bug Fixes

* ensure consistent version for release ([9cc084b](https://github.com/authup/authup/commit/9cc084b97606c93b9c56c3aeffe946a49063b742))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### Bug Fixes

* run dev from source and follow the color mode in native controls ([#3952](https://github.com/authup/authup/issues/3952)) ([8af549b](https://github.com/authup/authup/commit/8af549b606f23a54b3f22964343af72baf6c6bc3))
* **specs:** make OAuth2TokenGrantResponse.expires_in optional ([#3993](https://github.com/authup/authup/issues/3993)) ([13fbff3](https://github.com/authup/authup/commit/13fbff37ff5c8fbb9a648855980f262f32ec420c)), closes [#3988](https://github.com/authup/authup/issues/3988)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78

## [1.0.0-beta.77](https://github.com/authup/authup/compare/v1.0.0-beta.76...v1.0.0-beta.77) (2026-11-23)


### Bug Fixes

* **deps:** bump all dependencies except typescript and envix ([#3880](https://github.com/authup/authup/issues/3880)) ([7e85d52](https://github.com/authup/authup/commit/7e85d52b0e89e63f715aa80ab5469e3e0047c0f4))
* write explicit extensions on relative imports ([f08d954](https://github.com/authup/authup/commit/f08d954210d0da91b9513f416e863c2e230a61c0)), closes [#3843](https://github.com/authup/authup/issues/3843)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/kit bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77

## [1.0.0-beta.76](https://github.com/authup/authup/compare/v1.0.0-beta.75...v1.0.0-beta.76) (2026-11-13)


### Bug Fixes

* ensure consistent version for release ([bea871f](https://github.com/authup/authup/commit/bea871f21bd2c5ec6517e1e15171a9bf7b9d425a))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/kit bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76

## [1.0.0-beta.75](https://github.com/authup/authup/compare/v1.0.0-beta.74...v1.0.0-beta.75) (2026-11-12)


### Bug Fixes

* ensure consistent version for release ([aedbeca](https://github.com/authup/authup/commit/aedbeca2d6a4ac565e0af465752405204d783845))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/kit bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75

## [1.0.0-beta.74](https://github.com/authup/authup/compare/v1.0.0-beta.73...v1.0.0-beta.74) (2026-11-09)


### Features

* add rfc 8693 token exchange for delegated capability tokens ([#3802](https://github.com/authup/authup/issues/3802)) ([aa1fe5e](https://github.com/authup/authup/commit/aa1fe5eeb243b9bab0e3871596ea4518c89c4b4c))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/kit bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74

## [1.0.0-beta.73](https://github.com/authup/authup/compare/v1.0.0-beta.72...v1.0.0-beta.73) (2026-11-01)


### ⚠ BREAKING CHANGES

* All Authup packages now require Node.js >=26.0.0.

### Build System

* require Node.js 26 and upgrade eslint config ([af74365](https://github.com/authup/authup/commit/af74365e779dfac0bdda276bfb77b822f47730fa))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/kit bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73

## [1.0.0-beta.72](https://github.com/authup/authup/compare/v1.0.0-beta.71...v1.0.0-beta.72) (2026-10-27)


### Bug Fixes

* ensure consistent version for release ([93c44a5](https://github.com/authup/authup/commit/93c44a5a3d5b6f53b008ae64c4da4364ba1f7d25))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/kit bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72

## [1.0.0-beta.71](https://github.com/authup/authup/compare/v1.0.0-beta.70...v1.0.0-beta.71) (2026-10-20)


### Bug Fixes

* **core-http-kit:** reject token endpoint errors instead of refreshing ([#3759](https://github.com/authup/authup/issues/3759)) ([b54b8ef](https://github.com/authup/authup/commit/b54b8ef3be29b56fa5822b1512c7ddf353a6bcb2))
* ensure consistent version for release ([fef42da](https://github.com/authup/authup/commit/fef42da2ee5197d92d1196409b321826f36e7cc3))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/kit bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71

## [1.0.0-beta.70](https://github.com/authup/authup/compare/v1.0.0-beta.69...v1.0.0-beta.70) (2026-10-19)


### Bug Fixes

* ensure consistent version for release ([b483f08](https://github.com/authup/authup/commit/b483f08b23183dbfbe72f97c9f664a02a0cf7726))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/kit bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70

## [1.0.0-beta.69](https://github.com/authup/authup/compare/v1.0.0-beta.68...v1.0.0-beta.69) (2026-10-14)


### Bug Fixes

* beta.69 release blockers (rate limit, login throttle, helm worker, release-as) ([#3718](https://github.com/authup/authup/issues/3718)) ([240ddac](https://github.com/authup/authup/commit/240ddac038a39f731d31778a355bc62e4b17923d))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/kit bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69

## [1.0.0-beta.68](https://github.com/authup/authup/compare/v1.0.0-beta.67...v1.0.0-beta.68) (2026-09-25)


### Bug Fixes

* ensure consistent version for release ([45e6080](https://github.com/authup/authup/commit/45e6080bacdf9bc65874a0b65e420dd22bf1a5fd))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/kit bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68

## [1.0.0-beta.67](https://github.com/authup/authup/compare/v1.0.0-beta.66...v1.0.0-beta.67) (2026-09-24)


### Bug Fixes

* ensure consistent version for release ([101db34](https://github.com/authup/authup/commit/101db3427f1ab362bd0b4b4aad6c2b7e81f4e993))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/kit bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67

## [1.0.0-beta.66](https://github.com/authup/authup/compare/v1.0.0-beta.65...v1.0.0-beta.66) (2026-09-21)


### Features

* account-level locale and color mode preference ([#3622](https://github.com/authup/authup/issues/3622)) ([66b147c](https://github.com/authup/authup/commit/66b147ca95dd362b232a5806b5f7f181b576b02b))
* carry the RP's language and color mode into the hosted pages ([#3620](https://github.com/authup/authup/issues/3620)) ([31817c5](https://github.com/authup/authup/commit/31817c5abd9c7b13b2933f03d19625712d746a6c))
* device authorization grant (RFC 8628) ([#3587](https://github.com/authup/authup/issues/3587)) ([3ce3fd4](https://github.com/authup/authup/commit/3ce3fd42f4b506fc11087a41bfc2ebb1441cf238))
* expose complete authorization through introspection ([#3584](https://github.com/authup/authup/issues/3584)) ([3240951](https://github.com/authup/authup/commit/32409512c342f7e0cfd9a70eb638b5c9023da571))
* serve the authorization catalog at GET /authorization and the identity's grants on introspection ([#3588](https://github.com/authup/authup/issues/3588)) ([bd9b7d0](https://github.com/authup/authup/commit/bd9b7d03cf16de5fb4fbb3b866970e53de0a2416))


### Bug Fixes

* **server-core:** refuse a bearer issued to a client on POST /authorize and device approve ([#3611](https://github.com/authup/authup/issues/3611)) ([3755fac](https://github.com/authup/authup/commit/3755fac54fab80cf48c1cd8ce6e423ce3c12c423))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/kit bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66

## [1.0.0-beta.65](https://github.com/authup/authup/compare/v1.0.0-beta.64...v1.0.0-beta.65) (2026-09-08)


### Bug Fixes

* ensure consistent version for release ([c1532f7](https://github.com/authup/authup/commit/c1532f7c05fb1c81f7ee7745f4bacc9dccb35b5a))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/kit bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65

## [1.0.0-beta.64](https://github.com/authup/authup/compare/v1.0.0-beta.63...v1.0.0-beta.64) (2026-09-04)


### ⚠ BREAKING CHANGES

* **server-core,core-kit:** Client.scope and Client.rootUrl are gone from the domain type, the validator, the API payloads and the query schema, and the migration drops both columns with their data.
* `email_verified` no longer reflects `User.active`. Every existing user backfills to unverified, so a relying party gating on the claim stops matching until the addresses are verified again or an admin sets the field. Claims that mirror a nullable column are now omitted rather than answered as `null` on both introspection endpoints and in every id_token; test for absence rather than for `null`. `User` gains a required `emailVerified` property.

### Features

* **server-core,core-kit:** back-channel logout, locked user/client writes, client column cleanup ([#3540](https://github.com/authup/authup/issues/3540)) ([ba6215a](https://github.com/authup/authup/commit/ba6215ac28f07dec84cc829fdad9d02d8572d2d5))


### Bug Fixes

* email_verified gets a column of its own, and the OIDC claims get declared ([#3525](https://github.com/authup/authup/issues/3525)) ([05d2783](https://github.com/authup/authup/commit/05d2783b43eca4fc01adb1b7eba1d9989339cb19))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/kit bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64

## [1.0.0-beta.63](https://github.com/authup/authup/compare/v1.0.0-beta.62...v1.0.0-beta.63) (2026-08-20)


### ⚠ BREAKING CHANGES

* **client-web-kit:** `store.user` and the `USER_UPDATED` dispatcher payload narrow from `User` to `Pick<User, 'id' | 'name' | 'displayName'>`; a consumer reading any other field gets a compile error. The `user` cookie is no longer written, and a same-named cookie on the origin is deleted once per browser. The never-populated `OAuth2TokenPayload.sub_name` is removed.

### Bug Fixes

* **client-web-kit:** derive the session user from the token introspection ([#3481](https://github.com/authup/authup/issues/3481)) ([2a7bbb9](https://github.com/authup/authup/commit/2a7bbb97aac40a05a3e45afc009ea73f56f42735))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/kit bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63

## [1.0.0-beta.62](https://github.com/authup/authup/compare/v1.0.0-beta.61...v1.0.0-beta.62) (2026-08-18)


### Bug Fixes

* **server-core:** harden the federated login callback ([#3464](https://github.com/authup/authup/issues/3464)) ([d70de50](https://github.com/authup/authup/commit/d70de50e3121970e7647392c82ab24d44d42a32d))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/kit bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62

## [1.0.0-beta.61](https://github.com/authup/authup/compare/v1.0.0-beta.60...v1.0.0-beta.61) (2026-08-14)


### Bug Fixes

* ensure consistent version for release ([0369d9f](https://github.com/authup/authup/commit/0369d9f2d8fbb0ee7bf1d742af5b31e7a16f55e6))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/kit bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61

## [1.0.0-beta.60](https://github.com/authup/authup/compare/v1.0.0-beta.59...v1.0.0-beta.60) (2026-08-13)


### Bug Fixes

* redo the v1.0.0-beta.60 release with consistent versions ([#3444](https://github.com/authup/authup/issues/3444)) ([5c04dc8](https://github.com/authup/authup/commit/5c04dc8daf28a01037949d8cb17e1de67ba10e6b))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/kit bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60

## [1.0.0-beta.59](https://github.com/authup/authup/compare/v1.0.0-beta.58...v1.0.0-beta.59) (2026-08-04)


### Bug Fixes

* ensure consistent version for release ([95d42be](https://github.com/authup/authup/commit/95d42be70feeeab7fe45c7dc81638aedb0c4324b))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/kit bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59

## [1.0.0-beta.58](https://github.com/authup/authup/compare/v1.0.0-beta.57...v1.0.0-beta.58) (2026-07-31)


### Bug Fixes

* ensure consistent version for release ([d3d06f6](https://github.com/authup/authup/commit/d3d06f6a81a8fc548825bec9af551d0113eb2c89))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58
    * @authup/kit bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58

## [1.0.0-beta.57](https://github.com/authup/authup/compare/v1.0.0-beta.56...v1.0.0-beta.57) (2026-07-29)


### Bug Fixes

* **errors:** keep guard inheritance match for JSON-rehydrated errors ([#3331](https://github.com/authup/authup/issues/3331)) ([352fccc](https://github.com/authup/authup/commit/352fccc591be502f20b4928767f7457bea278e1c))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57
    * @authup/kit bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57

## [1.0.0-beta.56](https://github.com/authup/authup/compare/v1.0.0-beta.55...v1.0.0-beta.56) (2026-07-24)


### Bug Fixes

* ensure consistent version for release ([5dd90cd](https://github.com/authup/authup/commit/5dd90cdadacc0c1068ad46fb2dc3df4eb897e356))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56
    * @authup/kit bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56

## [1.0.0-beta.55](https://github.com/authup/authup/compare/v1.0.0-beta.54...v1.0.0-beta.55) (2026-07-24)


### Bug Fixes

* ensure consistent version for release ([a6670d2](https://github.com/authup/authup/commit/a6670d29697ae12dc697dd99112609cb40881927))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55
    * @authup/kit bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55

## [1.0.0-beta.54](https://github.com/authup/authup/compare/v1.0.0-beta.53...v1.0.0-beta.54) (2026-07-22)


### ⚠ BREAKING CHANGES

* robot accounts and the robot_credentials grant are removed; recreate machine identities as OAuth2 clients (client_credentials grant). Existing robot rows and their role/permission bindings are dropped without data migration.

### Bug Fixes

* ensure consistent version for release ([d0f3dd2](https://github.com/authup/authup/commit/d0f3dd2ef93054ac7b677cf0fb26bbe8e64771bd))


### Code Refactoring

* remove robot entity in favor of clients ([#3275](https://github.com/authup/authup/issues/3275)) ([800684d](https://github.com/authup/authup/commit/800684dc9a620652b210baf16c50fb34e54bb224))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.53 to ^1.0.0-beta.54
    * @authup/kit bumped from ^1.0.0-beta.53 to ^1.0.0-beta.54

## [1.0.0-beta.53](https://github.com/authup/authup/compare/v1.0.0-beta.52...v1.0.0-beta.53) (2026-07-17)


### ⚠ BREAKING CHANGES

* replace Client.is_confidential with auth_method and token_binding_method.

### Features

* add OAuth mutual TLS authentication ([#3261](https://github.com/authup/authup/issues/3261)) ([d3d88c6](https://github.com/authup/authup/commit/d3d88c6942059bf1a460d41f0a19c31932893b1c))
* authorize access policy + persisted per-scope consent ([#3246](https://github.com/authup/authup/issues/3246)) ([b4b96c7](https://github.com/authup/authup/commit/b4b96c74e0bec4d332c39f5477744aa8cca1d44f))
* mfa authenticator devices - totp + recovery codes ([#3232](https://github.com/authup/authup/issues/3232)) ([6d0422a](https://github.com/authup/authup/commit/6d0422a44a1205267dfb7fdb7e395147277c58dd))
* publish imported key certificates in JWKS ([#3257](https://github.com/authup/authup/issues/3257)) ([e59a075](https://github.com/authup/authup/commit/e59a0753bc2d7264ed4ad9dfa2a797d787d5a359))
* realm key store - zero-config mfa seed encryption + optional secrets kek ([#3255](https://github.com/authup/authup/issues/3255)) ([090998f](https://github.com/authup/authup/commit/090998fa08256a981a0dde50e5eb5eb85e75b6ce))
* session auth-method recording with amr/acr claims + step-up ([#3233](https://github.com/authup/authup/issues/3233)) ([fc561a9](https://github.com/authup/authup/commit/fc561a92d7516d571d44198eb2a989a945abed57))


### Bug Fixes

* complete fresh email/webauthn-only mfa logins via a pending ticket ([#3244](https://github.com/authup/authup/issues/3244)) ([fe28588](https://github.com/authup/authup/commit/fe2858810e47af248b677db47816daa7a50294ff))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53
    * @authup/kit bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53

## [1.0.0-beta.52](https://github.com/authup/authup/compare/v1.0.0-beta.51...v1.0.0-beta.52) (2026-07-11)


### ⚠ BREAKING CHANGES

* master-realm admins can no longer authorize into another realm's app via the built-in web client (login_required at /authorize, invalid_grant at /token). Previously-issued cross-realm artifacts were malformed, so intentional reliance is implausible; use realm-local accounts.
* all in-flight refresh tokens are invalidated on upgrade (the new table is empty), so active users sign in again once. The default access-token lifetime drops from 3600s to 900s.

### Features

* accept oidc prompt params and add auth_time/sid id_token claims ([#3195](https://github.com/authup/authup/issues/3195)) ([10da494](https://github.com/authup/authup/commit/10da494077471ee5b0e54aab24f3ab03610159ae))
* add rp-initiated logout (end_session_endpoint) ([#3196](https://github.com/authup/authup/issues/3196)) ([865520c](https://github.com/authup/authup/commit/865520c245504d731b4f65e5d5688d6a447c72ad))
* configurable scope for oauth2/oidc identity providers ([#3226](https://github.com/authup/authup/issues/3226)) ([9449339](https://github.com/authup/authup/commit/94493396bc95070c300fe5da4e09bdd27073c31f))
* realm-bind the authorize and token flow ([#3194](https://github.com/authup/authup/issues/3194)) ([b7fc25c](https://github.com/authup/authup/commit/b7fc25c162f20db2b7d28448719c08b5a5e27211))
* rotate refresh tokens with replay detection and family revocation ([#3186](https://github.com/authup/authup/issues/3186)) ([8595c35](https://github.com/authup/authup/commit/8595c355a48da1ab9d80fdc94be7f4ecf48c307c))
* security hardening quick wins ([#3227](https://github.com/authup/authup/issues/3227)) ([fce2e60](https://github.com/authup/authup/commit/fce2e600fc0bc0cafe4a5f1602dc887167bca630))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52
    * @authup/kit bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52

## [1.0.0-beta.51](https://github.com/authup/authup/compare/v1.0.0-beta.50...v1.0.0-beta.51) (2026-07-02)


### Bug Fixes

* **deps:** normalize peer/dependency/dev classification across packages ([#3172](https://github.com/authup/authup/issues/3172)) ([c09f383](https://github.com/authup/authup/commit/c09f38315e5c569990b6540baf87cef0f3d8b663))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51
    * @authup/kit bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51

## [1.0.0-beta.50](https://github.com/authup/authup/compare/v1.0.0-beta.49...v1.0.0-beta.50) (2026-06-24)


### ⚠ BREAKING CHANGES

* **deps:** node >= 22.13 is now required; node 20 is no longer supported.

### Bug Fixes

* ensure consistent version for release ([5554980](https://github.com/authup/authup/commit/55549808f266eaab8599018107c0fc1afb9f8e48))


### Miscellaneous Chores

* **deps:** upgrade hapic to v3, @hapic/oauth2 to v4, require node &gt;= 22 ([#3134](https://github.com/authup/authup/issues/3134)) ([07503bc](https://github.com/authup/authup/commit/07503bc87b43227cf1b5e03573242d22722a0b08))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50
    * @authup/kit bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50
    * @authup/kit bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50

## [1.0.0-beta.49](https://github.com/authup/authup/compare/v1.0.0-beta.48...v1.0.0-beta.49) (2026-06-13)


### Bug Fixes

* ensure consistent version for release ([eb1cfcf](https://github.com/authup/authup/commit/eb1cfcfd676322fd6abb48f0a2f5ebfca5e146ad))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49
    * @authup/kit bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49
    * @authup/kit bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49

## [1.0.0-beta.48](https://github.com/authup/authup/compare/v1.0.0-beta.47...v1.0.0-beta.48) (2026-06-12)


### Bug Fixes

* ensure consistent version for release ([fc8dae6](https://github.com/authup/authup/commit/fc8dae6050e84e190f977999abdc5d54070daa3c))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48
    * @authup/kit bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48
    * @authup/kit bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48

## [1.0.0-beta.47](https://github.com/authup/authup/compare/v1.0.0-beta.46...v1.0.0-beta.47) (2026-06-12)


### Bug Fixes

* ensure consistent version for release ([15b08e3](https://github.com/authup/authup/commit/15b08e33c6475c68f3c950da537b14eab7ddaae4))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47
    * @authup/kit bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47
    * @authup/kit bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47

## [1.0.0-beta.46](https://github.com/authup/authup/compare/v1.0.0-beta.45...v1.0.0-beta.46) (2026-06-09)


### Bug Fixes

* ensure consistent version for release ([99f858b](https://github.com/authup/authup/commit/99f858b94e75e3c21c8293333aba53e8adbfbcdc))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46
    * @authup/kit bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46
    * @authup/kit bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46

## [1.0.0-beta.45](https://github.com/authup/authup/compare/v1.0.0-beta.44...v1.0.0-beta.45) (2026-06-09)


### Bug Fixes

* ensure consistent version for release ([86e35f4](https://github.com/authup/authup/commit/86e35f476e4c213b434909098399f73fd59f2b77))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45
    * @authup/kit bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45
    * @authup/kit bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45

## [1.0.0-beta.44](https://github.com/authup/authup/compare/v1.0.0-beta.42...v1.0.0-beta.44) (2026-06-07)


### Bug Fixes

* ensure consistent version for release ([5159a23](https://github.com/authup/authup/commit/5159a233a5978bc910119b68f27130e0c2d570a7))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.42 to ^1.0.0-beta.44
    * @authup/kit bumped from ^1.0.0-beta.42 to ^1.0.0-beta.44
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.42 to ^1.0.0-beta.44
    * @authup/kit bumped from ^1.0.0-beta.42 to ^1.0.0-beta.44

## [1.0.0-beta.42](https://github.com/authup/authup/compare/v1.0.0-beta.41...v1.0.0-beta.42) (2026-05-15)


### ⚠ BREAKING CHANGES

* **oauth2:** split OAuth2Error into spec-aligned subclasses ([#3054](https://github.com/authup/authup/issues/3054))
* **errors:** decouple AuthupError from @ebec/http, add inheritance-aware duck guards ([#3041](https://github.com/authup/authup/issues/3041))

### Bug Fixes

* ensure consistent version for release ([183b5dd](https://github.com/authup/authup/commit/183b5dd882b1ed5a27212a0051648850e7693917))


### Code Refactoring

* **errors:** decouple AuthupError from @ebec/http, add inheritance-aware duck guards ([#3041](https://github.com/authup/authup/issues/3041)) ([058c503](https://github.com/authup/authup/commit/058c503b615dc1eeb9728908ab4817b53fd24f23))
* **oauth2:** split OAuth2Error into spec-aligned subclasses ([#3054](https://github.com/authup/authup/issues/3054)) ([c40a37b](https://github.com/authup/authup/commit/c40a37bf5bbc065dfab95cba40bbff94f2b720f4))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.41 to ^1.0.0-beta.42
    * @authup/kit bumped from ^1.0.0-beta.41 to ^1.0.0-beta.42
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.41 to ^1.0.0-beta.42
    * @authup/kit bumped from ^1.0.0-beta.41 to ^1.0.0-beta.42

## [1.0.0-beta.41](https://github.com/authup/authup/compare/v1.0.0-beta.40...v1.0.0-beta.41) (2026-05-08)


### Features

* **core-http-kit, server-core:** typed request/response signatures f… ([#3036](https://github.com/authup/authup/issues/3036)) ([b111d66](https://github.com/authup/authup/commit/b111d66212be41f97116b2eb83f9cbf1e3808dd3))
* **server-core:** migrate to routup v5 + swagger split ([#3030](https://github.com/authup/authup/issues/3030)) ([d14ae3a](https://github.com/authup/authup/commit/d14ae3a1b333ece7093a4275d6028a024d98307b))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.40 to ^1.0.0-beta.41
    * @authup/kit bumped from ^1.0.0-beta.40 to ^1.0.0-beta.41
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.40 to ^1.0.0-beta.41
    * @authup/kit bumped from ^1.0.0-beta.40 to ^1.0.0-beta.41

## [1.0.0-beta.40](https://github.com/authup/authup/compare/v1.0.0-beta.39...v1.0.0-beta.40) (2026-04-30)


### Bug Fixes

* ensure consistent version for release ([c8da21d](https://github.com/authup/authup/commit/c8da21d2db725ab437dc3f5a976f8ea453014cbc))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.39 to ^1.0.0-beta.40
    * @authup/kit bumped from ^1.0.0-beta.39 to ^1.0.0-beta.40
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.39 to ^1.0.0-beta.40
    * @authup/kit bumped from ^1.0.0-beta.39 to ^1.0.0-beta.40

## [1.0.0-beta.39](https://github.com/authup/authup/compare/v1.0.0-beta.38...v1.0.0-beta.39) (2026-04-29)


### Bug Fixes

* enforce OAuth2 client authentication and PKCE per RFC 6749/7636 ([#3020](https://github.com/authup/authup/issues/3020)) ([bac38b1](https://github.com/authup/authup/commit/bac38b1f0c9368b6190fc872f146c4c4dae1b3fe))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.38 to ^1.0.0-beta.39
    * @authup/kit bumped from ^1.0.0-beta.38 to ^1.0.0-beta.39
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.38 to ^1.0.0-beta.39
    * @authup/kit bumped from ^1.0.0-beta.38 to ^1.0.0-beta.39

## [1.0.0-beta.38](https://github.com/authup/authup/compare/v1.0.0-beta.37...v1.0.0-beta.38) (2026-04-28)


### Features

* include realm_access and global_access role claims in access to… ([#3013](https://github.com/authup/authup/issues/3013)) ([5a1d322](https://github.com/authup/authup/commit/5a1d322092a6d2cbffc9091b1a06295cee0ec772))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.37 to ^1.0.0-beta.38
    * @authup/kit bumped from ^1.0.0-beta.37 to ^1.0.0-beta.38
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.37 to ^1.0.0-beta.38
    * @authup/kit bumped from ^1.0.0-beta.37 to ^1.0.0-beta.38

## [1.0.0-beta.37](https://github.com/authup/authup/compare/v1.0.0-beta.36...v1.0.0-beta.37) (2026-04-23)


### Bug Fixes

* ensure consistent version for release ([642b0e2](https://github.com/authup/authup/commit/642b0e23a21d707cc9b389cd0eb824af487bd4ce))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.36 to ^1.0.0-beta.37
    * @authup/kit bumped from ^1.0.0-beta.36 to ^1.0.0-beta.37
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.36 to ^1.0.0-beta.37
    * @authup/kit bumped from ^1.0.0-beta.36 to ^1.0.0-beta.37

## [1.0.0-beta.36](https://github.com/authup/authup/compare/v1.0.0-beta.35...v1.0.0-beta.36) (2026-04-22)


### Bug Fixes

* touched files for release ([596b32f](https://github.com/authup/authup/commit/596b32ffc540b49e7deed6260714438397f65dbd))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.35 to ^1.0.0-beta.36
    * @authup/kit bumped from ^1.0.0-beta.35 to ^1.0.0-beta.36
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.35 to ^1.0.0-beta.36
    * @authup/kit bumped from ^1.0.0-beta.35 to ^1.0.0-beta.36

## [1.0.0-beta.35](https://github.com/authup/authup/compare/v1.0.0-beta.34...v1.0.0-beta.35) (2026-04-16)


### Bug Fixes

* ensure consistent version for release ([e11b6c9](https://github.com/authup/authup/commit/e11b6c9050127d1651ecf5f5ea3ac10b05208111))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.34 to ^1.0.0-beta.35
    * @authup/kit bumped from ^1.0.0-beta.34 to ^1.0.0-beta.35
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.34 to ^1.0.0-beta.35
    * @authup/kit bumped from ^1.0.0-beta.34 to ^1.0.0-beta.35

## [1.0.0-beta.34](https://github.com/authup/authup/compare/v1.0.0-beta.33...v1.0.0-beta.34) (2026-04-15)


### Bug Fixes

* ensure consistent version for release ([b2327b0](https://github.com/authup/authup/commit/b2327b033bd988b95a901d47e16e598cd7270999))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.33 to ^1.0.0-beta.34
    * @authup/kit bumped from ^1.0.0-beta.33 to ^1.0.0-beta.34
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.33 to ^1.0.0-beta.34
    * @authup/kit bumped from ^1.0.0-beta.33 to ^1.0.0-beta.34

## [1.0.0-beta.33](https://github.com/authup/authup/compare/v1.0.0-beta.32...v1.0.0-beta.33) (2026-04-15)


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 7 updates ([#2961](https://github.com/authup/authup/issues/2961)) ([3422973](https://github.com/authup/authup/commit/342297313ec1d76d2d367551e1e0bc484a66d158))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.32 to ^1.0.0-beta.33
    * @authup/kit bumped from ^1.0.0-beta.32 to ^1.0.0-beta.33
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.32 to ^1.0.0-beta.33
    * @authup/kit bumped from ^1.0.0-beta.32 to ^1.0.0-beta.33

## [1.0.0-beta.32](https://github.com/authup/authup/compare/v1.0.0-beta.31...v1.0.0-beta.32) (2026-03-30)


### Bug Fixes

* enhance keywoards in package.json ([c45d1fc](https://github.com/authup/authup/commit/c45d1fcd8705192a4d8365ba70772e47f0f23497))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.31 to ^1.0.0-beta.32
    * @authup/kit bumped from ^1.0.0-beta.31 to ^1.0.0-beta.32
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.31 to ^1.0.0-beta.32
    * @authup/kit bumped from ^1.0.0-beta.31 to ^1.0.0-beta.32

## [1.0.0-beta.31](https://github.com/authup/authup/compare/v1.0.0-beta.30...v1.0.0-beta.31) (2026-03-29)


### Bug Fixes

* touch files for version bump ([049737e](https://github.com/authup/authup/commit/049737ed3a6af5f3f7b4b7038e2790fdc5fad2b2))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.30 to ^1.0.0-beta.31
    * @authup/kit bumped from ^1.0.0-beta.30 to ^1.0.0-beta.31
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.30 to ^1.0.0-beta.31
    * @authup/kit bumped from ^1.0.0-beta.30 to ^1.0.0-beta.31

## [1.0.0-beta.30](https://github.com/authup/authup/compare/v1.0.0-beta.29...v1.0.0-beta.30) (2026-02-26)


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 23 updates ([#2856](https://github.com/authup/authup/issues/2856)) ([b037a7a](https://github.com/authup/authup/commit/b037a7ac40b69067fb87db1f5d10562f59bda273))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.29 to ^1.0.0-beta.30
    * @authup/kit bumped from ^1.0.0-beta.29 to ^1.0.0-beta.30
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.29 to ^1.0.0-beta.30
    * @authup/kit bumped from ^1.0.0-beta.29 to ^1.0.0-beta.30

## [1.0.0-beta.29](https://github.com/authup/authup/compare/v1.0.0-beta.28...v1.0.0-beta.29) (2026-02-17)


### Bug Fixes

* **deps:** bump the majorprod group across 1 directory with 2 updates ([#2827](https://github.com/authup/authup/issues/2827)) ([2683f17](https://github.com/authup/authup/commit/2683f17f567333a46fe64616e40053a71b6e10b1))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.28 to ^1.0.0-beta.29
    * @authup/kit bumped from ^1.0.0-beta.28 to ^1.0.0-beta.29
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.28 to ^1.0.0-beta.29
    * @authup/kit bumped from ^1.0.0-beta.28 to ^1.0.0-beta.29

## [1.0.0-beta.28](https://github.com/authup/authup/compare/v1.0.0-beta.27...v1.0.0-beta.28) (2026-01-13)


### ⚠ BREAKING CHANGES

* require esm import capabilities
* ESM only

### Features

* generate and hash client secret if required ([#2800](https://github.com/authup/authup/issues/2800)) ([36debf9](https://github.com/authup/authup/commit/36debf9167a37a21086675f21c378d76b2582eed))
* session management ([#2785](https://github.com/authup/authup/issues/2785)) ([c035b11](https://github.com/authup/authup/commit/c035b118ccdfc76ee61249ebeb4ee149f6792acb))


### Bug Fixes

* migrate from jest to vitest ([#2754](https://github.com/authup/authup/issues/2754)) ([191fd23](https://github.com/authup/authup/commit/191fd23035ee31eeca444f6d2165256a4f79ae72))
* normalize scope names to lower-case + renamed client-scope to scope repo ([cb5e23b](https://github.com/authup/authup/commit/cb5e23b39e8313f7068fdae10be3c83322f47cdd))
* use strict mode in server-kit package ([10bda02](https://github.com/authup/authup/commit/10bda02615ddbad44dc8e9db6c76790aae87a4f5))


### Miscellaneous Chores

* set min node engine version ([2d6e8a7](https://github.com/authup/authup/commit/2d6e8a794b731ccaa73f3da8c4e0e81fd1178a58))


### Code Refactoring

* migrated to esm only packages ([f988074](https://github.com/authup/authup/commit/f9880742e8fa6487afaf5878aedc520b37622a37))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.27 to ^1.0.0-beta.28
    * @authup/kit bumped from ^1.0.0-beta.27 to ^1.0.0-beta.28
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.27 to ^1.0.0-beta.28
    * @authup/kit bumped from ^1.0.0-beta.27 to ^1.0.0-beta.28

## [1.0.0-beta.27](https://github.com/authup/authup/compare/v1.0.0-beta.26...v1.0.0-beta.27) (2025-07-17)


### Features

* refactored internal scope handling & authorize error formatting ([#2676](https://github.com/authup/authup/issues/2676)) ([9444ec2](https://github.com/authup/authup/commit/9444ec23a12e00c3397eda2bb28cbc08193f9a69))
* track authroization through idp redirect & callback ([#2669](https://github.com/authup/authup/issues/2669)) ([5cab0f4](https://github.com/authup/authup/commit/5cab0f405c2d9361f62d1aeb03f83fe8e23c7326))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.26 to ^1.0.0-beta.27
    * @authup/kit bumped from ^1.0.0-beta.26 to ^1.0.0-beta.27
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.26 to ^1.0.0-beta.27
    * @authup/kit bumped from ^1.0.0-beta.26 to ^1.0.0-beta.27

## [1.0.0-beta.26](https://github.com/authup/authup/compare/v1.0.0-beta.25...v1.0.0-beta.26) (2025-04-14)


### Bug Fixes

* add e-mail to LICENSE file + set next version ([004ee6a](https://github.com/authup/authup/commit/004ee6a2a7fb93506535c8baeebff5981667036a))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.25 to ^1.0.0-beta.26
    * @authup/kit bumped from ^1.0.0-beta.25 to ^1.0.0-beta.26
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.25 to ^1.0.0-beta.26
    * @authup/kit bumped from ^1.0.0-beta.25 to ^1.0.0-beta.26

## [1.0.0-beta.25](https://github.com/authup/authup/compare/v1.0.0-beta.24...v1.0.0-beta.25) (2025-04-08)


### Features

* correct client usage in security context ([#2579](https://github.com/authup/authup/issues/2579)) ([26f0118](https://github.com/authup/authup/commit/26f0118184c98bf04f499d19526b1cf0d034cad6))


### Bug Fixes

* update year range in LICENSE file ([8dd6da9](https://github.com/authup/authup/commit/8dd6da98cbfd8f910397de7391402af1e7517cc9))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.24 to ^1.0.0-beta.25
    * @authup/kit bumped from ^1.0.0-beta.24 to ^1.0.0-beta.25
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.24 to ^1.0.0-beta.25
    * @authup/kit bumped from ^1.0.0-beta.24 to ^1.0.0-beta.25

## [1.0.0-beta.24](https://github.com/authup/authup/compare/v1.0.0-beta.23...v1.0.0-beta.24) (2025-01-18)


### Features

* refactor & split security package ([#2551](https://github.com/authup/authup/issues/2551)) ([1b38eed](https://github.com/authup/authup/commit/1b38eed204658cdde11b92f93027b843f47f43bf))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.23 to ^1.0.0-beta.24
    * @authup/kit bumped from ^1.0.0-beta.23 to ^1.0.0-beta.24
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.23 to ^1.0.0-beta.24
    * @authup/kit bumped from ^1.0.0-beta.23 to ^1.0.0-beta.24
