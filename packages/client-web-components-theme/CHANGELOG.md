# Changelog

## [1.0.0-beta.84](https://github.com/authup/authup/compare/v1.0.0-beta.83...v1.0.0-beta.84) (2027-01-01)


### Bug Fixes

* ensure consistent version for release ([2a0278e](https://github.com/authup/authup/commit/2a0278ea2c8df5f6055b25fdbb9b426b64115a48))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-admin bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/client-web-components bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84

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

## [1.0.0-beta.82](https://github.com/authup/authup/compare/v1.0.0-beta.81...v1.0.0-beta.82) (2026-12-21)


### Bug Fixes

* ensure consistent version for release ([c8ee10a](https://github.com/authup/authup/commit/c8ee10a65aa8fd71243482841aaec320312b8102))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-components bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82

## [1.0.0-beta.81](https://github.com/authup/authup/compare/v1.0.0-beta.80...v1.0.0-beta.81) (2026-12-21)


### ⚠ BREAKING CHANGES

* **client-web-components:** AEntityDataView is AEntityCollectionView, useEntityDataView / provideDataViewStore are useEntityCollectionView / provideEntityCollectionViewStore, EventDataViewField is EventViewField. AEntityCollectionView takes a `body` slot instead of `columns` and cell slots. ARealmSwitcher drops `mode`, ARealmPicker drops `recentIds`.
* show owners and browse definitions by folder in the admin console ([#4134](https://github.com/authup/authup/issues/4134))

### Features

* **client-web-components:** entity collection views with a table/grid switch ([#4159](https://github.com/authup/authup/issues/4159)) ([48d3370](https://github.com/authup/authup/commit/48d3370f5081ef459c8da2ad6edea485713b750c)), refs [#4160](https://github.com/authup/authup/issues/4160)
* show owners and browse definitions by folder in the admin console ([#4134](https://github.com/authup/authup/issues/4134)) ([ea414a5](https://github.com/authup/authup/commit/ea414a5fb33e277ea57b7d16e530d048dbc62c86))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-components bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81

## [1.0.0-beta.80](https://github.com/authup/authup/compare/v1.0.0-beta.79...v1.0.0-beta.80) (2026-12-17)


### Bug Fixes

* ensure consistent version for release ([60d30b5](https://github.com/authup/authup/commit/60d30b5789ae2c1aeea900a4a542dba1cc3df089))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-components bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Bug Fixes

* ensure consistent version for release ([9cc084b](https://github.com/authup/authup/commit/9cc084b97606c93b9c56c3aeffe946a49063b742))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-components bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### ⚠ BREAKING CHANGES

* **client-web-components:** AJunctionAssignDialog is no longer exported; the assign dialog of AJunctionAssignments comes from @vuecs/assignments, which is a new peer dependency together with @vuecs/table-card. A host translates its labels by spreading buildAssignmentDefaults() into the defaults of app.use(vuecs, ...).
* **client-admin-console:** @authup/i18n drops the unused TranslatorTranslationCommonKey members LOCKED, NOT_LOCKED and EMAIL_NOT_VERIFIED.
* **client-admin-console:** the per-junction assignment components (AClientPermissionAssignments, AUserRoleAssignment and the rest of both families for client-permission, client-role, client-scope, permission-client, permission-policy, permission-role, permission-user, role-client, role-permission, role-user, scope-client, user-permission and user-role) are removed. Use the entity data views with a junction filter instead. AIdentityProviderRoleAssignments stays: a role mapping carries a claim condition the data views cannot edit.
* components, buildVuecsInstallOptions, the form defaults and the components option of install() are no longer exported by @authup/client-web-kit. Import them from @authup/client-web-components and register global components with its install(app, { components }). Replace @authup/client-web-kit-theme with @authup/client-web-components-theme (clientWebKitTheme is now clientWebComponentsTheme).

### Features

* **client-admin-console:** check permissions and section the record overviews ([#3962](https://github.com/authup/authup/issues/3962)) ([33448df](https://github.com/authup/authup/commit/33448dfc3fc199954a538a08428db6f5981d1580))
* **client-admin-console:** live URL generator, cross-realm performer filter, permission check data ([#3971](https://github.com/authup/authup/issues/3971)) ([9cb5081](https://github.com/authup/authup/commit/9cb50818440bb182fc50a79a9fe60d6b1c2490a5))
* **client-web-components:** host-defined form section layout and order ([#3984](https://github.com/authup/authup/issues/3984)) ([affef3d](https://github.com/authup/authup/commit/affef3dece17fdfe16ffeaf2a010c618f0bacab2))
* **client-web-components:** realm switcher at the top of the admin sidebar ([#3998](https://github.com/authup/authup/issues/3998)) ([0d1893a](https://github.com/authup/authup/commit/0d1893a1531fa02404b605f8eb2fa1db37010cb7))
* rapiq filter syntax and url page state in data views, bump vuecs ([#4010](https://github.com/authup/authup/issues/4010)) ([e74e0bb](https://github.com/authup/authup/commit/e74e0bbaeb5d3178de495b486a87d9f7100e14cb))
* serve a landing page to browsers at GET / ([#4006](https://github.com/authup/authup/issues/4006)) ([57a86b9](https://github.com/authup/authup/commit/57a86b95eae89efe7cb61cdad24fd8598d841744))
* split the components out of client-web-kit into client-web-components ([#3960](https://github.com/authup/authup/issues/3960)) ([2d439d3](https://github.com/authup/authup/commit/2d439d394c2afcc3497694fe17114d93e3f1c372))


### Bug Fixes

* adopt vuecs, vite and hapic features ([#4043](https://github.com/authup/authup/issues/4043)) ([e73c5f5](https://github.com/authup/authup/commit/e73c5f5460caeca8761262ab4e636e9466e46e33)), closes [#4001](https://github.com/authup/authup/issues/4001)


### Code Refactoring

* **client-web-components:** adopt the released vuecs components ([#3987](https://github.com/authup/authup/issues/3987)) ([2a31cd6](https://github.com/authup/authup/commit/2a31cd633929a7187108f5f090d629c3cc2fa4c2))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-components bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78

## [1.0.0-beta.77](https://github.com/authup/authup/compare/v1.0.0-beta.76...v1.0.0-beta.77) (2026-11-23)


### ⚠ BREAKING CHANGES

* APathPicker, APolicyPicker, AClientPicker and ARealmPicker (the form picker) are renamed to AForm<Entity>Picker; ARealmGrid is renamed to ARealmPicker.

### Features

* bump rapiq and vuecs, adopt their new features ([#3898](https://github.com/authup/authup/issues/3898)) ([83d9bcb](https://github.com/authup/authup/commit/83d9bcba1c05d12a0126b1b557082a89f20d2774))
* encode kit path ids, realm picker layouts, error and cache fixes ([#3900](https://github.com/authup/authup/issues/3900)) ([4245ac2](https://github.com/authup/authup/commit/4245ac22ef95120853b38a00c40391546ac2d4e0))


### Bug Fixes

* **deps:** bump all dependencies except typescript and envix ([#3880](https://github.com/authup/authup/issues/3880)) ([7e85d52](https://github.com/authup/authup/commit/7e85d52b0e89e63f715aa80ab5469e3e0047c0f4))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77

## [1.0.0-beta.76](https://github.com/authup/authup/compare/v1.0.0-beta.75...v1.0.0-beta.76) (2026-11-13)


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 38 updates ([#3837](https://github.com/authup/authup/issues/3837)) ([ec11818](https://github.com/authup/authup/commit/ec11818f5d5cd6aa35bc3a1948e8173fce4027e4))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76

## [1.0.0-beta.75](https://github.com/authup/authup/compare/v1.0.0-beta.74...v1.0.0-beta.75) (2026-11-12)


### Bug Fixes

* ensure consistent version for release ([aedbeca](https://github.com/authup/authup/commit/aedbeca2d6a4ac565e0af465752405204d783845))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75

## [1.0.0-beta.74](https://github.com/authup/authup/compare/v1.0.0-beta.73...v1.0.0-beta.74) (2026-11-09)


### Bug Fixes

* ensure consistent version for release ([8fed879](https://github.com/authup/authup/commit/8fed8790f6079a83f552d5859d60642cc38cf383))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74

## [1.0.0-beta.73](https://github.com/authup/authup/compare/v1.0.0-beta.72...v1.0.0-beta.73) (2026-11-01)


### ⚠ BREAKING CHANGES

* All Authup packages now require Node.js >=26.0.0.

### Build System

* require Node.js 26 and upgrade eslint config ([af74365](https://github.com/authup/authup/commit/af74365e779dfac0bdda276bfb77b822f47730fa))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73

## [1.0.0-beta.72](https://github.com/authup/authup/compare/v1.0.0-beta.71...v1.0.0-beta.72) (2026-10-27)


### Bug Fixes

* ensure consistent version for release ([93c44a5](https://github.com/authup/authup/commit/93c44a5a3d5b6f53b008ae64c4da4364ba1f7d25))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72

## [1.0.0-beta.71](https://github.com/authup/authup/compare/v1.0.0-beta.70...v1.0.0-beta.71) (2026-10-20)


### Bug Fixes

* ensure consistent version for release ([fef42da](https://github.com/authup/authup/commit/fef42da2ee5197d92d1196409b321826f36e7cc3))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71

## [1.0.0-beta.70](https://github.com/authup/authup/compare/v1.0.0-beta.69...v1.0.0-beta.70) (2026-10-19)


### Bug Fixes

* ensure consistent version for release ([b483f08](https://github.com/authup/authup/commit/b483f08b23183dbfbe72f97c9f664a02a0cf7726))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70

## [1.0.0-beta.69](https://github.com/authup/authup/compare/v1.0.0-beta.68...v1.0.0-beta.69) (2026-10-14)


### Bug Fixes

* beta.69 release blockers (rate limit, login throttle, helm worker, release-as) ([#3718](https://github.com/authup/authup/issues/3718)) ([240ddac](https://github.com/authup/authup/commit/240ddac038a39f731d31778a355bc62e4b17923d))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69

## [1.0.0-beta.68](https://github.com/authup/authup/compare/v1.0.0-beta.67...v1.0.0-beta.68) (2026-09-25)


### Bug Fixes

* ensure consistent version for release ([45e6080](https://github.com/authup/authup/commit/45e6080bacdf9bc65874a0b65e420dd22bf1a5fd))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68

## [1.0.0-beta.67](https://github.com/authup/authup/compare/v1.0.0-beta.66...v1.0.0-beta.67) (2026-09-24)


### Features

* organize users and clients in per-realm folders (paths) ([#3615](https://github.com/authup/authup/issues/3615)) ([672a92a](https://github.com/authup/authup/commit/672a92a574340b31b7558d8d8f17a9c89d018647))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67

## [1.0.0-beta.66](https://github.com/authup/authup/compare/v1.0.0-beta.65...v1.0.0-beta.66) (2026-09-21)


### Bug Fixes

* ensure consistent version for release ([6c4868d](https://github.com/authup/authup/commit/6c4868d7fc634c4b39710965cc536f80a1be1f1a))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66

## [1.0.0-beta.65](https://github.com/authup/authup/compare/v1.0.0-beta.64...v1.0.0-beta.65) (2026-09-08)


### Bug Fixes

* ensure consistent version for release ([c1532f7](https://github.com/authup/authup/commit/c1532f7c05fb1c81f7ee7745f4bacc9dccb35b5a))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65

## [1.0.0-beta.64](https://github.com/authup/authup/compare/v1.0.0-beta.63...v1.0.0-beta.64) (2026-09-04)


### Bug Fixes

* ensure consistent version for release ([0fa4627](https://github.com/authup/authup/commit/0fa4627735bb21bcf8ae4d980259fc488b2a95a2))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64

## [1.0.0-beta.63](https://github.com/authup/authup/compare/v1.0.0-beta.62...v1.0.0-beta.63) (2026-08-20)


### Bug Fixes

* ensure consistent version for release ([9295774](https://github.com/authup/authup/commit/92957749e5cb41accd20afe345491f3548f1a71a))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63

## [1.0.0-beta.62](https://github.com/authup/authup/compare/v1.0.0-beta.61...v1.0.0-beta.62) (2026-08-18)


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 16 updates ([#3461](https://github.com/authup/authup/issues/3461)) ([bb1a33a](https://github.com/authup/authup/commit/bb1a33aa639016f2e0aee54121182cac88b471be))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62

## [1.0.0-beta.61](https://github.com/authup/authup/compare/v1.0.0-beta.60...v1.0.0-beta.61) (2026-08-14)


### Bug Fixes

* ensure consistent version for release ([0369d9f](https://github.com/authup/authup/commit/0369d9f2d8fbb0ee7bf1d742af5b31e7a16f55e6))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61

## [1.0.0-beta.60](https://github.com/authup/authup/compare/v1.0.0-beta.59...v1.0.0-beta.60) (2026-08-13)


### Bug Fixes

* redo the v1.0.0-beta.60 release with consistent versions ([#3444](https://github.com/authup/authup/issues/3444)) ([5c04dc8](https://github.com/authup/authup/commit/5c04dc8daf28a01037949d8cb17e1de67ba10e6b))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60

## [1.0.0-beta.59](https://github.com/authup/authup/compare/v1.0.0-beta.58...v1.0.0-beta.59) (2026-08-04)


### ⚠ BREAKING CHANGES

* `**` is no longer accepted inside the host of a redirect pattern or a TRUSTED_ORIGINS entry. It matches the rest of the value outright, so `https://**.example.com/**` read as "any subdomain" but accepted every origin. A single `*` is unchanged. Stored patterns are not rewritten; new writes are rejected and an offending TRUSTED_ORIGINS value fails the boot with a message naming it.
* the five settings pages are gone and their URLs now leave the application, redirecting to <apiUrl>/account instead.
* @authup/server-core no longer embeds the auth UI under dist/ui; it resolves the @authup/client-auth-console package instead. The account console runtime-config global window.__AUTHUP_ACCOUNT__ (never released) is renamed to window.__AUTHUP__.
* rename client-web app to client-admin-console ([#3370](https://github.com/authup/authup/issues/3370))

### Features

* add the account console (/account self-service surface) ([#3373](https://github.com/authup/authup/issues/3373)) ([2e11e5f](https://github.com/authup/authup/commit/2e11e5f9895a84d0eca4cfd4ae1803dcfa90db5e))
* theme the served consoles from a mounted directory ([#3385](https://github.com/authup/authup/issues/3385)) ([8ffbbb1](https://github.com/authup/authup/commit/8ffbbb1551cc86e5f2dd919413dfb617ad5f47e6))


### Bug Fixes

* redirect-pattern matching, plus fixes from the beta.58 release audit ([#3397](https://github.com/authup/authup/issues/3397)) ([e00c6ba](https://github.com/authup/authup/commit/e00c6ba635d206a16b5ad19467bd5540d021c37e))


### Code Refactoring

* consolidate self-service into the account console ([#3392](https://github.com/authup/authup/issues/3392)) ([f380f5f](https://github.com/authup/authup/commit/f380f5f90ee55c4a661e9e32cadc02c5f66ac2ef))
* extract the SSR auth UI into apps/client-auth-console ([#3375](https://github.com/authup/authup/issues/3375)) ([b131e2a](https://github.com/authup/authup/commit/b131e2ae81dfaf1aa46d44eaa0b32329d5227fbe))
* rename client-web app to client-admin-console ([#3370](https://github.com/authup/authup/issues/3370)) ([77d48a4](https://github.com/authup/authup/commit/77d48a45b39df21eae0e04c41c2ec3df001a7f64))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59

## [1.0.0-beta.58](https://github.com/authup/authup/compare/v1.0.0-beta.57...v1.0.0-beta.58) (2026-07-31)


### Bug Fixes

* enforce the permission guard on entity index detail links ([#3363](https://github.com/authup/authup/issues/3363)) ([28c9c18](https://github.com/authup/authup/commit/28c9c18aee3a7c56561746f05febef8fa59ddecc))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58

## [1.0.0-beta.57](https://github.com/authup/authup/compare/v1.0.0-beta.56...v1.0.0-beta.57) (2026-07-29)


### Features

* add a post-logout redirect-uri list to the client form ([#3350](https://github.com/authup/authup/issues/3350)) ([bdf23d1](https://github.com/authup/authup/commit/bdf23d12322171322e554fdafd0bdb190ad72e4f))
* restore file config, harden the launcher and dedupe the UI bootstrap ([#3344](https://github.com/authup/authup/issues/3344)) ([13b611d](https://github.com/authup/authup/commit/13b611da9ee980d97887a2a542b84beae5f730ff))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57

## [1.0.0-beta.56](https://github.com/authup/authup/compare/v1.0.0-beta.55...v1.0.0-beta.56) (2026-07-24)


### Bug Fixes

* ensure consistent version for release ([5dd90cd](https://github.com/authup/authup/commit/5dd90cdadacc0c1068ad46fb2dc3df4eb897e356))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56

## [1.0.0-beta.55](https://github.com/authup/authup/compare/v1.0.0-beta.54...v1.0.0-beta.55) (2026-07-24)


### Bug Fixes

* ensure consistent version for release ([a6670d2](https://github.com/authup/authup/commit/a6670d29697ae12dc697dd99112609cb40881927))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55

## [1.0.0-beta.54](https://github.com/authup/authup/compare/v1.0.0-beta.53...v1.0.0-beta.54) (2026-07-22)


### Bug Fixes

* ensure consistent version for release ([d0f3dd2](https://github.com/authup/authup/commit/d0f3dd2ef93054ac7b677cf0fb26bbe8e64771bd))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.53 to ^1.0.0-beta.54

## [1.0.0-beta.53](https://github.com/authup/authup/compare/v1.0.0-beta.52...v1.0.0-beta.53) (2026-07-17)


### Bug Fixes

* **deps:** bump @vuecs/forms to v5.3.3 and @vuecs/theme-tailwind to v6.3.1 ([d3bb7fd](https://github.com/authup/authup/commit/d3bb7fdf565c16999c017c6fda75a58ef0d74538))
* ensure consistent version for release ([280b376](https://github.com/authup/authup/commit/280b3761e423c554193401499e2ee155f18c55bc))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53

## [1.0.0-beta.52](https://github.com/authup/authup/compare/v1.0.0-beta.51...v1.0.0-beta.52) (2026-07-11)


### Bug Fixes

* ensure consistent version for release ([130cc2e](https://github.com/authup/authup/commit/130cc2ec394ac940dcba771d25ef41b7dbc85964))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52

## [1.0.0-beta.51](https://github.com/authup/authup/compare/v1.0.0-beta.50...v1.0.0-beta.51) (2026-07-02)


### Features

* **client-web-kit:** confirm entity deletion via AlertDialog + upgrade @vuecs/* to latest ([#3173](https://github.com/authup/authup/issues/3173)) ([f48cdbf](https://github.com/authup/authup/commit/f48cdbf26ba34c4615d973c059a8a739f81cc069))


### Bug Fixes

* **deps:** normalize peer/dependency/dev classification across packages ([#3172](https://github.com/authup/authup/issues/3172)) ([c09f383](https://github.com/authup/authup/commit/c09f38315e5c569990b6540baf87cef0f3d8b663))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51

## [1.0.0-beta.50](https://github.com/authup/authup/compare/v1.0.0-beta.49...v1.0.0-beta.50) (2026-06-24)


### ⚠ BREAKING CHANGES

* **deps:** node >= 22.13 is now required; node 20 is no longer supported.

### Bug Fixes

* ensure consistent version for release ([5554980](https://github.com/authup/authup/commit/55549808f266eaab8599018107c0fc1afb9f8e48))


### Miscellaneous Chores

* **deps:** upgrade hapic to v3, @hapic/oauth2 to v4, require node &gt;= 22 ([#3134](https://github.com/authup/authup/issues/3134)) ([07503bc](https://github.com/authup/authup/commit/07503bc87b43227cf1b5e03573242d22722a0b08))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50

## [1.0.0-beta.49](https://github.com/authup/authup/compare/v1.0.0-beta.48...v1.0.0-beta.49) (2026-06-13)


### Bug Fixes

* ensure consistent version for release ([eb1cfcf](https://github.com/authup/authup/commit/eb1cfcfd676322fd6abb48f0a2f5ebfca5e146ad))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49

## [1.0.0-beta.48](https://github.com/authup/authup/compare/v1.0.0-beta.47...v1.0.0-beta.48) (2026-06-12)


### Bug Fixes

* ensure consistent version for release ([4f983df](https://github.com/authup/authup/commit/4f983dff265156d412fad8b1f3e88d2f632c3e6d))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48

## [1.0.0-beta.47](https://github.com/authup/authup/compare/v1.0.0-beta.46...v1.0.0-beta.47) (2026-06-12)


### ⚠ BREAKING CHANGES

* @authup/client-web-kit no longer exports ./dist/style.css. Its component styles are now delivered through @authup/client-web-kit-theme (via the @authup/client-web-theme @import chain). Consumers importing '@authup/client-web-kit/dist/style.css' must remove that import.

### Bug Fixes

* ensure consistent version for release ([15b08e3](https://github.com/authup/authup/commit/15b08e33c6475c68f3c950da537b14eab7ddaae4))


### Code Refactoring

* move client-web-kit component styles into client-web-kit-theme ([#3103](https://github.com/authup/authup/issues/3103)) ([f186a59](https://github.com/authup/authup/commit/f186a592a88d6a9dd460109be62818095593d8eb))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47

## [1.0.0-beta.46](https://github.com/authup/authup/compare/v1.0.0-beta.45...v1.0.0-beta.46) (2026-06-09)


### Bug Fixes

* ensure consistent version for release ([99f858b](https://github.com/authup/authup/commit/99f858b94e75e3c21c8293333aba53e8adbfbcdc))

## [1.0.0-beta.45](https://github.com/authup/authup/compare/v1.0.0-beta.44...v1.0.0-beta.45) (2026-06-09)


### Features

* **client-web:** brand theme overhaul — logo, surface tokens, dark-mode fixes ([#3096](https://github.com/authup/authup/issues/3096)) ([fed755b](https://github.com/authup/authup/commit/fed755b46bc3c0dc8b6cc0e73e4ccc798b2f8ca3))
* **kit:** add generateName helper and regenerate buttons for entity name forms ([#3092](https://github.com/authup/authup/issues/3092)) ([833a4a1](https://github.com/authup/authup/commit/833a4a12f0859da9e4be51d63433d8161f65935e))

## [1.0.0-beta.44](https://github.com/authup/authup/compare/v1.0.0-beta.42...v1.0.0-beta.44) (2026-06-07)


### ⚠ BREAKING CHANGES

* migrate forms to validup-vue and nav to @vuecs/navigation ([#3086](https://github.com/authup/authup/issues/3086))
* **icons:** drop @fortawesome/fontawesome-free, route all icons thr… ([#3082](https://github.com/authup/authup/issues/3082))
* migrate from Bootstrap to Tailwind v4 (+ vuecs theme-tailwind) ([#3075](https://github.com/authup/authup/issues/3075))

### Features

* **icons:** drop @fortawesome/fontawesome-free, route all icons thr… ([#3082](https://github.com/authup/authup/issues/3082)) ([b50c117](https://github.com/authup/authup/commit/b50c11701f6310cec310f25d14778a15a14b2e50))
* migrate forms to validup-vue and nav to @vuecs/navigation ([#3086](https://github.com/authup/authup/issues/3086)) ([ce88592](https://github.com/authup/authup/commit/ce885927b01fa0550a059b3c99f1809318671fa6))
* migrate from Bootstrap to Tailwind v4 (+ vuecs theme-tailwind) ([#3075](https://github.com/authup/authup/issues/3075)) ([a49d1da](https://github.com/authup/authup/commit/a49d1da9ed4509f9bb4d24e6578286367a635cc4))
* **theme,app:** light/dark color-mode toggle + chrome refactor + post-Tailwind-v4 polish ([#3077](https://github.com/authup/authup/issues/3077)) ([fd4002d](https://github.com/authup/authup/commit/fd4002d6607d01064782864d99d1991c89f0d2fb))
