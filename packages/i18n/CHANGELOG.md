# Changelog

## [1.0.0-beta.84](https://github.com/authup/authup/compare/v1.0.0-beta.83...v1.0.0-beta.84) (2027-01-01)


### Bug Fixes

* ensure consistent version for release ([2a0278e](https://github.com/authup/authup/commit/2a0278ea2c8df5f6055b25fdbb9b426b64115a48))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/errors bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### Bug Fixes

* **deps:** bump all dependencies to their latest version ([#4221](https://github.com/authup/authup/issues/4221)) ([3cb4329](https://github.com/authup/authup/commit/3cb432913d9efe20bfe0cfe5369307033281a0e7))
* ensure consistent version for release ([eed7d2f](https://github.com/authup/authup/commit/eed7d2f5e2e3ca6cd5cb9e52d40ea956be07c8ed))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-kit bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83
    * @authup/errors bumped from ^1.0.0-beta.82 to ^1.0.0-beta.83

## [1.0.0-beta.82](https://github.com/authup/authup/compare/v1.0.0-beta.81...v1.0.0-beta.82) (2026-12-21)


### Bug Fixes

* ensure consistent version for release ([c8ee10a](https://github.com/authup/authup/commit/c8ee10a65aa8fd71243482841aaec320312b8102))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/errors bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82

## [1.0.0-beta.81](https://github.com/authup/authup/compare/v1.0.0-beta.80...v1.0.0-beta.81) (2026-12-21)


### ⚠ BREAKING CHANGES

* **client-web-components:** AEntityDataView is AEntityCollectionView, useEntityDataView / provideDataViewStore are useEntityCollectionView / provideEntityCollectionViewStore, EventDataViewField is EventViewField. AEntityCollectionView takes a `body` slot instead of `columns` and cell slots. ARealmSwitcher drops `mode`, ARealmPicker drops `recentIds`.
* **access:** see "@authup/access exports fewer names" and "The default permissionBinding evaluator checks the identity's grants" in docs/src/guide/deployment/upgrading.md.
* follow openid connect for scopes, claims and endpoints ([#4139](https://github.com/authup/authup/issues/4139))
* show owners and browse definitions by folder in the admin console ([#4134](https://github.com/authup/authup/issues/4134))

### Features

* **client-web-components:** entity collection views with a table/grid switch ([#4159](https://github.com/authup/authup/issues/4159)) ([48d3370](https://github.com/authup/authup/commit/48d3370f5081ef459c8da2ad6edea485713b750c)), refs [#4160](https://github.com/authup/authup/issues/4160)
* recognise a client by certificate authority and subject, dns name or uri ([#4119](https://github.com/authup/authup/issues/4119)) ([ba16f47](https://github.com/authup/authup/commit/ba16f47a10273403f14d1e2d75c1bd5c6ca9da67))
* show owners and browse definitions by folder in the admin console ([#4134](https://github.com/authup/authup/issues/4134)) ([ea414a5](https://github.com/authup/authup/commit/ea414a5fb33e277ea57b7d16e530d048dbc62c86))


### Bug Fixes

* follow openid connect for scopes, claims and endpoints ([#4139](https://github.com/authup/authup/issues/4139)) ([d643855](https://github.com/authup/authup/commit/d6438552401c12204af9886cedaca0f768b2df82))


### Code Refactoring

* **access:** trim the public api and check grants by default ([#4146](https://github.com/authup/authup/issues/4146)) ([30b5bfd](https://github.com/authup/authup/commit/30b5bfda801e6e9a6f3398e18060423a2a2bb891))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/errors bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81

## [1.0.0-beta.80](https://github.com/authup/authup/compare/v1.0.0-beta.79...v1.0.0-beta.80) (2026-12-17)


### Features

* translate the sort toolbar and button loading labels and describe client secret modes ([0096b4e](https://github.com/authup/authup/commit/0096b4ee9ae3a264c9404569289977855a89006a))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/core-kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/errors bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Features

* **access:** name the resource an attributes policy reads and check its query keys ([#4071](https://github.com/authup/authup/issues/4071)) ([f3ca875](https://github.com/authup/authup/commit/f3ca8757a41668c3a2354402afee94558c88b503))
* **client-web-components:** add a sort chip bar to multi-sort data views ([#4070](https://github.com/authup/authup/issues/4070)) ([229bd09](https://github.com/authup/authup/commit/229bd09f3b6329f13bb3599fab75d042b3532d44))
* **client-web-components:** build the attributes policy query from rules ([#4080](https://github.com/authup/authup/issues/4080)) ([212e390](https://github.com/authup/authup/commit/212e390d2ca5f6bcef5484cea844b472b6a29ac3))
* **client-web-components:** generate the policy data fields of the permission check ([#4066](https://github.com/authup/authup/issues/4066)) ([9da6d23](https://github.com/authup/authup/commit/9da6d23ad134ca1efcbdb702558119012041aae8))
* **client-web-components:** generated options form for custom policy types ([#2600](https://github.com/authup/authup/issues/2600)) ([4f53790](https://github.com/authup/authup/commit/4f53790f965b894f851ca9997d994b074ab6a322))
* name the resource of an attribute names policy and pick names from its fields ([#4098](https://github.com/authup/authup/issues/4098)) ([21dcff3](https://github.com/authup/authup/commit/21dcff358ee3d664a8f27849643c1429c9d7072c))
* **server-core:** register custom policy types from configured modules ([#3676](https://github.com/authup/authup/issues/3676)) ([4f53790](https://github.com/authup/authup/commit/4f53790f965b894f851ca9997d994b074ab6a322))


### Bug Fixes

* **client-web-components:** hold back premature policy option issues ([#4077](https://github.com/authup/authup/issues/4077)) ([229bd09](https://github.com/authup/authup/commit/229bd09f3b6329f13bb3599fab75d042b3532d44))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/errors bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### ⚠ BREAKING CHANGES

* custom user attributes are no longer merged into the user record; read them with fields=+attributes. locale and colorMode are written through the user, not as /user-attributes rows.
* **client-admin-console:** @authup/i18n drops the unused TranslatorTranslationCommonKey members LOCKED, NOT_LOCKED and EMAIL_NOT_VERIFIED.
* **client-admin-console:** the per-junction assignment components (AClientPermissionAssignments, AUserRoleAssignment and the rest of both families for client-permission, client-role, client-scope, permission-client, permission-policy, permission-role, permission-user, role-client, role-permission, role-user, scope-client, user-permission and user-role) are removed. Use the entity data views with a junction filter instead. AIdentityProviderRoleAssignments stays: a role mapping carries a claim condition the data views cannot edit.
* **client-web-kit:** syncTranslatorLocaleFromManager is removed from @authup/client-web-kit. Call syncLocale(app, { match: matchLocale }) from @ilingo/vuecs instead.

### Features

* add a filter rail and sortable columns to the admin console ([#3939](https://github.com/authup/authup/issues/3939)) ([cbb9f23](https://github.com/authup/authup/commit/cbb9f23ea63ecc4beb163d6eb4729a4f53c104a7))
* adopt routup body media types, upsert responses and route coverage ([#3920](https://github.com/authup/authup/issues/3920)) ([64cc972](https://github.com/authup/authup/commit/64cc972fd306a55effbf2b17051fdf981d27fc3b))
* adopt routup, hapic, nuxt and vuecs features ([#3933](https://github.com/authup/authup/issues/3933)) ([35bfa2e](https://github.com/authup/authup/commit/35bfa2e5d4493ecfb74d32e1b84e84c0e349cb27))
* **client-admin-console:** adopt vuecs features and rework header and navigation ([#3995](https://github.com/authup/authup/issues/3995)) ([1b530ef](https://github.com/authup/authup/commit/1b530ef0c2c6e1d301a5c8f208af5f957a6f2693))
* **client-admin-console:** check permissions and section the record overviews ([#3962](https://github.com/authup/authup/issues/3962)) ([33448df](https://github.com/authup/authup/commit/33448dfc3fc199954a538a08428db6f5981d1580))
* **client-admin-console:** give every record view its own route ([#3961](https://github.com/authup/authup/issues/3961)) ([9c087d8](https://github.com/authup/authup/commit/9c087d882f8a8eef44371c4982528550e03aeaf3))
* **client-admin-console:** group record pages into overview, access, security and activity ([#3945](https://github.com/authup/authup/issues/3945)) ([489eac4](https://github.com/authup/authup/commit/489eac42217fdc7bc19a598a02f678a25d411fff))
* **client-admin-console:** live URL generator, cross-realm performer filter, permission check data ([#3971](https://github.com/authup/authup/issues/3971)) ([9cb5081](https://github.com/authup/authup/commit/9cb50818440bb182fc50a79a9fe60d6b1c2490a5))
* **client-admin-console:** record pages for sessions and events, one activity view ([#3969](https://github.com/authup/authup/issues/3969)) ([8c7522e](https://github.com/authup/authup/commit/8c7522e3bac436abb25bf9334f4ca7ceffb0f899))
* **client-admin-console:** remove the sign-ins count from the realm overview ([#4009](https://github.com/authup/authup/issues/4009)) ([8464426](https://github.com/authup/authup/commit/84644261de9301dab6bbf770f565dacec705dff2))
* **client-admin-console:** test a client's sign-in flow from its authorization view ([#3977](https://github.com/authup/authup/issues/3977)) ([84d4a9f](https://github.com/authup/authup/commit/84d4a9f02c7f88d874ea73a71f9060729ed68b81))
* **client-web-components:** realm switcher at the top of the admin sidebar ([#3998](https://github.com/authup/authup/issues/3998)) ([0d1893a](https://github.com/authup/authup/commit/0d1893a1531fa02404b605f8eb2fa1db37010cb7))
* **client-web-components:** show the account prompt as account rows ([#3992](https://github.com/authup/authup/issues/3992)) ([af0f510](https://github.com/authup/authup/commit/af0f5106c30913f683d43015c0f7d26b384193da))
* **client-web-kit:** adopt @vuecs/data 1.0, translated toast labels and a pagination landmark ([#3953](https://github.com/authup/authup/issues/3953)) ([f4b9895](https://github.com/authup/authup/commit/f4b9895f2358342fe32fb649db4d3eed2f93caae)), closes [#3955](https://github.com/authup/authup/issues/3955)
* **client-web-kit:** adopt new vuecs and ilingo locale and pagination features ([#3938](https://github.com/authup/authup/issues/3938)) ([58990a5](https://github.com/authup/authup/commit/58990a563be0a0a8c3859b7e6ede82019f42ab4c))
* clientMatch policy and client_admin role ([#3913](https://github.com/authup/authup/issues/3913)) ([29b08be](https://github.com/authup/authup/commit/29b08be9bfc970248dab41ae6f376bd3f13a689f))
* **core-kit:** give client and identity-provider validation failures their own codes ([#3994](https://github.com/authup/authup/issues/3994)) ([0ec9ee5](https://github.com/authup/authup/commit/0ec9ee5f83b3ea1695fcaa9c86d8e9f6a1b5cbbe)), closes [#3948](https://github.com/authup/authup/issues/3948)
* per-realm workflow settings ([#4020](https://github.com/authup/authup/issues/4020)) ([4f0bf16](https://github.com/authup/authup/commit/4f0bf160c5ca3a5a7c97bb5aa70753972c8087a4))
* realm-aware device page and attribute and preference forms ([#4036](https://github.com/authup/authup/issues/4036)) ([14f7c8e](https://github.com/authup/authup/commit/14f7c8e3f00e63eb98e412106fc8e6cf64b80384))
* serve a landing page to browsers at GET / ([#4006](https://github.com/authup/authup/issues/4006)) ([57a86b9](https://github.com/authup/authup/commit/57a86b95eae89efe7cb61cdad24fd8598d841744))
* serve the deployment status at /.well-known/authup-configuration ([#4007](https://github.com/authup/authup/issues/4007)) ([41c5997](https://github.com/authup/authup/commit/41c5997d19ba0bf5d8d11dd367344cf557f33c8e))


### Bug Fixes

* run dev from source and follow the color mode in native controls ([#3952](https://github.com/authup/authup/issues/3952)) ([8af549b](https://github.com/authup/authup/commit/8af549b606f23a54b3f22964343af72baf6c6bc3))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/errors bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78

## [1.0.0-beta.77](https://github.com/authup/authup/compare/v1.0.0-beta.76...v1.0.0-beta.77) (2026-11-23)


### ⚠ BREAKING CHANGES

* APathPicker, APolicyPicker, AClientPicker and ARealmPicker (the form picker) are renamed to AForm<Entity>Picker; ARealmGrid is renamed to ARealmPicker.

### Features

* bump rapiq and vuecs, adopt their new features ([#3898](https://github.com/authup/authup/issues/3898)) ([83d9bcb](https://github.com/authup/authup/commit/83d9bcba1c05d12a0126b1b557082a89f20d2774))
* encode kit path ids, realm picker layouts, error and cache fixes ([#3900](https://github.com/authup/authup/issues/3900)) ([4245ac2](https://github.com/authup/authup/commit/4245ac22ef95120853b38a00c40391546ac2d4e0))


### Bug Fixes

* **deps:** bump all dependencies except typescript and envix ([#3880](https://github.com/authup/authup/issues/3880)) ([7e85d52](https://github.com/authup/authup/commit/7e85d52b0e89e63f715aa80ab5469e3e0047c0f4))
* write explicit extensions on relative imports ([f08d954](https://github.com/authup/authup/commit/f08d954210d0da91b9513f416e863c2e230a61c0)), closes [#3843](https://github.com/authup/authup/issues/3843)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/core-kit bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/errors bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77

## [1.0.0-beta.76](https://github.com/authup/authup/compare/v1.0.0-beta.75...v1.0.0-beta.76) (2026-11-13)


### Features

* bound and abort client calls and token verification ([#3834](https://github.com/authup/authup/issues/3834)) ([9a6efdc](https://github.com/authup/authup/commit/9a6efdc02895c14c9a8994d3da71fec7cc6fd3b4))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/core-kit bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/errors bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76

## [1.0.0-beta.75](https://github.com/authup/authup/compare/v1.0.0-beta.74...v1.0.0-beta.75) (2026-11-12)


### Features

* localized event names and scope labels on the device and consent pages ([#3814](https://github.com/authup/authup/issues/3814)) ([48d66df](https://github.com/authup/authup/commit/48d66df3423e9668a3b395c012e034ede83f4152))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/core-kit bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/errors bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75

## [1.0.0-beta.74](https://github.com/authup/authup/compare/v1.0.0-beta.73...v1.0.0-beta.74) (2026-11-09)


### Features

* add rfc 8693 token exchange for delegated capability tokens ([#3802](https://github.com/authup/authup/issues/3802)) ([aa1fe5e](https://github.com/authup/authup/commit/aa1fe5eeb243b9bab0e3871596ea4518c89c4b4c))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/core-kit bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/errors bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74

## [1.0.0-beta.73](https://github.com/authup/authup/compare/v1.0.0-beta.72...v1.0.0-beta.73) (2026-11-01)


### ⚠ BREAKING CHANGES

* All Authup packages now require Node.js >=26.0.0.

### Build System

* require Node.js 26 and upgrade eslint config ([af74365](https://github.com/authup/authup/commit/af74365e779dfac0bdda276bfb77b822f47730fa))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/core-kit bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/errors bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73

## [1.0.0-beta.72](https://github.com/authup/authup/compare/v1.0.0-beta.71...v1.0.0-beta.72) (2026-10-27)


### Bug Fixes

* ensure consistent version for release ([93c44a5](https://github.com/authup/authup/commit/93c44a5a3d5b6f53b008ae64c4da4364ba1f7d25))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/core-kit bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/errors bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72

## [1.0.0-beta.71](https://github.com/authup/authup/compare/v1.0.0-beta.70...v1.0.0-beta.71) (2026-10-20)


### Bug Fixes

* ensure consistent version for release ([fef42da](https://github.com/authup/authup/commit/fef42da2ee5197d92d1196409b321826f36e7cc3))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/core-kit bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/errors bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71

## [1.0.0-beta.70](https://github.com/authup/authup/compare/v1.0.0-beta.69...v1.0.0-beta.70) (2026-10-19)


### Bug Fixes

* ensure consistent version for release ([b483f08](https://github.com/authup/authup/commit/b483f08b23183dbfbe72f97c9f664a02a0cf7726))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/core-kit bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/errors bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70

## [1.0.0-beta.69](https://github.com/authup/authup/compare/v1.0.0-beta.68...v1.0.0-beta.69) (2026-10-14)


### Bug Fixes

* beta.69 release blockers (rate limit, login throttle, helm worker, release-as) ([#3718](https://github.com/authup/authup/issues/3718)) ([240ddac](https://github.com/authup/authup/commit/240ddac038a39f731d31778a355bc62e4b17923d))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/core-kit bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/errors bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69

## [1.0.0-beta.68](https://github.com/authup/authup/compare/v1.0.0-beta.67...v1.0.0-beta.68) (2026-09-25)


### Features

* identity-provider enrollment gating ([#3675](https://github.com/authup/authup/issues/3675)) ([8ce62e2](https://github.com/authup/authup/commit/8ce62e2f66bff7cd1c3992d50aeefb65e21a2cbd))
* localized built-in names, shared console config, admin page harness, provisioning backfill batch ([#3661](https://github.com/authup/authup/issues/3661)) ([34d963f](https://github.com/authup/authup/commit/34d963f12c65c51dabee8316fc5c80ee1c0f3570))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/core-kit bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/errors bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68

## [1.0.0-beta.67](https://github.com/authup/authup/compare/v1.0.0-beta.66...v1.0.0-beta.67) (2026-09-24)


### ⚠ BREAKING CHANGES

* GET /schemas/:name is removed in favour of GET /<collection>/@schema, and client.schema.getOne(name) in favour of client.<entity>.getSchema(). The unreleased GET /events/stats moved to GET /events/@stats.

### Features

* grouped event counts behind GET /events/stats and the admin console dashboard ([#3638](https://github.com/authup/authup/issues/3638)) ([2ef361b](https://github.com/authup/authup/commit/2ef361bbfbcc73ef38f0c3c919e6ac84b970d383))
* organize users and clients in per-realm folders (paths) ([#3615](https://github.com/authup/authup/issues/3615)) ([672a92a](https://github.com/authup/authup/commit/672a92a574340b31b7558d8d8f17a9c89d018647))
* per-entity statistics and schema facets (/&lt;collection&gt;/[@stats](https://github.com/stats), /&lt;collection&gt;/[@schema](https://github.com/schema)) ([#3649](https://github.com/authup/authup/issues/3649)) ([7ab1869](https://github.com/authup/authup/commit/7ab1869cb69ceba77167f5b6d2dbe61ab19cf764))


### Bug Fixes

* follow-ups of the per-realm folders feature ([#3645](https://github.com/authup/authup/issues/3645)) ([bb3a117](https://github.com/authup/authup/commit/bb3a117b965087204d6e7f1dd581bf50bf16d96f))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67

## [1.0.0-beta.66](https://github.com/authup/authup/compare/v1.0.0-beta.65...v1.0.0-beta.66) (2026-09-21)


### Features

* device authorization grant (RFC 8628) ([#3587](https://github.com/authup/authup/issues/3587)) ([3ce3fd4](https://github.com/authup/authup/commit/3ce3fd42f4b506fc11087a41bfc2ebb1441cf238))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66

## [1.0.0-beta.65](https://github.com/authup/authup/compare/v1.0.0-beta.64...v1.0.0-beta.65) (2026-09-08)


### ⚠ BREAKING CHANGES

* `secretHashed` / `secretEncrypted` sent on a client update are ignored; rotate the secret through `POST /clients/:id/secret` to change the storage mode.

### Features

* **core-http-kit,server-core,client-admin-console,i18n:** expose realm endpoints and deployment urls ([#3570](https://github.com/authup/authup/issues/3570)) ([cd18972](https://github.com/authup/authup/commit/cd1897203c61ff381adbe0a69bdcc11a8dfcbce1))
* rotate client secrets through a dedicated endpoint and encrypt them at rest ([#3562](https://github.com/authup/authup/issues/3562)) ([440f964](https://github.com/authup/authup/commit/440f9641996a816bbc60e81b71cb50f52dbc31b2))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65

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

## [1.0.0-beta.63](https://github.com/authup/authup/compare/v1.0.0-beta.62...v1.0.0-beta.63) (2026-08-20)


### ⚠ BREAKING CHANGES

* **client-account-console:** a resource request carrying an expired, revoked or otherwise unverifiable bearer now answers 401 instead of 400. The error code is unchanged. The token endpoint keeps answering 400, but an unparsable refresh token now carries `invalid_grant` rather than `invalid_token`.

### Features

* **server-core:** verify the upstream provider's amr/acr per identity provider ([#3479](https://github.com/authup/authup/issues/3479)) ([3bfdcd5](https://github.com/authup/authup/commit/3bfdcd5deb674415832692c13014cbf608e99e76))


### Bug Fixes

* **client-account-console:** render a retryable error state on a failed page load ([#3484](https://github.com/authup/authup/issues/3484)) ([11326f2](https://github.com/authup/authup/commit/11326f25a0d433137481ee6a482271a734518244))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63

## [1.0.0-beta.62](https://github.com/authup/authup/compare/v1.0.0-beta.61...v1.0.0-beta.62) (2026-08-18)


### Bug Fixes

* **server-core:** harden the federated login callback ([#3464](https://github.com/authup/authup/issues/3464)) ([d70de50](https://github.com/authup/authup/commit/d70de50e3121970e7647392c82ab24d44d42a32d))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62

## [1.0.0-beta.61](https://github.com/authup/authup/compare/v1.0.0-beta.60...v1.0.0-beta.61) (2026-08-14)


### Bug Fixes

* ensure consistent version for release ([0369d9f](https://github.com/authup/authup/commit/0369d9f2d8fbb0ee7bf1d742af5b31e7a16f55e6))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61

## [1.0.0-beta.60](https://github.com/authup/authup/compare/v1.0.0-beta.59...v1.0.0-beta.60) (2026-08-13)


### Features

* admin sessions overview ([#3420](https://github.com/authup/authup/issues/3420)) ([57e8af1](https://github.com/authup/authup/commit/57e8af1202d93d7ee0457bf52d67c5183c5b849c))
* identity-provider account linking ([#3419](https://github.com/authup/authup/issues/3419)) ([f21d0e3](https://github.com/authup/authup/commit/f21d0e3ae96404ed2aca4215fe97c579f10ad18a))
* title-row action, breadcrumbs and record sub titles for the admin console ([#3430](https://github.com/authup/authup/issues/3430)) ([a4c590d](https://github.com/authup/authup/commit/a4c590d9035d28be0b8857ce78b6113deb24e7f7))


### Bug Fixes

* redo the v1.0.0-beta.60 release with consistent versions ([#3444](https://github.com/authup/authup/issues/3444)) ([5c04dc8](https://github.com/authup/authup/commit/5c04dc8daf28a01037949d8cb17e1de67ba10e6b))
* retain upstream failure detail for logging ([#3436](https://github.com/authup/authup/issues/3436)) ([#3438](https://github.com/authup/authup/issues/3438)) ([be67917](https://github.com/authup/authup/commit/be6791718671821b64aae689e56f440600d48acc))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60

## [1.0.0-beta.59](https://github.com/authup/authup/compare/v1.0.0-beta.58...v1.0.0-beta.59) (2026-08-04)


### ⚠ BREAKING CHANGES

* the five settings pages are gone and their URLs now leave the application, redirecting to <apiUrl>/account instead.
* rename client-web app to client-admin-console ([#3370](https://github.com/authup/authup/issues/3370))

### Features

* add the account console (/account self-service surface) ([#3373](https://github.com/authup/authup/issues/3373)) ([2e11e5f](https://github.com/authup/authup/commit/2e11e5f9895a84d0eca4cfd4ae1803dcfa90db5e))


### Code Refactoring

* consolidate self-service into the account console ([#3392](https://github.com/authup/authup/issues/3392)) ([f380f5f](https://github.com/authup/authup/commit/f380f5f90ee55c4a661e9e32cadc02c5f66ac2ef))
* rename client-web app to client-admin-console ([#3370](https://github.com/authup/authup/issues/3370)) ([77d48a4](https://github.com/authup/authup/commit/77d48a45b39df21eae0e04c41c2ec3df001a7f64))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59

## [1.0.0-beta.58](https://github.com/authup/authup/compare/v1.0.0-beta.57...v1.0.0-beta.58) (2026-07-31)


### Bug Fixes

* **deps:** bump ilingo, validup and trapi to their latest versions ([6d69f90](https://github.com/authup/authup/commit/6d69f90665f23022de5bf3ef8c6916a50c449494))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58

## [1.0.0-beta.57](https://github.com/authup/authup/compare/v1.0.0-beta.56...v1.0.0-beta.57) (2026-07-29)


### Features

* add a grant-types form control to the client form ([#3348](https://github.com/authup/authup/issues/3348)) ([0f4b675](https://github.com/authup/authup/commit/0f4b67513cf1bee06fc769668f636831f9de9c93))
* add a post-logout redirect-uri list to the client form ([#3350](https://github.com/authup/authup/issues/3350)) ([bdf23d1](https://github.com/authup/authup/commit/bdf23d12322171322e554fdafd0bdb190ad72e4f))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57

## [1.0.0-beta.56](https://github.com/authup/authup/compare/v1.0.0-beta.55...v1.0.0-beta.56) (2026-07-24)


### Bug Fixes

* ensure consistent version for release ([5dd90cd](https://github.com/authup/authup/commit/5dd90cdadacc0c1068ad46fb2dc3df4eb897e356))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56

## [1.0.0-beta.55](https://github.com/authup/authup/compare/v1.0.0-beta.54...v1.0.0-beta.55) (2026-07-24)


### Bug Fixes

* ensure consistent version for release ([a6670d2](https://github.com/authup/authup/commit/a6670d29697ae12dc697dd99112609cb40881927))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55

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

## [1.0.0-beta.53](https://github.com/authup/authup/compare/v1.0.0-beta.52...v1.0.0-beta.53) (2026-07-17)


### ⚠ BREAKING CHANGES

* replace Client.is_confidential with auth_method and token_binding_method.

### Features

* add OAuth mutual TLS authentication ([#3261](https://github.com/authup/authup/issues/3261)) ([d3d88c6](https://github.com/authup/authup/commit/d3d88c6942059bf1a460d41f0a19c31932893b1c))
* add realm trust anchor management ([#3260](https://github.com/authup/authup/issues/3260)) ([3a822d8](https://github.com/authup/authup/commit/3a822d836a852dc8af3547ea288f10a45c2a583d))
* authorize access policy + persisted per-scope consent ([#3246](https://github.com/authup/authup/issues/3246)) ([b4b96c7](https://github.com/authup/authup/commit/b4b96c74e0bec4d332c39f5477744aa8cca1d44f))
* **client-web-kit:** mfa challenge step, enrollment ui, settings + admin tabs ([#3234](https://github.com/authup/authup/issues/3234)) ([aca3fd7](https://github.com/authup/authup/commit/aca3fd7d307b67bdb9bf996a8fb3022c37aa5cad))
* email otp as a second-factor kind ([#3235](https://github.com/authup/authup/issues/3235)) ([23fe82f](https://github.com/authup/authup/commit/23fe82f1b579d2722e092f94a309603f46a8bfda))
* key management api + lifecycle states ([#3256](https://github.com/authup/authup/issues/3256)) ([c69e9a2](https://github.com/authup/authup/commit/c69e9a2fc070a2c6bea71ec9e89bee2341e0cd88))
* mfa authenticator devices - totp + recovery codes ([#3232](https://github.com/authup/authup/issues/3232)) ([6d0422a](https://github.com/authup/authup/commit/6d0422a44a1205267dfb7fdb7e395147277c58dd))
* nudge recovery-code enrollment after email/webauthn factors ([#3247](https://github.com/authup/authup/issues/3247)) ([1642ca0](https://github.com/authup/authup/commit/1642ca076e202cc50953e3b90b12285f041de088))
* publish imported key certificates in JWKS ([#3257](https://github.com/authup/authup/issues/3257)) ([e59a075](https://github.com/authup/authup/commit/e59a0753bc2d7264ed4ad9dfa2a797d787d5a359))
* security event log with entity tracking, login throttle, metrics & admin ui ([#3229](https://github.com/authup/authup/issues/3229)) ([5a30950](https://github.com/authup/authup/commit/5a30950a4c819206a1cbafd221a0c3be692f53e6))
* webauthn / passkeys as a second factor ([#3236](https://github.com/authup/authup/issues/3236)) ([0e30e59](https://github.com/authup/authup/commit/0e30e59739fdad2b2f70c4d302c50e841741dabb))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53

## [1.0.0-beta.52](https://github.com/authup/authup/compare/v1.0.0-beta.51...v1.0.0-beta.52) (2026-07-11)


### ⚠ BREAKING CHANGES

* master-realm admins can no longer authorize into another realm's app via the built-in web client (login_required at /authorize, invalid_grant at /token). Previously-issued cross-realm artifacts were malformed, so intentional reliance is implausible; use realm-local accounts.
* all in-flight refresh tokens are invalidated on upgrade (the new table is empty), so active users sign in again once. The default access-token lifetime drops from 3600s to 900s.

### Features

* accept oidc prompt params and add auth_time/sid id_token claims ([#3195](https://github.com/authup/authup/issues/3195)) ([10da494](https://github.com/authup/authup/commit/10da494077471ee5b0e54aab24f3ab03610159ae))
* add "log out other devices" action and gate admin sessions tab on session_read ([#3192](https://github.com/authup/authup/issues/3192)) ([f8ac851](https://github.com/authup/authup/commit/f8ac851f1d1fbc6e3234a45d7e49d006dcba8603))
* add rp-initiated logout (end_session_endpoint) ([#3196](https://github.com/authup/authup/issues/3196)) ([865520c](https://github.com/authup/authup/commit/865520c245504d731b4f65e5d5688d6a447c72ad))
* admin bulk session revocation and current-session marking ([#3193](https://github.com/authup/authup/issues/3193)) ([2fb862b](https://github.com/authup/authup/commit/2fb862bd00b63ce4f6785100900c3f7d0729f7f4))
* configurable scope for oauth2/oidc identity providers ([#3226](https://github.com/authup/authup/issues/3226)) ([9449339](https://github.com/authup/authup/commit/94493396bc95070c300fe5da4e09bdd27073c31f))
* realm-bind the authorize and token flow ([#3194](https://github.com/authup/authup/issues/3194)) ([b7fc25c](https://github.com/authup/authup/commit/b7fc25c162f20db2b7d28448719c08b5a5e27211))
* security hardening quick wins ([#3227](https://github.com/authup/authup/issues/3227)) ([fce2e60](https://github.com/authup/authup/commit/fce2e600fc0bc0cafe4a5f1602dc887167bca630))
* session-management UI ([#3189](https://github.com/authup/authup/issues/3189)) ([7b617c8](https://github.com/authup/authup/commit/7b617c84213990d13fcf3d7961353274bfed02ff))
* silent prompt=none and prompt=login re-auth in the hosted authorize UI ([#3203](https://github.com/authup/authup/issues/3203)) ([e757c7c](https://github.com/authup/authup/commit/e757c7cbd078500f2bbe104ce7085db759f8669b))


### Bug Fixes

* add accessible names to icon-only action buttons on entity index pages ([#3182](https://github.com/authup/authup/issues/3182)) ([86e7eba](https://github.com/authup/authup/commit/86e7eba1ef9141d5b9160f8e14498687adafd520)), closes [#3153](https://github.com/authup/authup/issues/3153)
* post-review hardening for OAuth2 authorize + RP-initiated logout ([#3216](https://github.com/authup/authup/issues/3216)) ([423849d](https://github.com/authup/authup/commit/423849d186bb5577b129c3138fb3ef72365a3578))
* rp-initiated logout & authorize hardening (plan 041 audit follow-ups) ([#3197](https://github.com/authup/authup/issues/3197)) ([781c097](https://github.com/authup/authup/commit/781c097ef3a6fb911bc666eb76b580552afafa5e))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52

## [1.0.0-beta.51](https://github.com/authup/authup/compare/v1.0.0-beta.50...v1.0.0-beta.51) (2026-07-02)


### ⚠ BREAKING CHANGES

* **access,server-core:** actor-relative realm_scope with uniform entity + junction gating ([#3151](https://github.com/authup/authup/issues/3151))

### Features

* **client-web-kit:** confirm entity deletion via AlertDialog + upgrade @vuecs/* to latest ([#3173](https://github.com/authup/authup/issues/3173)) ([f48cdbf](https://github.com/authup/authup/commit/f48cdbf26ba34c4615d973c059a8a739f81cc069))
* **client-web-kit:** realm_scope UI follow-up — labels + assignment-time scope (plan 034) ([#3168](https://github.com/authup/authup/issues/3168)) ([aab1fb0](https://github.com/authup/authup/commit/aab1fb0a3e7e88f2edb9dc0ce23748b0cf8aae7a))


### Bug Fixes

* **access,server-core:** actor-relative realm_scope with uniform entity + junction gating ([#3151](https://github.com/authup/authup/issues/3151)) ([0617e44](https://github.com/authup/authup/commit/0617e4430585bb33ab1937b917d7b630f43c8b70))
* **deps:** normalize peer/dependency/dev classification across packages ([#3172](https://github.com/authup/authup/issues/3172)) ([c09f383](https://github.com/authup/authup/commit/c09f38315e5c569990b6540baf87cef0f3d8b663))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51

## [1.0.0-beta.50](https://github.com/authup/authup/compare/v1.0.0-beta.49...v1.0.0-beta.50) (2026-06-24)


### ⚠ BREAKING CHANGES

* **deps:** node >= 22.13 is now required; node 20 is no longer supported.

### Features

* localized error toasts, conformant OpenID discovery, UI cleanups ([#3137](https://github.com/authup/authup/issues/3137)) ([77bc9e5](https://github.com/authup/authup/commit/77bc9e580d961e6af63f79f8bcbad5b09155d23a))


### Miscellaneous Chores

* **deps:** upgrade hapic to v3, @hapic/oauth2 to v4, require node &gt;= 22 ([#3134](https://github.com/authup/authup/issues/3134)) ([07503bc](https://github.com/authup/authup/commit/07503bc87b43227cf1b5e03573242d22722a0b08))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50

## [1.0.0-beta.49](https://github.com/authup/authup/compare/v1.0.0-beta.48...v1.0.0-beta.49) (2026-06-13)


### Features

* complete i18n UI coverage sweep (plan 021) ([#3121](https://github.com/authup/authup/issues/3121)) ([2a50bbe](https://github.com/authup/authup/commit/2a50bbe15feaa03320bb986b555f65036682dc05))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49

## [1.0.0-beta.48](https://github.com/authup/authup/compare/v1.0.0-beta.47...v1.0.0-beta.48) (2026-06-12)


### Bug Fixes

* ensure consistent version for release ([4f983df](https://github.com/authup/authup/commit/4f983dff265156d412fad8b1f3e88d2f632c3e6d))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48

## [1.0.0-beta.47](https://github.com/authup/authup/compare/v1.0.0-beta.46...v1.0.0-beta.47) (2026-06-12)


### Features

* localized block-based mail templating via ilingo & @authup/i18n ([#3109](https://github.com/authup/authup/issues/3109)) ([69c776e](https://github.com/authup/authup/commit/69c776ef12b6a9746af1492f031392a4ba4644ed))
* per-realm web client login, realm chooser & backend-served auth workflow UI ([#3104](https://github.com/authup/authup/issues/3104)) ([80a1cce](https://github.com/authup/authup/commit/80a1cce4f137c4e94e70fd0c27404e6b5637a200))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47

## [1.0.0-beta.46](https://github.com/authup/authup/compare/v1.0.0-beta.45...v1.0.0-beta.46) (2026-06-09)


### Bug Fixes

* ensure consistent version for release ([99f858b](https://github.com/authup/authup/commit/99f858b94e75e3c21c8293333aba53e8adbfbcdc))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46

## [1.0.0-beta.45](https://github.com/authup/authup/compare/v1.0.0-beta.44...v1.0.0-beta.45) (2026-06-09)


### Features

* **client-web:** brand theme overhaul — logo, surface tokens, dark-mode fixes ([#3096](https://github.com/authup/authup/issues/3096)) ([fed755b](https://github.com/authup/authup/commit/fed755b46bc3c0dc8b6cc0e73e4ccc798b2f8ca3))
* **i18n:** apply translations across client-web & client-web-kit UI ([#3095](https://github.com/authup/authup/issues/3095)) ([33dbe72](https://github.com/authup/authup/commit/33dbe72cf71ebd674d297dc378b5509b441b7de1))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45
  * peerDependencies
    * @authup/errors bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45
