# Changelog

## [1.0.0-beta.84](https://github.com/authup/authup/compare/v1.0.0-beta.83...v1.0.0-beta.84) (2027-01-01)


### ⚠ BREAKING CHANGES

* **client-web-kit:** deny a permission check whose realm is undefined
* **server-core:** `usePermissionCheck` denies while a passed `realm` is `undefined`

### Features

* **server-core:** make the time bucket of [@stats](https://github.com/stats) optional ([#4231](https://github.com/authup/authup/issues/4231)) ([6b7ba3d](https://github.com/authup/authup/commit/6b7ba3dd0a1aa9cb9ac07b8cbad3fdbea75554bd))


### Bug Fixes

* **client-web-kit:** deny a permission check whose realm is undefined ([6b7ba3d](https://github.com/authup/authup/commit/6b7ba3dd0a1aa9cb9ac07b8cbad3fdbea75554bd))
* **client-web-kit:** keep useId stable between the server render and the browser ([#4232](https://github.com/authup/authup/issues/4232)) ([6b7ba3d](https://github.com/authup/authup/commit/6b7ba3dd0a1aa9cb9ac07b8cbad3fdbea75554bd))
* **deps:** bump the minorandpatch group across 1 directory with 6 updates ([#4257](https://github.com/authup/authup/issues/4257)) ([0a65027](https://github.com/authup/authup/commit/0a650270a8510054e9a8c893e68dc18081d38d2e))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/client-web-kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/core-http-kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/core-kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/core-realtime-kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/errors bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/i18n bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/specs bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### ⚠ BREAKING CHANGES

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

## [1.0.0-beta.82](https://github.com/authup/authup/compare/v1.0.0-beta.81...v1.0.0-beta.82) (2026-12-21)


### Bug Fixes

* ensure consistent version for release ([c8ee10a](https://github.com/authup/authup/commit/c8ee10a65aa8fd71243482841aaec320312b8102))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/client-web-kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/core-http-kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/core-kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/core-realtime-kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/errors bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/i18n bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/specs bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82

## [1.0.0-beta.81](https://github.com/authup/authup/compare/v1.0.0-beta.80...v1.0.0-beta.81) (2026-12-21)


### ⚠ BREAKING CHANGES

* **client-web-components:** AEntityDataView is AEntityCollectionView, useEntityDataView / provideDataViewStore are useEntityCollectionView / provideEntityCollectionViewStore, EventDataViewField is EventViewField. AEntityCollectionView takes a `body` slot instead of `columns` and cell slots. ARealmSwitcher drops `mode`, ARealmPicker drops `recentIds`.
* **access:** the renamed exports are listed under "@authup/access exports fewer names" in docs/src/guide/deployment/upgrading.md.
* **access:** see "@authup/access exports fewer names" and "The default permissionBinding evaluator checks the identity's grants" in docs/src/guide/deployment/upgrading.md.
* show owners and browse definitions by folder in the admin console ([#4134](https://github.com/authup/authup/issues/4134))
* Creating a folder without a realm (`realmId` absent or `null`) creates a global folder instead of one in the realm of the actor. Send `realmId`, or create it through `/realms/:realmId/paths`.
* system.permission-binding, system.client-owned, system.client-names-self-manage and system.user-names-self-manage are now system.permission_binding, system.client_owned, system.client_names_self_manage and system.user_names_self_manage. Update a provisioning file that names one of them.

### Features

* add global folders and file roles, permissions and policies ([#4133](https://github.com/authup/authup/issues/4133)) ([216b478](https://github.com/authup/authup/commit/216b47836556a53c56e68814032d51d63d6404f4))
* **client-web-components:** entity collection views with a table/grid switch ([#4159](https://github.com/authup/authup/issues/4159)) ([48d3370](https://github.com/authup/authup/commit/48d3370f5081ef459c8da2ad6edea485713b750c)), refs [#4160](https://github.com/authup/authup/issues/4160)
* recognise a client by certificate authority and subject, dns name or uri ([#4119](https://github.com/authup/authup/issues/4119)) ([ba16f47](https://github.com/authup/authup/commit/ba16f47a10273403f14d1e2d75c1bd5c6ca9da67))
* show owners and browse definitions by folder in the admin console ([#4134](https://github.com/authup/authup/issues/4134)) ([ea414a5](https://github.com/authup/authup/commit/ea414a5fb33e277ea57b7d16e530d048dbc62c86))


### Bug Fixes

* **client-web-components:** keep filtered lists and empty states in sync ([#4136](https://github.com/authup/authup/issues/4136)) ([b802d83](https://github.com/authup/authup/commit/b802d832186a891d83b0f9a300ad337055d1827b))
* **deps:** bump the minorandpatch group across 1 directory with 16 updates ([#4130](https://github.com/authup/authup/issues/4130)) ([32cb038](https://github.com/authup/authup/commit/32cb0386ef8fa28fc1a85bcca659b39a8811412e))
* show the server's validation issues on the form fields ([#4131](https://github.com/authup/authup/issues/4131)) ([66010f5](https://github.com/authup/authup/commit/66010f5738b38ff83032bfb8a382fb1e00a9502c))


### Code Refactoring

* **access:** define a policy, not a policy type ([#4152](https://github.com/authup/authup/issues/4152)) ([5c9b87b](https://github.com/authup/authup/commit/5c9b87ba5ad4a9cba0add3164a254676550b04cc))
* **access:** trim the public api and check grants by default ([#4146](https://github.com/authup/authup/issues/4146)) ([30b5bfd](https://github.com/authup/authup/commit/30b5bfda801e6e9a6f3398e18060423a2a2bb891))
* use snake_case names for the built-in policies ([#4129](https://github.com/authup/authup/issues/4129)) ([5c20cde](https://github.com/authup/authup/commit/5c20cdef0f2b4f07fc079a6fc34a1b8b00b702e4))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/client-web-kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/core-http-kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/core-kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/core-realtime-kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/errors bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/i18n bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/specs bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81

## [1.0.0-beta.80](https://github.com/authup/authup/compare/v1.0.0-beta.79...v1.0.0-beta.80) (2026-12-17)


### Features

* **client-web-components:** export the record summary card ([fe51395](https://github.com/authup/authup/commit/fe5139589b2828e0f3e73885c7ddd9e11ff7ebef))
* **client-web-components:** list the recently used realms first in the realm switcher ([fe51395](https://github.com/authup/authup/commit/fe5139589b2828e0f3e73885c7ddd9e11ff7ebef))
* translate the sort toolbar and button loading labels and describe client secret modes ([0096b4e](https://github.com/authup/authup/commit/0096b4ee9ae3a264c9404569289977855a89006a))


### Bug Fixes

* **access:** allow a field name of fewer than three characters in an attribute names policy ([fe51395](https://github.com/authup/authup/commit/fe5139589b2828e0f3e73885c7ddd9e11ff7ebef))
* **client-web-components:** create clients and identity providers in the managed realm ([fe51395](https://github.com/authup/authup/commit/fe5139589b2828e0f3e73885c7ddd9e11ff7ebef))
* **client-web-components:** edit every options schema of a custom policy type and hold its bounds ([fe51395](https://github.com/authup/authup/commit/fe5139589b2828e0f3e73885c7ddd9e11ff7ebef))
* **client-web-components:** label the policy rule builder and give its inputs no shared id ([fe51395](https://github.com/authup/authup/commit/fe5139589b2828e0f3e73885c7ddd9e11ff7ebef))
* **client-web-components:** read whole numbers strictly in the url generator and the rule builder ([fe51395](https://github.com/authup/authup/commit/fe5139589b2828e0f3e73885c7ddd9e11ff7ebef))
* show the loading state on the login, mfa and secret rotation buttons ([165c59b](https://github.com/authup/authup/commit/165c59bc6194e0740d1232c2bb704bccc46b30c8))
* use the default radio description layout in the secret rotation dialog ([d7d948d](https://github.com/authup/authup/commit/d7d948d4be9209ae6a0496c163f3bd61299aeee1))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/client-web-kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/core-http-kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/core-kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/core-realtime-kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/errors bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/i18n bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/specs bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Features

* **access:** name the resource an attributes policy reads and check its query keys ([#4071](https://github.com/authup/authup/issues/4071)) ([f3ca875](https://github.com/authup/authup/commit/f3ca8757a41668c3a2354402afee94558c88b503))
* **authup:** print the JSON Schema of a theme manifest with authup theme schema ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **client-web-components:** add a sort chip bar to multi-sort data views ([#4070](https://github.com/authup/authup/issues/4070)) ([229bd09](https://github.com/authup/authup/commit/229bd09f3b6329f13bb3599fab75d042b3532d44))
* **client-web-components:** build the attributes policy query from rules ([#4080](https://github.com/authup/authup/issues/4080)) ([212e390](https://github.com/authup/authup/commit/212e390d2ca5f6bcef5484cea844b472b6a29ac3))
* **client-web-components:** generate the policy data fields of the permission check ([#4066](https://github.com/authup/authup/issues/4066)) ([9da6d23](https://github.com/authup/authup/commit/9da6d23ad134ca1efcbdb702558119012041aae8))
* **client-web-components:** generated options form for custom policy types ([#2600](https://github.com/authup/authup/issues/2600)) ([4f53790](https://github.com/authup/authup/commit/4f53790f965b894f851ca9997d994b074ab6a322))
* **core-realtime-kit:** let the client manager send a handshake auth object of the caller's choice ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* declare rapiq field types on the entity schemas ([#4079](https://github.com/authup/authup/issues/4079)) ([d205e71](https://github.com/authup/authup/commit/d205e7181bc469b13b03cedf3fcf8796ede10c5b))
* keep filter values as text for the typed receiver and check policy values with rapiq 2.12 ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* name the resource of an attribute names policy and pick names from its fields ([#4098](https://github.com/authup/authup/issues/4098)) ([21dcff3](https://github.com/authup/authup/commit/21dcff358ee3d664a8f27849643c1429c9d7072c))
* **server-console-kit:** describe the theme manifest as a JSON Schema ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** declare the field types of the user locale and color mode ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** let clients own policies ([#4058](https://github.com/authup/authup/issues/4058)) ([03222b6](https://github.com/authup/authup/commit/03222b65539394eba6d13f62f87afababd079ac6))
* **server-core:** refuse an attributes policy value its resource field type does not hold ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** register custom policy types from configured modules ([#3676](https://github.com/authup/authup/issues/3676)) ([4f53790](https://github.com/authup/authup/commit/4f53790f965b894f851ca9997d994b074ab6a322))


### Bug Fixes

* **client-web-components:** hold back premature policy option issues ([#4077](https://github.com/authup/authup/issues/4077)) ([229bd09](https://github.com/authup/authup/commit/229bd09f3b6329f13bb3599fab75d042b3532d44))
* **client-web-components:** keep a stored attributes policy query the rules cannot show unchanged ([41962ad](https://github.com/authup/authup/commit/41962ad2f496823fd3fc141d268e695f1a0b9e65))
* **client-web-components:** validate a list entry against its current bounds ([#4093](https://github.com/authup/authup/issues/4093)) ([001099e](https://github.com/authup/authup/commit/001099e4e1d7611dec1b2bf22a4b12cfd14a3206))
* **deps:** bump the minorandpatch group and allow mysql RSA key retrieval ([#4049](https://github.com/authup/authup/issues/4049)) ([ced9ab0](https://github.com/authup/authup/commit/ced9ab0c76e76ed7202661e932c65b619b4a64db))
* **deps:** bump the minorandpatch group with 3 updates ([#4083](https://github.com/authup/authup/issues/4083)) ([fb67f68](https://github.com/authup/authup/commit/fb67f68347a9f2a8d2f66fcb2dc63b96caf42230))
* **errors:** answer the fallback status for a code that names an inherited object member ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-adapter-kit:** refuse a bearer value that is not one token ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** count a webauthn registration the library refuses as a failed attempt ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** keep an error no handler answered in the production access log ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** lock a deleted policy and its subtree FOR UPDATE again ([41962ad](https://github.com/authup/authup/commit/41962ad2f496823fd3fc141d268e695f1a0b9e65))
* **server-core:** log only the code of a refused webauthn registration ([41962ad](https://github.com/authup/authup/commit/41962ad2f496823fd3fc141d268e695f1a0b9e65))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/client-web-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-http-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-realtime-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/errors bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/i18n bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/specs bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79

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

### Features

* **client-admin-console:** adopt vuecs features and rework header and navigation ([#3995](https://github.com/authup/authup/issues/3995)) ([1b530ef](https://github.com/authup/authup/commit/1b530ef0c2c6e1d301a5c8f208af5f957a6f2693))
* **client-admin-console:** check permissions and section the record overviews ([#3962](https://github.com/authup/authup/issues/3962)) ([33448df](https://github.com/authup/authup/commit/33448dfc3fc199954a538a08428db6f5981d1580))
* **client-admin-console:** give every record view its own route ([#3961](https://github.com/authup/authup/issues/3961)) ([9c087d8](https://github.com/authup/authup/commit/9c087d882f8a8eef44371c4982528550e03aeaf3))
* **client-admin-console:** live URL generator, cross-realm performer filter, permission check data ([#3971](https://github.com/authup/authup/issues/3971)) ([9cb5081](https://github.com/authup/authup/commit/9cb50818440bb182fc50a79a9fe60d6b1c2490a5))
* **client-admin-console:** record pages for sessions and events, one activity view ([#3969](https://github.com/authup/authup/issues/3969)) ([8c7522e](https://github.com/authup/authup/commit/8c7522e3bac436abb25bf9334f4ca7ceffb0f899))
* **client-web-components:** host-defined form section layout and order ([#3984](https://github.com/authup/authup/issues/3984)) ([affef3d](https://github.com/authup/authup/commit/affef3dece17fdfe16ffeaf2a010c618f0bacab2))
* **client-web-components:** realm switcher at the top of the admin sidebar ([#3998](https://github.com/authup/authup/issues/3998)) ([0d1893a](https://github.com/authup/authup/commit/0d1893a1531fa02404b605f8eb2fa1db37010cb7))
* **client-web-components:** reusable junction assignment views ([#3978](https://github.com/authup/authup/issues/3978)) ([1c5312b](https://github.com/authup/authup/commit/1c5312b3e643c78e2a14b33c33e41ee9c1303022))
* **client-web-components:** reusable record views with a link resolver ([#3981](https://github.com/authup/authup/issues/3981)) ([82245d3](https://github.com/authup/authup/commit/82245d3500e3f4d0485a3ff56a344bb6849ca454))
* **client-web-components:** show the account prompt as account rows ([#3992](https://github.com/authup/authup/issues/3992)) ([af0f510](https://github.com/authup/authup/commit/af0f5106c30913f683d43015c0f7d26b384193da))
* custom user and role attributes under attributes ([#4016](https://github.com/authup/authup/issues/4016)) ([739c6f0](https://github.com/authup/authup/commit/739c6f0c45dd076c2fe706ee0b912118c0f754fa))
* per-realm workflow settings ([#4020](https://github.com/authup/authup/issues/4020)) ([4f0bf16](https://github.com/authup/authup/commit/4f0bf160c5ca3a5a7c97bb5aa70753972c8087a4))
* rapiq filter syntax and url page state in data views, bump vuecs ([#4010](https://github.com/authup/authup/issues/4010)) ([e74e0bb](https://github.com/authup/authup/commit/e74e0bbaeb5d3178de495b486a87d9f7100e14cb))
* realm-aware device page and attribute and preference forms ([#4036](https://github.com/authup/authup/issues/4036)) ([14f7c8e](https://github.com/authup/authup/commit/14f7c8e3f00e63eb98e412106fc8e6cf64b80384))
* serve a landing page to browsers at GET / ([#4006](https://github.com/authup/authup/issues/4006)) ([57a86b9](https://github.com/authup/authup/commit/57a86b95eae89efe7cb61cdad24fd8598d841744))
* serve the deployment status at /.well-known/authup-configuration ([#4007](https://github.com/authup/authup/issues/4007)) ([41c5997](https://github.com/authup/authup/commit/41c5997d19ba0bf5d8d11dd367344cf557f33c8e))
* split the components out of client-web-kit into client-web-components ([#3960](https://github.com/authup/authup/issues/3960)) ([2d439d3](https://github.com/authup/authup/commit/2d439d394c2afcc3497694fe17114d93e3f1c372))
* store attribute values with their type ([#4015](https://github.com/authup/authup/issues/4015)) ([f8bd0f9](https://github.com/authup/authup/commit/f8bd0f9ab62219eda04a36818a1ed2e8a3672f2e))


### Bug Fixes

* adopt vuecs, vite and hapic features ([#4043](https://github.com/authup/authup/issues/4043)) ([e73c5f5](https://github.com/authup/authup/commit/e73c5f5460caeca8761262ab4e636e9466e46e33)), closes [#4001](https://github.com/authup/authup/issues/4001)
* beta.78 review follow-ups (policy options, legacy attributes, refresh queue, versions) ([#4046](https://github.com/authup/authup/issues/4046)) ([01c08b9](https://github.com/authup/authup/commit/01c08b927d86925e7e84dad56a785423ec28a092))
* **deps:** bump the minorandpatch group across 1 directory with 15 updates ([#3972](https://github.com/authup/authup/issues/3972)) ([47966fc](https://github.com/authup/authup/commit/47966fc1501d606164beb1e5f28d69946506fb77))


### Code Refactoring

* **client-web-components:** adopt the released vuecs components ([#3987](https://github.com/authup/authup/issues/3987)) ([2a31cd6](https://github.com/authup/authup/commit/2a31cd633929a7187108f5f090d629c3cc2fa4c2))
* **client-web-kit:** replace useTranslator with @ilingo/vue useTranslate ([#3991](https://github.com/authup/authup/issues/3991)) ([db81b61](https://github.com/authup/authup/commit/db81b61f4c1fbc76f775eb9c2294493ce2da3db2))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/client-web-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-http-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-realtime-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/errors bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/i18n bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/specs bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
