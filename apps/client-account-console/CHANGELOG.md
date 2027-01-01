# Changelog

## [1.0.0-beta.84](https://github.com/authup/authup/compare/v1.0.0-beta.83...v1.0.0-beta.84) (2027-01-01)


### Bug Fixes

* ensure consistent version for release ([2a0278e](https://github.com/authup/authup/commit/2a0278ea2c8df5f6055b25fdbb9b426b64115a48))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-components bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/client-web-components-theme bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/client-web-kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/client-web-theme bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/core-http-kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/core-kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/i18n bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/specs bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84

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

## [1.0.0-beta.82](https://github.com/authup/authup/compare/v1.0.0-beta.81...v1.0.0-beta.82) (2026-12-21)


### Bug Fixes

* ensure consistent version for release ([c8ee10a](https://github.com/authup/authup/commit/c8ee10a65aa8fd71243482841aaec320312b8102))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-components bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/client-web-components-theme bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/client-web-kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/client-web-theme bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/core-http-kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/core-kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/i18n bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/specs bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82

## [1.0.0-beta.81](https://github.com/authup/authup/compare/v1.0.0-beta.80...v1.0.0-beta.81) (2026-12-21)


### ⚠ BREAKING CHANGES

* **client-web-kit:** buildAuthorizeURL sends no prompt unless it is given one. Pass prompt: 'select_account' for the account chooser.
* **server-core:** GET /userinfo answers the standard claims (sub, given_name, email_verified, ...) limited to the token's scopes instead of the user record, and refuses a client's own token with 403.

### Features

* **client-web-kit:** session robustness, ssr-aware storage and tree-shakeable login helpers ([#4156](https://github.com/authup/authup/issues/4156)) ([2926b22](https://github.com/authup/authup/commit/2926b226bb3696078fc3cf2cf882a9ab890d1a58))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 16 updates ([#4130](https://github.com/authup/authup/issues/4130)) ([32cb038](https://github.com/authup/authup/commit/32cb0386ef8fa28fc1a85bcca659b39a8811412e))
* **server-core:** answer OpenID Connect claims on /userinfo ([#4132](https://github.com/authup/authup/issues/4132)) ([2add74d](https://github.com/authup/authup/commit/2add74dab87d4b4978b6acd4b2d0db9b387c0098))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-components bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/client-web-components-theme bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/client-web-kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/client-web-theme bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/core-http-kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/core-kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/i18n bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/specs bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81

## [1.0.0-beta.80](https://github.com/authup/authup/compare/v1.0.0-beta.79...v1.0.0-beta.80) (2026-12-17)


### Bug Fixes

* ensure consistent version for release ([60d30b5](https://github.com/authup/authup/commit/60d30b5789ae2c1aeea900a4a542dba1cc3df089))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-components bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/client-web-components-theme bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/client-web-kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/client-web-theme bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/core-http-kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/core-kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/i18n bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/specs bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Features

* **authup:** print the JSON Schema of a theme manifest with authup theme schema ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **core-realtime-kit:** let the client manager send a handshake auth object of the caller's choice ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* keep filter values as text for the typed receiver and check policy values with rapiq 2.12 ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-console-kit:** describe the theme manifest as a JSON Schema ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** declare the field types of the user locale and color mode ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** refuse an attributes policy value its resource field type does not hold ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))


### Bug Fixes

* **deps:** bump the minorandpatch group and allow mysql RSA key retrieval ([#4049](https://github.com/authup/authup/issues/4049)) ([ced9ab0](https://github.com/authup/authup/commit/ced9ab0c76e76ed7202661e932c65b619b4a64db))
* **errors:** answer the fallback status for a code that names an inherited object member ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-adapter-kit:** refuse a bearer value that is not one token ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** count a webauthn registration the library refuses as a failed attempt ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** keep an error no handler answered in the production access log ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-components bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/client-web-components-theme bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/client-web-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/client-web-theme bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-http-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/i18n bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/specs bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### ⚠ BREAKING CHANGES

* custom user attributes are no longer merged into the user record; read them with fields=+attributes. locale and colorMode are written through the user, not as /user-attributes rows.
* **client-web-kit:** @authup/client-web-kit no longer exports useTranslator. Import useTranslate from @ilingo/vue instead. It honors ctx.locale instead of always forcing the active locale, and a missing key or an empty-string translation resolves to the namespaced key (namespace.key) instead of ctx.key or an empty string.
* **client-web-components:** AJunctionAssignDialog is no longer exported; the assign dialog of AJunctionAssignments comes from @vuecs/assignments, which is a new peer dependency together with @vuecs/table-card. A host translates its labels by spreading buildAssignmentDefaults() into the defaults of app.use(vuecs, ...).
* components, buildVuecsInstallOptions, the form defaults and the components option of install() are no longer exported by @authup/client-web-kit. Import them from @authup/client-web-components and register global components with its install(app, { components }). Replace @authup/client-web-kit-theme with @authup/client-web-components-theme (clientWebKitTheme is now clientWebComponentsTheme).
* **client-web-kit:** syncTranslatorLocaleFromManager is removed from @authup/client-web-kit. Call syncLocale(app, { match: matchLocale }) from @ilingo/vuecs instead.

### Features

* **client-admin-console:** adopt vuecs features and rework header and navigation ([#3995](https://github.com/authup/authup/issues/3995)) ([1b530ef](https://github.com/authup/authup/commit/1b530ef0c2c6e1d301a5c8f208af5f957a6f2693))
* **client-web-admin-kit:** embeddable entity data views on @vuecs/filters ([#3951](https://github.com/authup/authup/issues/3951)) ([34ad662](https://github.com/authup/authup/commit/34ad6629e40f5109bce8c85904a59fdd9e9d8f03))
* **client-web-components:** host-defined form section layout and order ([#3984](https://github.com/authup/authup/issues/3984)) ([affef3d](https://github.com/authup/authup/commit/affef3dece17fdfe16ffeaf2a010c618f0bacab2))
* **client-web-kit:** adopt @vuecs/data 1.0, translated toast labels and a pagination landmark ([#3953](https://github.com/authup/authup/issues/3953)) ([f4b9895](https://github.com/authup/authup/commit/f4b9895f2358342fe32fb649db4d3eed2f93caae)), closes [#3955](https://github.com/authup/authup/issues/3955)
* **client-web-kit:** adopt new vuecs and ilingo locale and pagination features ([#3938](https://github.com/authup/authup/issues/3938)) ([58990a5](https://github.com/authup/authup/commit/58990a563be0a0a8c3859b7e6ede82019f42ab4c))
* custom user and role attributes under attributes ([#4016](https://github.com/authup/authup/issues/4016)) ([739c6f0](https://github.com/authup/authup/commit/739c6f0c45dd076c2fe706ee0b912118c0f754fa))
* rapiq filter syntax and url page state in data views, bump vuecs ([#4010](https://github.com/authup/authup/issues/4010)) ([e74e0bb](https://github.com/authup/authup/commit/e74e0bbaeb5d3178de495b486a87d9f7100e14cb))
* realm-aware device page and attribute and preference forms ([#4036](https://github.com/authup/authup/issues/4036)) ([14f7c8e](https://github.com/authup/authup/commit/14f7c8e3f00e63eb98e412106fc8e6cf64b80384))
* split the components out of client-web-kit into client-web-components ([#3960](https://github.com/authup/authup/issues/3960)) ([2d439d3](https://github.com/authup/authup/commit/2d439d394c2afcc3497694fe17114d93e3f1c372))
* store attribute values with their type ([#4015](https://github.com/authup/authup/issues/4015)) ([f8bd0f9](https://github.com/authup/authup/commit/f8bd0f9ab62219eda04a36818a1ed2e8a3672f2e))


### Bug Fixes

* adopt vuecs, vite and hapic features ([#4043](https://github.com/authup/authup/issues/4043)) ([e73c5f5](https://github.com/authup/authup/commit/e73c5f5460caeca8761262ab4e636e9466e46e33)), closes [#4001](https://github.com/authup/authup/issues/4001)
* **client-admin-console:** give a record opened by its name the URL of its id ([#3990](https://github.com/authup/authup/issues/3990)) ([24b5693](https://github.com/authup/authup/commit/24b5693cc22838df0b05620fcf798c0461243a02))
* **deps:** bump the minorandpatch group across 1 directory with 15 updates ([#3972](https://github.com/authup/authup/issues/3972)) ([47966fc](https://github.com/authup/authup/commit/47966fc1501d606164beb1e5f28d69946506fb77))


### Code Refactoring

* **client-web-components:** adopt the released vuecs components ([#3987](https://github.com/authup/authup/issues/3987)) ([2a31cd6](https://github.com/authup/authup/commit/2a31cd633929a7187108f5f090d629c3cc2fa4c2))
* **client-web-kit:** replace useTranslator with @ilingo/vue useTranslate ([#3991](https://github.com/authup/authup/issues/3991)) ([db81b61](https://github.com/authup/authup/commit/db81b61f4c1fbc76f775eb9c2294493ce2da3db2))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-components bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/client-web-components-theme bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/client-web-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/client-web-theme bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-http-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/i18n bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/specs bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78

## [1.0.0-beta.77](https://github.com/authup/authup/compare/v1.0.0-beta.76...v1.0.0-beta.77) (2026-11-23)


### ⚠ BREAKING CHANGES

* APathPicker, APolicyPicker, AClientPicker and ARealmPicker (the form picker) are renamed to AForm<Entity>Picker; ARealmGrid is renamed to ARealmPicker.

### Features

* bump rapiq and vuecs, adopt their new features ([#3898](https://github.com/authup/authup/issues/3898)) ([83d9bcb](https://github.com/authup/authup/commit/83d9bcba1c05d12a0126b1b557082a89f20d2774))
* encode kit path ids, realm picker layouts, error and cache fixes ([#3900](https://github.com/authup/authup/issues/3900)) ([4245ac2](https://github.com/authup/authup/commit/4245ac22ef95120853b38a00c40391546ac2d4e0))


### Bug Fixes

* console shell csp and config global, web-kit form and scope fixes ([#3893](https://github.com/authup/authup/issues/3893)) ([50e1b0d](https://github.com/authup/authup/commit/50e1b0d9653a5a7f05bce65a32a426c91b8ba777))
* **deps:** bump all dependencies except typescript and envix ([#3880](https://github.com/authup/authup/issues/3880)) ([7e85d52](https://github.com/authup/authup/commit/7e85d52b0e89e63f715aa80ab5469e3e0047c0f4))
* write explicit extensions on relative imports ([f08d954](https://github.com/authup/authup/commit/f08d954210d0da91b9513f416e863c2e230a61c0)), closes [#3843](https://github.com/authup/authup/issues/3843)


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/client-web-theme bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/core-http-kit bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/core-kit bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/i18n bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/kit bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/specs bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77

## [1.0.0-beta.76](https://github.com/authup/authup/compare/v1.0.0-beta.75...v1.0.0-beta.76) (2026-11-13)


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 38 updates ([#3837](https://github.com/authup/authup/issues/3837)) ([ec11818](https://github.com/authup/authup/commit/ec11818f5d5cd6aa35bc3a1948e8173fce4027e4))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/client-web-theme bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/core-http-kit bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/core-kit bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/i18n bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/kit bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/specs bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76

## [1.0.0-beta.75](https://github.com/authup/authup/compare/v1.0.0-beta.74...v1.0.0-beta.75) (2026-11-12)


### Features

* **server-core:** register a tag-invalidated read cache ([#3815](https://github.com/authup/authup/issues/3815)) ([2979752](https://github.com/authup/authup/commit/2979752178de23d057bd761747b8fc6db2d53542))


### Bug Fixes

* **deps:** bump the minorandpatch group with 4 updates ([#3807](https://github.com/authup/authup/issues/3807)) ([2a2567f](https://github.com/authup/authup/commit/2a2567fbdc1ac26483d9aa37c6022f44fce4c8f7))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/client-web-theme bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/core-http-kit bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/core-kit bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/i18n bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/kit bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/specs bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75

## [1.0.0-beta.74](https://github.com/authup/authup/compare/v1.0.0-beta.73...v1.0.0-beta.74) (2026-11-09)


### Bug Fixes

* **deps:** bump the minorandpatch group with 4 updates ([#3800](https://github.com/authup/authup/issues/3800)) ([de6f7d8](https://github.com/authup/authup/commit/de6f7d84cdb9bcb03cb809866a206de98fb92254))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/client-web-theme bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/core-http-kit bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/core-kit bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/i18n bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/kit bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/specs bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74

## [1.0.0-beta.73](https://github.com/authup/authup/compare/v1.0.0-beta.72...v1.0.0-beta.73) (2026-11-01)


### ⚠ BREAKING CHANGES

* All Authup packages now require Node.js >=26.0.0.

### Bug Fixes

* **deps-dev:** bump happy-dom from 20.14.6 to 21.0.4 ([#3766](https://github.com/authup/authup/issues/3766)) ([e379de7](https://github.com/authup/authup/commit/e379de751d653557652b907d0a7a0a20b2a3584e))
* **deps:** bump the minorandpatch group across 1 directory with 8 updates ([#3776](https://github.com/authup/authup/issues/3776)) ([f527380](https://github.com/authup/authup/commit/f527380156bcc4934b415a77a5f860799de7694e))
* **deps:** bump the minorandpatch group with 4 updates ([#3783](https://github.com/authup/authup/issues/3783)) ([3194b6d](https://github.com/authup/authup/commit/3194b6da88b8552c9d4b66eec8c782197021f832))


### Build System

* require Node.js 26 and upgrade eslint config ([af74365](https://github.com/authup/authup/commit/af74365e779dfac0bdda276bfb77b822f47730fa))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/client-web-theme bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/core-http-kit bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/core-kit bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/i18n bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/kit bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/specs bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73

## [1.0.0-beta.72](https://github.com/authup/authup/compare/v1.0.0-beta.71...v1.0.0-beta.72) (2026-10-27)


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 6 updates ([#3762](https://github.com/authup/authup/issues/3762)) ([355fb17](https://github.com/authup/authup/commit/355fb17ffe76ecf53d3d4c352138a20bd1410fda))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/client-web-theme bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/core-http-kit bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/core-kit bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/i18n bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/kit bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/specs bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72

## [1.0.0-beta.71](https://github.com/authup/authup/compare/v1.0.0-beta.70...v1.0.0-beta.71) (2026-10-20)


### Bug Fixes

* ensure consistent version for release ([fef42da](https://github.com/authup/authup/commit/fef42da2ee5197d92d1196409b321826f36e7cc3))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/client-web-theme bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/core-http-kit bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/core-kit bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/i18n bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/kit bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/specs bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71

## [1.0.0-beta.70](https://github.com/authup/authup/compare/v1.0.0-beta.69...v1.0.0-beta.70) (2026-10-19)


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 8 updates ([#3747](https://github.com/authup/authup/issues/3747)) ([072e407](https://github.com/authup/authup/commit/072e40743474056fd6cb5c4bdf2ff912d172b2f0))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/client-web-theme bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/core-http-kit bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/core-kit bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/i18n bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/kit bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/specs bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70

## [1.0.0-beta.69](https://github.com/authup/authup/compare/v1.0.0-beta.68...v1.0.0-beta.69) (2026-10-14)


### ⚠ BREAKING CHANGES

* harden the HTTP layer, domain events and client cookies (security hardening 3/3) ([#3692](https://github.com/authup/authup/issues/3692))

### Bug Fixes

* **deps:** bump the minorandpatch group with 30 updates ([#3716](https://github.com/authup/authup/issues/3716)) ([a615381](https://github.com/authup/authup/commit/a6153819c733522f4e556df96028d54c8578322a))
* harden the HTTP layer, domain events and client cookies (security hardening 3/3) ([#3692](https://github.com/authup/authup/issues/3692)) ([6f33cd6](https://github.com/authup/authup/commit/6f33cd63e89fbf18ea899cb3fe4bab16c11a45d8))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/client-web-theme bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/core-http-kit bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/core-kit bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/i18n bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/kit bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/specs bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69

## [1.0.0-beta.68](https://github.com/authup/authup/compare/v1.0.0-beta.67...v1.0.0-beta.68) (2026-09-25)


### Features

* localized built-in names, shared console config, admin page harness, provisioning backfill batch ([#3661](https://github.com/authup/authup/issues/3661)) ([34d963f](https://github.com/authup/authup/commit/34d963f12c65c51dabee8316fc5c80ee1c0f3570))


### Bug Fixes

* **authup:** inline dev stylesheets; ship a default console favicon ([#3677](https://github.com/authup/authup/issues/3677)) ([929b008](https://github.com/authup/authup/commit/929b008b33699aafcbfe0cb0f27e3ced794349ca))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/client-web-theme bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/core-http-kit bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/core-kit bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/i18n bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/kit bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/specs bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68

## [1.0.0-beta.67](https://github.com/authup/authup/compare/v1.0.0-beta.66...v1.0.0-beta.67) (2026-09-24)


### Features

* grouped event counts behind GET /events/stats and the admin console dashboard ([#3638](https://github.com/authup/authup/issues/3638)) ([2ef361b](https://github.com/authup/authup/commit/2ef361bbfbcc73ef38f0c3c919e6ac84b970d383))
* organize users and clients in per-realm folders (paths) ([#3615](https://github.com/authup/authup/issues/3615)) ([672a92a](https://github.com/authup/authup/commit/672a92a574340b31b7558d8d8f17a9c89d018647))


### Bug Fixes

* **server-core:** answer the same status for a malformed uuid on every dialect ([#3651](https://github.com/authup/authup/issues/3651)) ([34c22d3](https://github.com/authup/authup/commit/34c22d3e1900a076f40f149a733c3839110a8efe)), closes [#3650](https://github.com/authup/authup/issues/3650)


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/client-web-theme bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/core-http-kit bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/core-kit bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/i18n bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/kit bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/specs bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67

## [1.0.0-beta.66](https://github.com/authup/authup/compare/v1.0.0-beta.65...v1.0.0-beta.66) (2026-09-21)


### Features

* account-level locale and color mode preference ([#3622](https://github.com/authup/authup/issues/3622)) ([66b147c](https://github.com/authup/authup/commit/66b147ca95dd362b232a5806b5f7f181b576b02b))
* **client-web-kit:** default the UI hints from the preference cookies ([#3621](https://github.com/authup/authup/issues/3621)) ([d734681](https://github.com/authup/authup/commit/d734681829229c8562aff964ad9b8055fd8fc5e1))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 19 updates ([#3625](https://github.com/authup/authup/issues/3625)) ([99f4ad5](https://github.com/authup/authup/commit/99f4ad52db40a979fde073f37b08e02172fe945a))
* ensure consistent version for release ([6c4868d](https://github.com/authup/authup/commit/6c4868d7fc634c4b39710965cc536f80a1be1f1a))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/client-web-theme bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/core-http-kit bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/core-kit bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/i18n bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/kit bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/specs bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66

## [1.0.0-beta.65](https://github.com/authup/authup/compare/v1.0.0-beta.64...v1.0.0-beta.65) (2026-09-08)


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 14 updates ([#3573](https://github.com/authup/authup/issues/3573)) ([867a3a2](https://github.com/authup/authup/commit/867a3a230c825649213194be824b69ab6fd6aac4))
* ensure consistent version for release ([c1532f7](https://github.com/authup/authup/commit/c1532f7c05fb1c81f7ee7745f4bacc9dccb35b5a))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/client-web-theme bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/core-http-kit bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/core-kit bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/i18n bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/kit bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/specs bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65

## [1.0.0-beta.64](https://github.com/authup/authup/compare/v1.0.0-beta.63...v1.0.0-beta.64) (2026-09-04)


### ⚠ BREAKING CHANGES

* **server-core,core-kit:** Client.scope and Client.rootUrl are gone from the domain type, the validator, the API payloads and the query schema, and the migration drops both columns with their data.
* **client-web-kit:** `store.user`, the `USER_UPDATED` payload and the `setUser` parameter widen from `Pick<User, 'id' | 'name' | 'displayName'>` to include `email`. Reading `store.user` is unaffected. A caller that CONSTRUCTS one, `store.setUser({ id, name, displayName })`, no longer compiles; pass the whole user row, or add `email`. This is the mirror image of #3481, which narrowed the same alias and was released as breaking for the same reason.
* `defineCLIConfigCommand` is no longer exported by `@authup/server-core`, and the package no longer ships `dist/config-schema.json`.
* **server-core,authup:** move the operator CLI into the authup package ([#3507](https://github.com/authup/authup/issues/3507))
* **server-core,client-web-kit:** /admin, /account and /public move to /console/admin, /console/account and /console/auth/assets with no redirect. Rebuild and redeploy every console together with the server (a dist built for the old base serves a blank console); update proxy rules and bookmarks. buildConsoleLoginURL's output changed, so kit and server must be on the same release. Standalone hosts injecting basePath keep working with their own value; the defaults changed.
* **server-core:** `IClient` gains a required `account` member.

### Features

* configuration is a property of the document, and a console is a service ([#3515](https://github.com/authup/authup/issues/3515)) ([b6fe8ef](https://github.com/authup/authup/commit/b6fe8ef5ceefc7f9564c0c85680fc18f1df9286b))
* **server-core,authup:** move the operator CLI into the authup package ([#3507](https://github.com/authup/authup/issues/3507)) ([3dcfbcd](https://github.com/authup/authup/commit/3dcfbcd50497f99f9683d14b3ed64b2f6a2e0ae0))
* **server-core,client-web-kit:** mount the consoles under /console/{admin,account,auth} ([#3503](https://github.com/authup/authup/issues/3503)) ([581e52c](https://github.com/authup/authup/commit/581e52cb9bd70ecb0753d065d4d3f2e5331d5492))
* **server-core,core-kit:** back-channel logout, locked user/client writes, client column cleanup ([#3540](https://github.com/authup/authup/issues/3540)) ([ba6215a](https://github.com/authup/authup/commit/ba6215ac28f07dec84cc829fdad9d02d8572d2d5))
* **server-core:** authenticate the account console with an opaque session cookie ([#3498](https://github.com/authup/authup/issues/3498)) ([d84b730](https://github.com/authup/authup/commit/d84b730b293c4c8f86af41d752ca1b771772600f))


### Bug Fixes

* **client-account-console:** scope console session cookies to the deployment base path ([#3496](https://github.com/authup/authup/issues/3496)) ([8c7cf38](https://github.com/authup/authup/commit/8c7cf3885580bd76a831bf2b498c7c7ee8a45169)), closes [#3495](https://github.com/authup/authup/issues/3495)
* **client-web-kit:** retain the introspection email on store.user ([#3517](https://github.com/authup/authup/issues/3517)) ([107aff4](https://github.com/authup/authup/commit/107aff4337abdabcabe2c5046281160e55726294)), closes [#3506](https://github.com/authup/authup/issues/3506)
* **deps:** bump the minorandpatch group across 1 directory with 26 updates ([#3537](https://github.com/authup/authup/issues/3537)) ([0ba8493](https://github.com/authup/authup/commit/0ba8493d76b742ee22572f15d65bfcc76bf71032))
* **server-core,docs:** boot on sqlite when no database is configured ([#3549](https://github.com/authup/authup/issues/3549)) ([a730461](https://github.com/authup/authup/commit/a730461746457be2d2a74a055e7c1470a76413b2))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/client-web-theme bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/core-http-kit bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/core-kit bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/i18n bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/kit bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/specs bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64

## [1.0.0-beta.63](https://github.com/authup/authup/compare/v1.0.0-beta.62...v1.0.0-beta.63) (2026-08-20)


### ⚠ BREAKING CHANGES

* **server-core:** align the token endpoint with RFC 7662/7009 ([#3488](https://github.com/authup/authup/issues/3488))
* **client-account-console:** a resource request carrying an expired, revoked or otherwise unverifiable bearer now answers 401 instead of 400. The error code is unchanged. The token endpoint keeps answering 400, but an unparsable refresh token now carries `invalid_grant` rather than `invalid_token`.
* **client-web-kit:** `store.user` and the `USER_UPDATED` dispatcher payload narrow from `User` to `Pick<User, 'id' | 'name' | 'displayName'>`; a consumer reading any other field gets a compile error. The `user` cookie is no longer written, and a same-named cookie on the origin is deleted once per browser. The never-populated `OAuth2TokenPayload.sub_name` is removed.

### Bug Fixes

* **client-account-console:** render a retryable error state on a failed page load ([#3484](https://github.com/authup/authup/issues/3484)) ([11326f2](https://github.com/authup/authup/commit/11326f25a0d433137481ee6a482271a734518244))
* **client-web-kit:** derive the session user from the token introspection ([#3481](https://github.com/authup/authup/issues/3481)) ([2a7bbb9](https://github.com/authup/authup/commit/2a7bbb97aac40a05a3e45afc009ea73f56f42735))
* **server-core:** align the token endpoint with RFC 7662/7009 ([#3488](https://github.com/authup/authup/issues/3488)) ([50cb0f4](https://github.com/authup/authup/commit/50cb0f46749a59bec2abeca23edda64ae8378f89))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/client-web-theme bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/core-http-kit bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/core-kit bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/i18n bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/kit bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/specs bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63

## [1.0.0-beta.62](https://github.com/authup/authup/compare/v1.0.0-beta.61...v1.0.0-beta.62) (2026-08-18)


### Bug Fixes

* **deps:** bump @rapiq/* to ^2.2.0 ([46c660b](https://github.com/authup/authup/commit/46c660b05fa2ad34d7ea233ebbbdd6baa40122c9))
* **deps:** bump the minorandpatch group across 1 directory with 16 updates ([#3461](https://github.com/authup/authup/issues/3461)) ([bb1a33a](https://github.com/authup/authup/commit/bb1a33aa639016f2e0aee54121182cac88b471be))
* **deps:** bump the minorandpatch group across 1 directory with 9 updates ([#3470](https://github.com/authup/authup/issues/3470)) ([b1f9376](https://github.com/authup/authup/commit/b1f9376157ca2f0cb513f03f9c34b1bbe45ab2f2))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/client-web-theme bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/core-http-kit bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/core-kit bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/i18n bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/kit bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/specs bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62

## [1.0.0-beta.61](https://github.com/authup/authup/compare/v1.0.0-beta.60...v1.0.0-beta.61) (2026-08-14)


### Features

* **server-core:** complete an identity-provider link on an authenticated request ([#3450](https://github.com/authup/authup/issues/3450)) ([78859b0](https://github.com/authup/authup/commit/78859b017d40ac167577973222fe5f9dc4ef98ee))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/client-web-theme bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/core-http-kit bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/core-kit bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/i18n bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/kit bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/specs bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61

## [1.0.0-beta.60](https://github.com/authup/authup/compare/v1.0.0-beta.59...v1.0.0-beta.60) (2026-08-13)


### ⚠ BREAKING CHANGES

* auth_sessions.client_id now names the client that first authorized on a session rather than the most recent one, so GET/DELETE /sessions?filter[clientId] selects on that basis. The two differ only where several applications share one session. Revocation that should reach every session an application served must filter auth_session_tokens.client_id instead.

### Features

* identity-provider account linking ([#3419](https://github.com/authup/authup/issues/3419)) ([f21d0e3](https://github.com/authup/authup/commit/f21d0e3ae96404ed2aca4215fe97c579f10ad18a))
* per-application session token attribution, inventory API and revocation ([#3404](https://github.com/authup/authup/issues/3404)) ([6027f84](https://github.com/authup/authup/commit/6027f849fda7ca1b115787e3ef7b08a750fd0778))
* schema index declarations backed by entity indexes (rapiq 2.0.0-beta.20) ([#3425](https://github.com/authup/authup/issues/3425)) ([d34afb7](https://github.com/authup/authup/commit/d34afb76143f08119e9c449201f975d8ba797788))
* session token visibility (admin user tab + account console) ([#3421](https://github.com/authup/authup/issues/3421)) ([776239d](https://github.com/authup/authup/commit/776239d468c7db2979c2670d728c9f5cbc619945))


### Bug Fixes

* **deps:** bump @rapiq/* to 2.0.0-beta.18 ([a01fabb](https://github.com/authup/authup/commit/a01fabbb6c7bf6671f3ccb757cd0c4c695510679))
* **deps:** bump @rapiq/* to 2.0.0-beta.19 ([21c92fb](https://github.com/authup/authup/commit/21c92fb67aead43a68c0152ef8d15507c2bf9130))
* **deps:** bump the minorandpatch group across 1 directory with 11 updates ([#3414](https://github.com/authup/authup/issues/3414)) ([f0706f2](https://github.com/authup/authup/commit/f0706f211884be8154766bd24ea45f3f696211ed))
* redo the v1.0.0-beta.60 release with consistent versions ([#3444](https://github.com/authup/authup/issues/3444)) ([5c04dc8](https://github.com/authup/authup/commit/5c04dc8daf28a01037949d8cb17e1de67ba10e6b))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/client-web-theme bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/core-http-kit bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/core-kit bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/i18n bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/kit bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/specs bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60

## [1.0.0-beta.59](https://github.com/authup/authup/compare/v1.0.0-beta.58...v1.0.0-beta.59) (2026-08-04)


### ⚠ BREAKING CHANGES

* `**` is no longer accepted inside the host of a redirect pattern or a TRUSTED_ORIGINS entry. It matches the rest of the value outright, so `https://**.example.com/**` read as "any subdomain" but accepted every origin. A single `*` is unchanged. Stored patterns are not rewritten; new writes are rejected and an offending TRUSTED_ORIGINS value fails the boot with a message naming it.
* the five settings pages are gone and their URLs now leave the application, redirecting to <apiUrl>/account instead.
* @authup/server-core no longer embeds the auth UI under dist/ui; it resolves the @authup/client-auth-console package instead. The account console runtime-config global window.__AUTHUP_ACCOUNT__ (never released) is renamed to window.__AUTHUP__.

### Features

* add the account console (/account self-service surface) ([#3373](https://github.com/authup/authup/issues/3373)) ([2e11e5f](https://github.com/authup/authup/commit/2e11e5f9895a84d0eca4cfd4ae1803dcfa90db5e))


### Bug Fixes

* **client-account-console:** mount the alert-dialog provider host ([b160113](https://github.com/authup/authup/commit/b1601132a6544feb5fe0d2a62f3622f922bdcf67))
* **deps:** bump @rapiq/* to 2.0.0-beta.15 ([66958e7](https://github.com/authup/authup/commit/66958e7f11a3462dce3cea6b74f0435c780524e7))
* redirect-pattern matching, plus fixes from the beta.58 release audit ([#3397](https://github.com/authup/authup/issues/3397)) ([e00c6ba](https://github.com/authup/authup/commit/e00c6ba635d206a16b5ad19467bd5540d021c37e))


### Code Refactoring

* consolidate self-service into the account console ([#3392](https://github.com/authup/authup/issues/3392)) ([f380f5f](https://github.com/authup/authup/commit/f380f5f90ee55c4a661e9e32cadc02c5f66ac2ef))
* extract the SSR auth UI into apps/client-auth-console ([#3375](https://github.com/authup/authup/issues/3375)) ([b131e2a](https://github.com/authup/authup/commit/b131e2ae81dfaf1aa46d44eaa0b32329d5227fbe))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/client-web-kit bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/client-web-kit-theme bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/client-web-theme bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/core-http-kit bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/core-kit bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/i18n bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/kit bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/specs bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
