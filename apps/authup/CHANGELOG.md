# Change Log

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
    * @authup/core-http-kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/core-kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/errors bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/server-account-console bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/server-admin-console bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/server-auth-console bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/server-config bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/server-console-kit bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/server-core bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
    * @authup/specs bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.83 to ^1.0.0-beta.84

## [1.0.0-beta.83](https://github.com/authup/authup/compare/v1.0.0-beta.82...v1.0.0-beta.83) (2026-12-27)


### ⚠ BREAKING CHANGES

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

## [1.0.0-beta.82](https://github.com/authup/authup/compare/v1.0.0-beta.81...v1.0.0-beta.82) (2026-12-21)


### Bug Fixes

* ensure consistent version for release ([c8ee10a](https://github.com/authup/authup/commit/c8ee10a65aa8fd71243482841aaec320312b8102))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/core-kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/errors bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/server-account-console bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/server-admin-console bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/server-auth-console bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/server-config bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/server-console-kit bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/server-core bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
    * @authup/specs bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.81 to ^1.0.0-beta.82

## [1.0.0-beta.81](https://github.com/authup/authup/compare/v1.0.0-beta.80...v1.0.0-beta.81) (2026-12-21)


### Features

* recognise a client by certificate authority and subject, dns name or uri ([#4119](https://github.com/authup/authup/issues/4119)) ([ba16f47](https://github.com/authup/authup/commit/ba16f47a10273403f14d1e2d75c1bd5c6ca9da67))
* replace @authup/server-config-kit with confinity v3 ([#4157](https://github.com/authup/authup/issues/4157)) ([f466ad7](https://github.com/authup/authup/commit/f466ad73c79c17d51c02047a2d2fc1c5ff37794d))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 16 updates ([#4130](https://github.com/authup/authup/issues/4130)) ([32cb038](https://github.com/authup/authup/commit/32cb0386ef8fa28fc1a85bcca659b39a8811412e))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/core-kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/errors bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/server-account-console bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/server-admin-console bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/server-auth-console bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/server-config bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/server-console-kit bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/server-core bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
    * @authup/specs bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.80 to ^1.0.0-beta.81

## [1.0.0-beta.80](https://github.com/authup/authup/compare/v1.0.0-beta.79...v1.0.0-beta.80) (2026-12-17)


### Features

* **server-console-kit:** let a console restrict form, style, image and font sources ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))


### Bug Fixes

* **access:** ask an unreachable decision point once per subject and withhold credential fields ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))
* **authup:** refuse page bounds the query codec does not transport ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))
* **server-adapter-web:** answer a failed catalog read with an upstream error ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))
* **server-core:** deny an authorization check about a deactivated subject ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))
* **server-core:** find a text attribute value that reads as a number ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))
* **server-core:** print every issue of a refused provisioning file ([1dbf00e](https://github.com/authup/authup/commit/1dbf00e71e33ea76b9d0e7e39e967eb677ca081c))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/core-kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/errors bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/server-account-console bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/server-admin-console bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/server-auth-console bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/server-config bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/server-config-kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/server-console-kit bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/server-core bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
    * @authup/specs bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.79 to ^1.0.0-beta.80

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
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/errors bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-account-console bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-admin-console bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-auth-console bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-config bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-config-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-console-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-core bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/specs bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### ⚠ BREAKING CHANGES

* custom user attributes are no longer merged into the user record; read them with fields=+attributes. locale and colorMode are written through the user, not as /user-attributes rows.
* **client-web-kit:** syncTranslatorLocaleFromManager is removed from @authup/client-web-kit. Call syncLocale(app, { match: matchLocale }) from @ilingo/vuecs instead.

### Features

* adopt routup body media types, upsert responses and route coverage ([#3920](https://github.com/authup/authup/issues/3920)) ([64cc972](https://github.com/authup/authup/commit/64cc972fd306a55effbf2b17051fdf981d27fc3b))
* bump dependencies and adopt their new features ([#3914](https://github.com/authup/authup/issues/3914)) ([aaf787b](https://github.com/authup/authup/commit/aaf787b98e6409c8f3e68e54a051d37f3093f551))
* **client-web-kit:** adopt new vuecs and ilingo locale and pagination features ([#3938](https://github.com/authup/authup/issues/3938)) ([58990a5](https://github.com/authup/authup/commit/58990a563be0a0a8c3859b7e6ede82019f42ab4c))
* custom user and role attributes under attributes ([#4016](https://github.com/authup/authup/issues/4016)) ([739c6f0](https://github.com/authup/authup/commit/739c6f0c45dd076c2fe706ee0b912118c0f754fa))
* store attribute values with their type ([#4015](https://github.com/authup/authup/issues/4015)) ([f8bd0f9](https://github.com/authup/authup/commit/f8bd0f9ab62219eda04a36818a1ed2e8a3672f2e))


### Bug Fixes

* adopt vuecs, vite and hapic features ([#4043](https://github.com/authup/authup/issues/4043)) ([e73c5f5](https://github.com/authup/authup/commit/e73c5f5460caeca8761262ab4e636e9466e46e33)), closes [#4001](https://github.com/authup/authup/issues/4001)
* **deps:** bump the minorandpatch group across 1 directory with 15 updates ([#3972](https://github.com/authup/authup/issues/3972)) ([47966fc](https://github.com/authup/authup/commit/47966fc1501d606164beb1e5f28d69946506fb77))
* **specs:** make OAuth2TokenGrantResponse.expires_in optional ([#3993](https://github.com/authup/authup/issues/3993)) ([13fbff3](https://github.com/authup/authup/commit/13fbff37ff5c8fbb9a648855980f262f32ec420c)), closes [#3988](https://github.com/authup/authup/issues/3988)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/errors bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-account-console bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-admin-console bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-auth-console bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-config bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-config-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-console-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-core bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/specs bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78

## [1.0.0-beta.77](https://github.com/authup/authup/compare/v1.0.0-beta.76...v1.0.0-beta.77) (2026-11-23)


### ⚠ BREAKING CHANGES

* APathPicker, APolicyPicker, AClientPicker and ARealmPicker (the form picker) are renamed to AForm<Entity>Picker; ARealmGrid is renamed to ARealmPicker.

### Features

* bump rapiq and vuecs, adopt their new features ([#3898](https://github.com/authup/authup/issues/3898)) ([83d9bcb](https://github.com/authup/authup/commit/83d9bcba1c05d12a0126b1b557082a89f20d2774))
* encode kit path ids, realm picker layouts, error and cache fixes ([#3900](https://github.com/authup/authup/issues/3900)) ([4245ac2](https://github.com/authup/authup/commit/4245ac22ef95120853b38a00c40391546ac2d4e0))


### Bug Fixes

* console shell csp and config global, web-kit form and scope fixes ([#3893](https://github.com/authup/authup/issues/3893)) ([50e1b0d](https://github.com/authup/authup/commit/50e1b0d9653a5a7f05bce65a32a426c91b8ba777))
* **deps:** bump all dependencies except typescript and envix ([#3880](https://github.com/authup/authup/issues/3880)) ([7e85d52](https://github.com/authup/authup/commit/7e85d52b0e89e63f715aa80ab5469e3e0047c0f4))
* **deps:** bump routup to 6.5 and the routup plugins ([#3883](https://github.com/authup/authup/issues/3883)) ([6412493](https://github.com/authup/authup/commit/6412493b07c253592837d00fadc595c444dff43b))
* write explicit extensions on relative imports ([f08d954](https://github.com/authup/authup/commit/f08d954210d0da91b9513f416e863c2e230a61c0)), closes [#3843](https://github.com/authup/authup/issues/3843)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/core-kit bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/errors bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/kit bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/server-account-console bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/server-admin-console bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/server-auth-console bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/server-config bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/server-config-kit bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/server-console-kit bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/server-core bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
    * @authup/specs bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.76 to ^1.0.0-beta.77

## [1.0.0-beta.76](https://github.com/authup/authup/compare/v1.0.0-beta.75...v1.0.0-beta.76) (2026-11-13)


### Features

* answer /livez and /readyz on every listener ([#3842](https://github.com/authup/authup/issues/3842)) ([5f0f568](https://github.com/authup/authup/commit/5f0f56807809ce3a8dad16c211838b982dbec1f8))
* bound and abort client calls and token verification ([#3834](https://github.com/authup/authup/issues/3834)) ([9a6efdc](https://github.com/authup/authup/commit/9a6efdc02895c14c9a8994d3da71fec7cc6fd3b4))


### Bug Fixes

* **deps:** bump routup and typeorm, adopt nodemailer send signal ([#3839](https://github.com/authup/authup/issues/3839)) ([cb7981b](https://github.com/authup/authup/commit/cb7981bf67beddca12f836c44fed44201388cf1a))
* **deps:** bump the minorandpatch group across 1 directory with 38 updates ([#3837](https://github.com/authup/authup/issues/3837)) ([ec11818](https://github.com/authup/authup/commit/ec11818f5d5cd6aa35bc3a1948e8173fce4027e4))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/core-kit bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/errors bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/kit bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/server-account-console bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/server-admin-console bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/server-auth-console bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/server-config bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/server-config-kit bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/server-console-kit bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/server-core bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
    * @authup/specs bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.75 to ^1.0.0-beta.76

## [1.0.0-beta.75](https://github.com/authup/authup/compare/v1.0.0-beta.74...v1.0.0-beta.75) (2026-11-12)


### Features

* **server-core:** register a tag-invalidated read cache ([#3815](https://github.com/authup/authup/issues/3815)) ([2979752](https://github.com/authup/authup/commit/2979752178de23d057bd761747b8fc6db2d53542))


### Bug Fixes

* **deps:** bump the minorandpatch group with 9 updates ([#3819](https://github.com/authup/authup/issues/3819)) ([0082ac6](https://github.com/authup/authup/commit/0082ac6593923b3744d8635f7d2747409e1583b9))
* ensure consistent version for release ([aedbeca](https://github.com/authup/authup/commit/aedbeca2d6a4ac565e0af465752405204d783845))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/core-kit bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/errors bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/kit bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/server-account-console bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/server-admin-console bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/server-auth-console bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/server-config bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/server-config-kit bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/server-console-kit bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/server-core bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
    * @authup/specs bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.74 to ^1.0.0-beta.75

## [1.0.0-beta.74](https://github.com/authup/authup/compare/v1.0.0-beta.73...v1.0.0-beta.74) (2026-11-09)


### Features

* add rfc 8693 token exchange for delegated capability tokens ([#3802](https://github.com/authup/authup/issues/3802)) ([aa1fe5e](https://github.com/authup/authup/commit/aa1fe5eeb243b9bab0e3871596ea4518c89c4b4c))


### Bug Fixes

* **deps:** bump the minorandpatch group with 4 updates ([#3796](https://github.com/authup/authup/issues/3796)) ([6ec1932](https://github.com/authup/authup/commit/6ec19323d78af57cec99ade21a6c959d5176190c))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/core-kit bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/errors bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/kit bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/server-account-console bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/server-admin-console bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/server-auth-console bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/server-config bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/server-config-kit bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/server-console-kit bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/server-core bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
    * @authup/specs bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.73 to ^1.0.0-beta.74

## [1.0.0-beta.73](https://github.com/authup/authup/compare/v1.0.0-beta.72...v1.0.0-beta.73) (2026-11-01)


### ⚠ BREAKING CHANGES

* All Authup packages now require Node.js >=26.0.0.

### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 8 updates ([#3776](https://github.com/authup/authup/issues/3776)) ([f527380](https://github.com/authup/authup/commit/f527380156bcc4934b415a77a5f860799de7694e))


### Build System

* require Node.js 26 and upgrade eslint config ([af74365](https://github.com/authup/authup/commit/af74365e779dfac0bdda276bfb77b822f47730fa))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/core-kit bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/errors bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/kit bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/server-account-console bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/server-admin-console bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/server-auth-console bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/server-config bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/server-config-kit bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/server-console-kit bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/server-core bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
    * @authup/specs bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.72 to ^1.0.0-beta.73

## [1.0.0-beta.72](https://github.com/authup/authup/compare/v1.0.0-beta.71...v1.0.0-beta.72) (2026-10-27)


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 6 updates ([#3762](https://github.com/authup/authup/issues/3762)) ([355fb17](https://github.com/authup/authup/commit/355fb17ffe76ecf53d3d4c352138a20bd1410fda))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/core-kit bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/errors bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/kit bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/server-account-console bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/server-admin-console bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/server-auth-console bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/server-config bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/server-config-kit bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/server-console-kit bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/server-core bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
    * @authup/specs bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.71 to ^1.0.0-beta.72

## [1.0.0-beta.71](https://github.com/authup/authup/compare/v1.0.0-beta.70...v1.0.0-beta.71) (2026-10-20)


### Bug Fixes

* **server-auth-console:** render identity provider links with the public url ([#3753](https://github.com/authup/authup/issues/3753)) ([b2cd648](https://github.com/authup/authup/commit/b2cd64871620a27e589d963f311f6dbdcbc3b1c0))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/core-kit bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/errors bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/kit bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/server-account-console bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/server-admin-console bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/server-auth-console bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/server-config bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/server-config-kit bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/server-console-kit bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/server-core bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
    * @authup/specs bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.70 to ^1.0.0-beta.71

## [1.0.0-beta.70](https://github.com/authup/authup/compare/v1.0.0-beta.69...v1.0.0-beta.70) (2026-10-19)


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 8 updates ([#3747](https://github.com/authup/authup/issues/3747)) ([072e407](https://github.com/authup/authup/commit/072e40743474056fd6cb5c4bdf2ff912d172b2f0))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/core-kit bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/errors bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/kit bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/server-account-console bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/server-admin-console bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/server-auth-console bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/server-config bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/server-config-kit bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/server-console-kit bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/server-core bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
    * @authup/specs bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.69 to ^1.0.0-beta.70

## [1.0.0-beta.69](https://github.com/authup/authup/compare/v1.0.0-beta.68...v1.0.0-beta.69) (2026-10-14)


### ⚠ BREAKING CHANGES

* harden the HTTP layer, domain events and client cookies (security hardening 3/3) ([#3692](https://github.com/authup/authup/issues/3692))

### Bug Fixes

* **deps:** bump the minorandpatch group with 30 updates ([#3716](https://github.com/authup/authup/issues/3716)) ([a615381](https://github.com/authup/authup/commit/a6153819c733522f4e556df96028d54c8578322a))
* harden the HTTP layer, domain events and client cookies (security hardening 3/3) ([#3692](https://github.com/authup/authup/issues/3692)) ([6f33cd6](https://github.com/authup/authup/commit/6f33cd63e89fbf18ea899cb3fe4bab16c11a45d8))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/core-kit bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/errors bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/kit bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/server-account-console bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/server-admin-console bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/server-auth-console bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/server-config bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/server-config-kit bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/server-console-kit bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/server-core bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
    * @authup/specs bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.68 to ^1.0.0-beta.69

## [1.0.0-beta.68](https://github.com/authup/authup/compare/v1.0.0-beta.67...v1.0.0-beta.68) (2026-09-25)


### Features

* **server-auth-console:** render the visitor's session on /authorize ([#3662](https://github.com/authup/authup/issues/3662)) ([0f7f50a](https://github.com/authup/authup/commit/0f7f50a55e03baeb9019627aa48cc15cd2987e7a))
* **server-core:** health endpoint for the worker role ([#3682](https://github.com/authup/authup/issues/3682)) ([e0f3462](https://github.com/authup/authup/commit/e0f3462731d5b49027bb7b37f06fd722505e9be4))


### Bug Fixes

* **authup:** inline dev stylesheets; ship a default console favicon ([#3677](https://github.com/authup/authup/issues/3677)) ([929b008](https://github.com/authup/authup/commit/929b008b33699aafcbfe0cb0f27e3ced794349ca))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/core-kit bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/errors bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/kit bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/server-account-console bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/server-admin-console bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/server-auth-console bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/server-config bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/server-config-kit bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/server-console-kit bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/server-core bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
    * @authup/specs bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.67 to ^1.0.0-beta.68

## [1.0.0-beta.67](https://github.com/authup/authup/compare/v1.0.0-beta.66...v1.0.0-beta.67) (2026-09-24)


### ⚠ BREAKING CHANGES

* EntityStatsQuery drops granularity/days in favour of rapiq groups/aggregates, StatsGranularity and EntityStatsBucket are removed (EntityStatsRow, EventStatsRow), and EntityStatsMeta carries bucket instead of granularity/days.
* GET /schemas/:name is removed in favour of GET /<collection>/@schema, and client.schema.getOne(name) in favour of client.<entity>.getSchema(). The unreleased GET /events/stats moved to GET /events/@stats.

### Features

* grouped event counts behind GET /events/stats and the admin console dashboard ([#3638](https://github.com/authup/authup/issues/3638)) ([2ef361b](https://github.com/authup/authup/commit/2ef361bbfbcc73ef38f0c3c919e6ac84b970d383))
* grouped statistics on rapiq 2.4.0 and daily event rollups ([#3657](https://github.com/authup/authup/issues/3657)) ([c581906](https://github.com/authup/authup/commit/c581906c80e8c89440eb05f24d991aa38468cca7))
* organize users and clients in per-realm folders (paths) ([#3615](https://github.com/authup/authup/issues/3615)) ([672a92a](https://github.com/authup/authup/commit/672a92a574340b31b7558d8d8f17a9c89d018647))
* per-entity statistics and schema facets (/&lt;collection&gt;/[@stats](https://github.com/stats), /&lt;collection&gt;/[@schema](https://github.com/schema)) ([#3649](https://github.com/authup/authup/issues/3649)) ([7ab1869](https://github.com/authup/authup/commit/7ab1869cb69ceba77167f5b6d2dbe61ab19cf764))


### Bug Fixes

* **deps:** bump the majorprod group with 6 updates ([#3658](https://github.com/authup/authup/issues/3658)) ([74531c4](https://github.com/authup/authup/commit/74531c46d741a23cf7e3ea4f89dfead1778adfca))
* **server-core:** answer the same status for a malformed uuid on every dialect ([#3651](https://github.com/authup/authup/issues/3651)) ([34c22d3](https://github.com/authup/authup/commit/34c22d3e1900a076f40f149a733c3839110a8efe)), closes [#3650](https://github.com/authup/authup/issues/3650)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/core-kit bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/errors bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/kit bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/server-account-console bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/server-admin-console bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/server-auth-console bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/server-config bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/server-config-kit bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/server-console-kit bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/server-core bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
    * @authup/specs bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.66 to ^1.0.0-beta.67

## [1.0.0-beta.66](https://github.com/authup/authup/compare/v1.0.0-beta.65...v1.0.0-beta.66) (2026-09-21)


### Features

* **authup:** sign the CLI in through the device grant and manage entities over the typed client ([#3614](https://github.com/authup/authup/issues/3614)) ([9647056](https://github.com/authup/authup/commit/9647056f44ad48388891726138c32e6c4d7ea405))
* device authorization grant (RFC 8628) ([#3587](https://github.com/authup/authup/issues/3587)) ([3ce3fd4](https://github.com/authup/authup/commit/3ce3fd42f4b506fc11087a41bfc2ebb1441cf238))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 19 updates ([#3625](https://github.com/authup/authup/issues/3625)) ([99f4ad5](https://github.com/authup/authup/commit/99f4ad52db40a979fde073f37b08e02172fe945a))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/core-kit bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/errors bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/kit bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/server-account-console bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/server-admin-console bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/server-auth-console bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/server-config bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/server-config-kit bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/server-console-kit bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/server-core bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
    * @authup/specs bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.65 to ^1.0.0-beta.66

## [1.0.0-beta.65](https://github.com/authup/authup/compare/v1.0.0-beta.64...v1.0.0-beta.65) (2026-09-08)


### ⚠ BREAKING CHANGES

* resolveConfig and readConfigFromEnv of the three console services return a Promise; an embedder calling either directly needs an await.

### Bug Fixes

* **authup,client-web-kit,server-config-kit:** declare missing internal dependencies ([6bc436f](https://github.com/authup/authup/commit/6bc436f17e48016dc27308b4a54005570a6eb9e0))
* work the beta.64 audit backlog ([#3555](https://github.com/authup/authup/issues/3555)) ([2332346](https://github.com/authup/authup/commit/23323463284dde07befd743479d20bf160c1e567))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/kit bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/server-account-console bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/server-admin-console bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/server-auth-console bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/server-config bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/server-config-kit bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/server-console-kit bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
    * @authup/server-core bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.64 to ^1.0.0-beta.65

## [1.0.0-beta.64](https://github.com/authup/authup/compare/v1.0.0-beta.63...v1.0.0-beta.64) (2026-09-04)


### ⚠ BREAKING CHANGES

* **docker,server-config:** FHS image layout, and one directory per concern ([#3546](https://github.com/authup/authup/issues/3546))
* **authup,server-core:** `authup core` is `authup start core`, `authup console [name]` is `authup start console [name]`, and `authup start --worker` is `authup start worker` (the flag is refused with a message naming the role). In a container, pass the command directly (`start`, `start worker`, `migration run`); the `server/core` prefix is deprecated and prints a notice. `PORT` and `HOST` are honored inside the container instead of being forced.
* `authup worker` and `server/core worker` are gone; use `authup start --worker` / `server/core start --worker`. `COMPONENTS_ENABLED` and `core.componentsEnabled` are no longer read; use `WORKER_ENABLED` and `core.worker.enabled`. A worker process fed `WORKER_ENABLED=false` refuses to start.
* **server-config:** an `authup.yml` section moves to the document root (`server.core.port` -> `core.port`, `server.adminConsole.enabled` -> `adminConsole.enabled`, and so on for the other two consoles). No environment variable changes. The prefix arrived with `authup.yml` in the current beta and never shipped in a release, so no migration is offered; the file read is permissive, so a document still carrying `server:` has that whole subtree skipped in silence.
* **authup,server-console-kit,server-admin-console,server-account-console,server-auth-console,server-core:** an experimental dev command serves the consoles from source ([#3522](https://github.com/authup/authup/issues/3522))
* `defineCLIConfigCommand` is no longer exported by `@authup/server-core`, and the package no longer ships `dist/config-schema.json`.
* **server-console-kit,server-admin-console,server-account-console,authup,server-core:** the consoles become services ([#3513](https://github.com/authup/authup/issues/3513))
* **server-auth-console,server-core:** the auth pages render in their own service ([#3511](https://github.com/authup/authup/issues/3511))
* **server-core,authup:** one authup.yml replaces the conf file family ([#3509](https://github.com/authup/authup/issues/3509))
* **server-core,authup:** move the operator CLI into the authup package ([#3507](https://github.com/authup/authup/issues/3507))
* **server-core,client-web-kit:** /admin, /account and /public move to /console/admin, /console/account and /console/auth/assets with no redirect. Rebuild and redeploy every console together with the server (a dist built for the old base serves a blank console); update proxy rules and bookmarks. buildConsoleLoginURL's output changed, so kit and server must be on the same release. Standalone hosts injecting basePath keep working with their own value; the defaults changed.
* **server-core,client-admin-console,authup:** @authup/client-admin-console is a runtime dependency of server-core and is served by it (plan 081).

### Features

* **authup,server-console-kit,server-admin-console,server-account-console,server-auth-console,server-core:** an experimental dev command serves the consoles from source ([#3522](https://github.com/authup/authup/issues/3522)) ([1bb3ab5](https://github.com/authup/authup/commit/1bb3ab50ae496051865650c1d0432ff46e5549cb))
* **authup,server-core:** start takes a role, and the container command is the CLI's own argv ([#3541](https://github.com/authup/authup/issues/3541)) ([779c95d](https://github.com/authup/authup/commit/779c95d4c6cfcfc8862cbc9fb55e7d9cfd0ddda2))
* configuration is a property of the document, and a console is a service ([#3515](https://github.com/authup/authup/issues/3515)) ([b6fe8ef](https://github.com/authup/authup/commit/b6fe8ef5ceefc7f9564c0c85680fc18f1df9286b))
* **docker,server-config:** FHS image layout, and one directory per concern ([#3546](https://github.com/authup/authup/issues/3546)) ([d092d17](https://github.com/authup/authup/commit/d092d179822bb3b60db8157370284ef6328c1cde))
* **server-auth-console,server-core:** the auth pages render in their own service ([#3511](https://github.com/authup/authup/issues/3511)) ([5d0df26](https://github.com/authup/authup/commit/5d0df26d8df77deee1e9e40e8065ce850cbf7111))
* **server-console-kit,server-admin-console,server-account-console,authup,server-core:** the consoles become services ([#3513](https://github.com/authup/authup/issues/3513)) ([adb6073](https://github.com/authup/authup/commit/adb6073b7ef7006f1f963c6769844453b6ba7543))
* **server-core,authup:** move the operator CLI into the authup package ([#3507](https://github.com/authup/authup/issues/3507)) ([3dcfbcd](https://github.com/authup/authup/commit/3dcfbcd50497f99f9683d14b3ed64b2f6a2e0ae0))
* **server-core,authup:** one authup.yml replaces the conf file family ([#3509](https://github.com/authup/authup/issues/3509)) ([7fa9217](https://github.com/authup/authup/commit/7fa9217f7bc03afef4bc46756ceb884d37c8c62b))
* **server-core,client-admin-console,authup:** serve the admin console from server-core as a static SPA ([#3501](https://github.com/authup/authup/issues/3501)) ([1ea842c](https://github.com/authup/authup/commit/1ea842cf10e64559b140876ec1a757d9f338377c))
* **server-core,client-web-kit:** mount the consoles under /console/{admin,account,auth} ([#3503](https://github.com/authup/authup/issues/3503)) ([581e52c](https://github.com/authup/authup/commit/581e52cb9bd70ecb0753d065d4d3f2e5331d5492))
* the worker is a flag on start, and componentsEnabled becomes core.worker.enabled ([#3538](https://github.com/authup/authup/issues/3538)) ([55d740e](https://github.com/authup/authup/commit/55d740ea2142c28de7442c34096a0deab7bebb99))


### Bug Fixes

* **authup:** subtract the deployment path prefix from the console mount ([#3534](https://github.com/authup/authup/issues/3534)) ([96e8425](https://github.com/authup/authup/commit/96e8425b0f74689319274b42f0832dec2b88bc20)), closes [#3531](https://github.com/authup/authup/issues/3531)
* **deps:** bump the minorandpatch group across 1 directory with 26 updates ([#3537](https://github.com/authup/authup/issues/3537)) ([0ba8493](https://github.com/authup/authup/commit/0ba8493d76b742ee22572f15d65bfcc76bf71032))
* **server-config,server-auth-console,authup:** reach the API on an internal address ([#3551](https://github.com/authup/authup/issues/3551)) ([a7f56f5](https://github.com/authup/authup/commit/a7f56f5b80b0f97d40cafafa4153477933a5e84b)), closes [#3550](https://github.com/authup/authup/issues/3550)
* **server-core,docs:** boot on sqlite when no database is configured ([#3549](https://github.com/authup/authup/issues/3549)) ([a730461](https://github.com/authup/authup/commit/a730461746457be2d2a74a055e7c1470a76413b2))


### Code Refactoring

* **server-config:** drop the server. prefix from every config section ([#3533](https://github.com/authup/authup/issues/3533)) ([775d095](https://github.com/authup/authup/commit/775d095b5fd49e66422153fa97b08eb375e241ab))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/kit bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/server-account-console bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/server-admin-console bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/server-auth-console bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/server-config-kit bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/server-console-kit bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
    * @authup/server-core bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64
  * devDependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.63 to ^1.0.0-beta.64

## [1.0.0-beta.63](https://github.com/authup/authup/compare/v1.0.0-beta.62...v1.0.0-beta.63) (2026-08-20)


### Bug Fixes

* ensure consistent version for release ([9295774](https://github.com/authup/authup/commit/92957749e5cb41accd20afe345491f3548f1a71a))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-admin-console bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/errors bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/kit bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63
    * @authup/server-core bumped from ^1.0.0-beta.62 to ^1.0.0-beta.63

## [1.0.0-beta.62](https://github.com/authup/authup/compare/v1.0.0-beta.61...v1.0.0-beta.62) (2026-08-18)


### Bug Fixes

* ensure consistent version for release ([96fc5fc](https://github.com/authup/authup/commit/96fc5fc851de0cf10436741e38ffdbff4b2c43b1))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-admin-console bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/errors bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/kit bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62
    * @authup/server-core bumped from ^1.0.0-beta.61 to ^1.0.0-beta.62

## [1.0.0-beta.61](https://github.com/authup/authup/compare/v1.0.0-beta.60...v1.0.0-beta.61) (2026-08-14)


### Bug Fixes

* ensure consistent version for release ([0369d9f](https://github.com/authup/authup/commit/0369d9f2d8fbb0ee7bf1d742af5b31e7a16f55e6))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-admin-console bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/errors bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/kit bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61
    * @authup/server-core bumped from ^1.0.0-beta.60 to ^1.0.0-beta.61

## [1.0.0-beta.60](https://github.com/authup/authup/compare/v1.0.0-beta.59...v1.0.0-beta.60) (2026-08-13)


### Bug Fixes

* redo the v1.0.0-beta.60 release with consistent versions ([#3444](https://github.com/authup/authup/issues/3444)) ([5c04dc8](https://github.com/authup/authup/commit/5c04dc8daf28a01037949d8cb17e1de67ba10e6b))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-admin-console bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/errors bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/kit bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60
    * @authup/server-core bumped from ^1.0.0-beta.59 to ^1.0.0-beta.60

## [1.0.0-beta.59](https://github.com/authup/authup/compare/v1.0.0-beta.58...v1.0.0-beta.59) (2026-08-04)


### ⚠ BREAKING CHANGES

* `**` is no longer accepted inside the host of a redirect pattern or a TRUSTED_ORIGINS entry. It matches the rest of the value outright, so `https://**.example.com/**` read as "any subdomain" but accepted every origin. A single `*` is unchanged. Stored patterns are not rewritten; new writes are rejected and an offending TRUSTED_ORIGINS value fails the boot with a message naming it.
* @authup/server-core no longer embeds the auth UI under dist/ui; it resolves the @authup/client-auth-console package instead. The account console runtime-config global window.__AUTHUP_ACCOUNT__ (never released) is renamed to window.__AUTHUP__.
* rename client-web app to client-admin-console ([#3370](https://github.com/authup/authup/issues/3370))

### Features

* add the account console (/account self-service surface) ([#3373](https://github.com/authup/authup/issues/3373)) ([2e11e5f](https://github.com/authup/authup/commit/2e11e5f9895a84d0eca4cfd4ae1803dcfa90db5e))
* provision per-app system clients (admin-console, account-console) ([#3371](https://github.com/authup/authup/issues/3371)) ([140e9d2](https://github.com/authup/authup/commit/140e9d22789e2b0ed69517ce4cf4473c8d0c0b59))


### Bug Fixes

* **authup:** align plan spec regexes with the client.admin-console selector ([#3372](https://github.com/authup/authup/issues/3372)) ([77fbd8c](https://github.com/authup/authup/commit/77fbd8c650b73f3ecbc272b93d023e0fe9c30617))
* redirect-pattern matching, plus fixes from the beta.58 release audit ([#3397](https://github.com/authup/authup/issues/3397)) ([e00c6ba](https://github.com/authup/authup/commit/e00c6ba635d206a16b5ad19467bd5540d021c37e))


### Code Refactoring

* extract the SSR auth UI into apps/client-auth-console ([#3375](https://github.com/authup/authup/issues/3375)) ([b131e2a](https://github.com/authup/authup/commit/b131e2ae81dfaf1aa46d44eaa0b32329d5227fbe))
* rename client-web app to client-admin-console ([#3370](https://github.com/authup/authup/issues/3370)) ([77d48a4](https://github.com/authup/authup/commit/77d48a45b39df21eae0e04c41c2ec3df001a7f64))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-admin-console bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/errors bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/kit bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59
    * @authup/server-core bumped from ^1.0.0-beta.58 to ^1.0.0-beta.59

## [1.0.0-beta.58](https://github.com/authup/authup/compare/v1.0.0-beta.57...v1.0.0-beta.58) (2026-07-31)


### Bug Fixes

* **deps:** bump the minorandpatch group with 4 updates ([#3359](https://github.com/authup/authup/issues/3359)) ([e1dbd50](https://github.com/authup/authup/commit/e1dbd509e2c0dd4931b8f1bb73c0e69a296bdadf))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58
    * @authup/errors bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58
    * @authup/kit bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58
    * @authup/server-core bumped from ^1.0.0-beta.57 to ^1.0.0-beta.58

## [1.0.0-beta.57](https://github.com/authup/authup/compare/v1.0.0-beta.56...v1.0.0-beta.57) (2026-07-29)


### Features

* restore file config, harden the launcher and dedupe the UI bootstrap ([#3344](https://github.com/authup/authup/issues/3344)) ([13b611d](https://github.com/authup/authup/commit/13b611da9ee980d97887a2a542b84beae5f730ff))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57
    * @authup/errors bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57
    * @authup/kit bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57
    * @authup/server-core bumped from ^1.0.0-beta.56 to ^1.0.0-beta.57

## [1.0.0-beta.56](https://github.com/authup/authup/compare/v1.0.0-beta.55...v1.0.0-beta.56) (2026-07-24)


### Bug Fixes

* ensure consistent version for release ([5dd90cd](https://github.com/authup/authup/commit/5dd90cdadacc0c1068ad46fb2dc3df4eb897e356))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56
    * @authup/kit bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56
    * @authup/core-kit bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56
    * @authup/server-core bumped from ^1.0.0-beta.55 to ^1.0.0-beta.56

## [1.0.0-beta.55](https://github.com/authup/authup/compare/v1.0.0-beta.54...v1.0.0-beta.55) (2026-07-24)


### Bug Fixes

* ensure consistent version for release ([a6670d2](https://github.com/authup/authup/commit/a6670d29697ae12dc697dd99112609cb40881927))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55
    * @authup/kit bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55
    * @authup/core-kit bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55
    * @authup/server-core bumped from ^1.0.0-beta.54 to ^1.0.0-beta.55

## [1.0.0-beta.54](https://github.com/authup/authup/compare/v1.0.0-beta.53...v1.0.0-beta.54) (2026-07-22)


### Bug Fixes

* **deps:** bump locter to v4, typeorm-extension, confinity and @trapi/cli ([a85926f](https://github.com/authup/authup/commit/a85926f3c1dbb5314361521d7a28241ad382ba49))
* ensure consistent version for release ([d0f3dd2](https://github.com/authup/authup/commit/d0f3dd2ef93054ac7b677cf0fb26bbe8e64771bd))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.53 to ^1.0.0-beta.54
    * @authup/kit bumped from ^1.0.0-beta.53 to ^1.0.0-beta.54
    * @authup/core-kit bumped from ^1.0.0-beta.53 to ^1.0.0-beta.54
    * @authup/server-core bumped from ^1.0.0-beta.53 to ^1.0.0-beta.54

## [1.0.0-beta.53](https://github.com/authup/authup/compare/v1.0.0-beta.52...v1.0.0-beta.53) (2026-07-17)


### Bug Fixes

* ensure consistent version for release ([280b376](https://github.com/authup/authup/commit/280b3761e423c554193401499e2ee155f18c55bc))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53
    * @authup/kit bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53
    * @authup/core-kit bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53
    * @authup/server-core bumped from ^1.0.0-beta.52 to ^1.0.0-beta.53

## [1.0.0-beta.52](https://github.com/authup/authup/compare/v1.0.0-beta.51...v1.0.0-beta.52) (2026-07-11)


### Bug Fixes

* ensure consistent version for release ([130cc2e](https://github.com/authup/authup/commit/130cc2ec394ac940dcba771d25ef41b7dbc85964))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52
    * @authup/kit bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52
    * @authup/core-kit bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52
    * @authup/server-core bumped from ^1.0.0-beta.51 to ^1.0.0-beta.52

## [1.0.0-beta.51](https://github.com/authup/authup/compare/v1.0.0-beta.50...v1.0.0-beta.51) (2026-07-02)


### Bug Fixes

* ensure consistent version for release ([840a54b](https://github.com/authup/authup/commit/840a54bb5f7a45d6eb9dfe287a09d8bae768e3be))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51
    * @authup/kit bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51
    * @authup/core-kit bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51
    * @authup/server-core bumped from ^1.0.0-beta.50 to ^1.0.0-beta.51

## [1.0.0-beta.50](https://github.com/authup/authup/compare/v1.0.0-beta.49...v1.0.0-beta.50) (2026-06-24)


### ⚠ BREAKING CHANGES

* **deps:** node >= 22.13 is now required; node 20 is no longer supported.

### Bug Fixes

* ensure consistent version for release ([5554980](https://github.com/authup/authup/commit/55549808f266eaab8599018107c0fc1afb9f8e48))


### Miscellaneous Chores

* **deps:** upgrade hapic to v3, @hapic/oauth2 to v4, require node &gt;= 22 ([#3134](https://github.com/authup/authup/issues/3134)) ([07503bc](https://github.com/authup/authup/commit/07503bc87b43227cf1b5e03573242d22722a0b08))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50
    * @authup/kit bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50
    * @authup/core-kit bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50
    * @authup/server-core bumped from ^1.0.0-beta.49 to ^1.0.0-beta.50

## [1.0.0-beta.49](https://github.com/authup/authup/compare/v1.0.0-beta.48...v1.0.0-beta.49) (2026-06-13)


### Bug Fixes

* ensure consistent version for release ([eb1cfcf](https://github.com/authup/authup/commit/eb1cfcfd676322fd6abb48f0a2f5ebfca5e146ad))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49
    * @authup/kit bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49
    * @authup/core-kit bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49
    * @authup/server-core bumped from ^1.0.0-beta.48 to ^1.0.0-beta.49

## [1.0.0-beta.48](https://github.com/authup/authup/compare/v1.0.0-beta.47...v1.0.0-beta.48) (2026-06-12)


### Bug Fixes

* ensure consistent version for release ([4f983df](https://github.com/authup/authup/commit/4f983dff265156d412fad8b1f3e88d2f632c3e6d))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48
    * @authup/kit bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48
    * @authup/core-kit bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48
    * @authup/server-core bumped from ^1.0.0-beta.47 to ^1.0.0-beta.48

## [1.0.0-beta.47](https://github.com/authup/authup/compare/v1.0.0-beta.46...v1.0.0-beta.47) (2026-06-12)


### ⚠ BREAKING CHANGES

* apps/server-core, apps/client-web and apps/authup are now licensed under AGPL-3.0-only (previously Apache-2.0). Releases up to and including v1.0.0-beta.46 remain Apache-2.0.

### Bug Fixes

* ensure consistent version for release ([15b08e3](https://github.com/authup/authup/commit/15b08e33c6475c68f3c950da537b14eab7ddaae4))


### Miscellaneous Chores

* dual-license server, web client & CLI under AGPL-3.0 ([885742f](https://github.com/authup/authup/commit/885742f3a181b1aef6d985a7128aadf1e2b36da5))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47
    * @authup/kit bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47
    * @authup/core-kit bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47
    * @authup/server-core bumped from ^1.0.0-beta.46 to ^1.0.0-beta.47

## [1.0.0-beta.46](https://github.com/authup/authup/compare/v1.0.0-beta.45...v1.0.0-beta.46) (2026-06-09)


### Bug Fixes

* ensure consistent version for release ([99f858b](https://github.com/authup/authup/commit/99f858b94e75e3c21c8293333aba53e8adbfbcdc))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46
    * @authup/kit bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46
    * @authup/core-kit bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46
    * @authup/server-core bumped from ^1.0.0-beta.45 to ^1.0.0-beta.46

## [1.0.0-beta.45](https://github.com/authup/authup/compare/v1.0.0-beta.44...v1.0.0-beta.45) (2026-06-09)


### Bug Fixes

* ensure consistent version for release ([86e35f4](https://github.com/authup/authup/commit/86e35f476e4c213b434909098399f73fd59f2b77))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45
    * @authup/kit bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45
    * @authup/core-kit bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45
    * @authup/server-core bumped from ^1.0.0-beta.44 to ^1.0.0-beta.45

## [1.0.0-beta.44](https://github.com/authup/authup/compare/v1.0.0-beta.42...v1.0.0-beta.44) (2026-06-07)


### Bug Fixes

* ensure consistent version for release ([5159a23](https://github.com/authup/authup/commit/5159a233a5978bc910119b68f27130e0c2d570a7))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.42 to ^1.0.0-beta.44
    * @authup/kit bumped from ^1.0.0-beta.42 to ^1.0.0-beta.44
    * @authup/core-kit bumped from ^1.0.0-beta.42 to ^1.0.0-beta.44
    * @authup/server-core bumped from ^1.0.0-beta.42 to ^1.0.0-beta.44

## [1.0.0-beta.42](https://github.com/authup/authup/compare/v1.0.0-beta.41...v1.0.0-beta.42) (2026-05-15)


### Bug Fixes

* ensure consistent version for release ([183b5dd](https://github.com/authup/authup/commit/183b5dd882b1ed5a27212a0051648850e7693917))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.41 to ^1.0.0-beta.42
    * @authup/kit bumped from ^1.0.0-beta.41 to ^1.0.0-beta.42
    * @authup/core-kit bumped from ^1.0.0-beta.41 to ^1.0.0-beta.42
    * @authup/server-core bumped from ^1.0.0-beta.41 to ^1.0.0-beta.42

## [1.0.0-beta.41](https://github.com/authup/authup/compare/v1.0.0-beta.40...v1.0.0-beta.41) (2026-05-08)


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 15 updates ([#3028](https://github.com/authup/authup/issues/3028)) ([45a5732](https://github.com/authup/authup/commit/45a57324183ef849ab5fddea60dc11d3723b926c))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.40 to ^1.0.0-beta.41
    * @authup/kit bumped from ^1.0.0-beta.40 to ^1.0.0-beta.41
    * @authup/core-kit bumped from ^1.0.0-beta.40 to ^1.0.0-beta.41
    * @authup/server-core bumped from ^1.0.0-beta.40 to ^1.0.0-beta.41

## [1.0.0-beta.40](https://github.com/authup/authup/compare/v1.0.0-beta.39...v1.0.0-beta.40) (2026-04-30)


### Bug Fixes

* ensure consistent version for release ([c8da21d](https://github.com/authup/authup/commit/c8da21d2db725ab437dc3f5a976f8ea453014cbc))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.39 to ^1.0.0-beta.40
    * @authup/kit bumped from ^1.0.0-beta.39 to ^1.0.0-beta.40
    * @authup/core-kit bumped from ^1.0.0-beta.39 to ^1.0.0-beta.40
    * @authup/server-core bumped from ^1.0.0-beta.39 to ^1.0.0-beta.40

## [1.0.0-beta.39](https://github.com/authup/authup/compare/v1.0.0-beta.38...v1.0.0-beta.39) (2026-04-29)


### Bug Fixes

* ensure consistent version for release ([2cad5ac](https://github.com/authup/authup/commit/2cad5acd83d3c1ed9973be7c5a90dfa59a8c782a))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.38 to ^1.0.0-beta.39
    * @authup/kit bumped from ^1.0.0-beta.38 to ^1.0.0-beta.39
    * @authup/core-kit bumped from ^1.0.0-beta.38 to ^1.0.0-beta.39
    * @authup/server-core bumped from ^1.0.0-beta.38 to ^1.0.0-beta.39

## [1.0.0-beta.38](https://github.com/authup/authup/compare/v1.0.0-beta.37...v1.0.0-beta.38) (2026-04-28)


### Features

* declarative self-manage permissions via ATTRIBUTE_NAMES policies ([#3019](https://github.com/authup/authup/issues/3019)) ([240eb45](https://github.com/authup/authup/commit/240eb45c0be5eb02adefbfe8306e3a134e91b0d4))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.37 to ^1.0.0-beta.38
    * @authup/kit bumped from ^1.0.0-beta.37 to ^1.0.0-beta.38
    * @authup/core-kit bumped from ^1.0.0-beta.37 to ^1.0.0-beta.38
    * @authup/server-core bumped from ^1.0.0-beta.37 to ^1.0.0-beta.38

## [1.0.0-beta.37](https://github.com/authup/authup/compare/v1.0.0-beta.36...v1.0.0-beta.37) (2026-04-23)


### Bug Fixes

* ensure consistent version for release ([642b0e2](https://github.com/authup/authup/commit/642b0e23a21d707cc9b389cd0eb824af487bd4ce))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.36 to ^1.0.0-beta.37
    * @authup/kit bumped from ^1.0.0-beta.36 to ^1.0.0-beta.37
    * @authup/core-kit bumped from ^1.0.0-beta.36 to ^1.0.0-beta.37
    * @authup/server-core bumped from ^1.0.0-beta.36 to ^1.0.0-beta.37

## [1.0.0-beta.36](https://github.com/authup/authup/compare/v1.0.0-beta.35...v1.0.0-beta.36) (2026-04-22)


### Bug Fixes

* touched files for release ([596b32f](https://github.com/authup/authup/commit/596b32ffc540b49e7deed6260714438397f65dbd))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.35 to ^1.0.0-beta.36
    * @authup/kit bumped from ^1.0.0-beta.35 to ^1.0.0-beta.36
    * @authup/core-kit bumped from ^1.0.0-beta.35 to ^1.0.0-beta.36
    * @authup/server-core bumped from ^1.0.0-beta.35 to ^1.0.0-beta.36

## [1.0.0-beta.35](https://github.com/authup/authup/compare/v1.0.0-beta.34...v1.0.0-beta.35) (2026-04-16)


### Bug Fixes

* ensure consistent version for release ([e11b6c9](https://github.com/authup/authup/commit/e11b6c9050127d1651ecf5f5ea3ac10b05208111))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.34 to ^1.0.0-beta.35
    * @authup/kit bumped from ^1.0.0-beta.34 to ^1.0.0-beta.35
    * @authup/core-kit bumped from ^1.0.0-beta.34 to ^1.0.0-beta.35
    * @authup/server-core bumped from ^1.0.0-beta.34 to ^1.0.0-beta.35

## [1.0.0-beta.34](https://github.com/authup/authup/compare/v1.0.0-beta.33...v1.0.0-beta.34) (2026-04-15)


### Bug Fixes

* ensure consistent version for release ([b2327b0](https://github.com/authup/authup/commit/b2327b033bd988b95a901d47e16e598cd7270999))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.33 to ^1.0.0-beta.34
    * @authup/kit bumped from ^1.0.0-beta.33 to ^1.0.0-beta.34
    * @authup/core-kit bumped from ^1.0.0-beta.33 to ^1.0.0-beta.34
    * @authup/server-core bumped from ^1.0.0-beta.33 to ^1.0.0-beta.34

## [1.0.0-beta.33](https://github.com/authup/authup/compare/v1.0.0-beta.32...v1.0.0-beta.33) (2026-04-15)


### Bug Fixes

* **deps:** bump the minorandpatch group with 2 updates ([#2963](https://github.com/authup/authup/issues/2963)) ([9410e03](https://github.com/authup/authup/commit/9410e03b3a65551ea1f9ee752fd40fd1884693f1))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.32 to ^1.0.0-beta.33
    * @authup/kit bumped from ^1.0.0-beta.32 to ^1.0.0-beta.33
    * @authup/core-kit bumped from ^1.0.0-beta.32 to ^1.0.0-beta.33
    * @authup/server-core bumped from ^1.0.0-beta.32 to ^1.0.0-beta.33

## [1.0.0-beta.32](https://github.com/authup/authup/compare/v1.0.0-beta.31...v1.0.0-beta.32) (2026-03-30)


### Bug Fixes

* enhance keywoards in package.json ([c45d1fc](https://github.com/authup/authup/commit/c45d1fcd8705192a4d8365ba70772e47f0f23497))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.31 to ^1.0.0-beta.32
    * @authup/kit bumped from ^1.0.0-beta.31 to ^1.0.0-beta.32
    * @authup/core-kit bumped from ^1.0.0-beta.31 to ^1.0.0-beta.32
    * @authup/server-core bumped from ^1.0.0-beta.31 to ^1.0.0-beta.32

## [1.0.0-beta.31](https://github.com/authup/authup/compare/v1.0.0-beta.30...v1.0.0-beta.31) (2026-03-29)


### Features

* move applications/services to apps directory ([#2875](https://github.com/authup/authup/issues/2875)) ([b39354a](https://github.com/authup/authup/commit/b39354a8bd568e09493179413724e9e4bb018aa2))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.30 to ^1.0.0-beta.31
    * @authup/kit bumped from ^1.0.0-beta.30 to ^1.0.0-beta.31
    * @authup/core-kit bumped from ^1.0.0-beta.30 to ^1.0.0-beta.31
    * @authup/server-core bumped from ^1.0.0-beta.30 to ^1.0.0-beta.31

## [1.0.0-beta.30](https://github.com/authup/authup/compare/v1.0.0-beta.29...v1.0.0-beta.30) (2026-02-26)


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 23 updates ([#2856](https://github.com/authup/authup/issues/2856)) ([b037a7a](https://github.com/authup/authup/commit/b037a7ac40b69067fb87db1f5d10562f59bda273))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.29 to ^1.0.0-beta.30
    * @authup/kit bumped from ^1.0.0-beta.29 to ^1.0.0-beta.30
    * @authup/core-kit bumped from ^1.0.0-beta.29 to ^1.0.0-beta.30
    * @authup/server-core bumped from ^1.0.0-beta.29 to ^1.0.0-beta.30

## [1.0.0-beta.29](https://github.com/authup/authup/compare/v1.0.0-beta.28...v1.0.0-beta.29) (2026-02-17)


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 19 updates ([#2815](https://github.com/authup/authup/issues/2815)) ([e301e20](https://github.com/authup/authup/commit/e301e205d283ee51196495faf6523763a5a632c5))
* set command required in cli ([8de69fd](https://github.com/authup/authup/commit/8de69fd1a19294bab0b842322c1357d2dd8898cb))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.28 to ^1.0.0-beta.29
    * @authup/kit bumped from ^1.0.0-beta.28 to ^1.0.0-beta.29
    * @authup/core-kit bumped from ^1.0.0-beta.28 to ^1.0.0-beta.29
    * @authup/server-core bumped from ^1.0.0-beta.28 to ^1.0.0-beta.29

## [1.0.0-beta.28](https://github.com/authup/authup/compare/v1.0.0-beta.27...v1.0.0-beta.28) (2026-01-13)


### ⚠ BREAKING CHANGES

* require esm import capabilities

### Bug Fixes

* **deps:** bump the majorprod group with 4 updates ([#2749](https://github.com/authup/authup/issues/2749)) ([d1322cf](https://github.com/authup/authup/commit/d1322cf8efd2cdec823e389b22a6dc7c80f872d0))
* **deps:** bump the minorandpatch group across 1 directory with 13 updates ([#2780](https://github.com/authup/authup/issues/2780)) ([41eba21](https://github.com/authup/authup/commit/41eba214494520ad418d4a3ac3ccee3cd96dc19e))
* **deps:** bump the minorandpatch group across 1 directory with 14 updates ([#2797](https://github.com/authup/authup/issues/2797)) ([56489db](https://github.com/authup/authup/commit/56489db9f7e35a9467ff5c91b6833d243ab9c738))
* **deps:** bump the minorandpatch group with 34 updates ([#2756](https://github.com/authup/authup/issues/2756)) ([9240ce1](https://github.com/authup/authup/commit/9240ce18515ea9501a6790a53efe375a4c2b28ac))
* null check in exec schell command ([55b2e42](https://github.com/authup/authup/commit/55b2e42790aa2e5f298d59b16a863ff59534dd27))


### Miscellaneous Chores

* set min node engine version ([2d6e8a7](https://github.com/authup/authup/commit/2d6e8a794b731ccaa73f3da8c4e0e81fd1178a58))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.27 to ^1.0.0-beta.28
    * @authup/kit bumped from ^1.0.0-beta.27 to ^1.0.0-beta.28
    * @authup/core-kit bumped from ^1.0.0-beta.27 to ^1.0.0-beta.28
    * @authup/server-core bumped from ^1.0.0-beta.27 to ^1.0.0-beta.28

## [1.0.0-beta.27](https://github.com/authup/authup/compare/v1.0.0-beta.26...v1.0.0-beta.27) (2025-07-17)


### Bug Fixes

* **deps:** bump dependencies ([c5e66dd](https://github.com/authup/authup/commit/c5e66ddd50ea4f4b596e47ff99e3a3d6c8133e22))
* **deps:** bump the minorandpatch group across 1 directory with 11 updates ([#2672](https://github.com/authup/authup/issues/2672)) ([242bedd](https://github.com/authup/authup/commit/242bedd9c611b84293ba75cc9427892c7ac962c6))
* **deps:** bump the minorandpatch group across 1 directory with 21 updates ([#2653](https://github.com/authup/authup/issues/2653)) ([eb5cdcd](https://github.com/authup/authup/commit/eb5cdcd775466506ec4d86166e6de55e9868f46b))
* **deps:** bump the minorandpatch group across 1 directory with 22 updates ([#2687](https://github.com/authup/authup/issues/2687)) ([f10970b](https://github.com/authup/authup/commit/f10970b89ae166cb33de9841bb221b40eb28081c))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.26 to ^1.0.0-beta.27
    * @authup/kit bumped from ^1.0.0-beta.26 to ^1.0.0-beta.27
    * @authup/core-kit bumped from ^1.0.0-beta.26 to ^1.0.0-beta.27
    * @authup/server-core bumped from ^1.0.0-beta.26 to ^1.0.0-beta.27

## [1.0.0-beta.26](https://github.com/authup/authup/compare/v1.0.0-beta.25...v1.0.0-beta.26) (2025-04-14)


### Bug Fixes

* add e-mail to LICENSE file + set next version ([004ee6a](https://github.com/authup/authup/commit/004ee6a2a7fb93506535c8baeebff5981667036a))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.25 to ^1.0.0-beta.26
    * @authup/kit bumped from ^1.0.0-beta.25 to ^1.0.0-beta.26
    * @authup/core-kit bumped from ^1.0.0-beta.25 to ^1.0.0-beta.26
    * @authup/server-core bumped from ^1.0.0-beta.25 to ^1.0.0-beta.26

## [1.0.0-beta.25](https://github.com/authup/authup/compare/v1.0.0-beta.24...v1.0.0-beta.25) (2025-04-08)


### Bug Fixes

* minor optimization to cli ([e44e4bf](https://github.com/authup/authup/commit/e44e4bfdf0299d1cc46af86ac224d5b7b2318824))
* update year range in LICENSE file ([8dd6da9](https://github.com/authup/authup/commit/8dd6da98cbfd8f910397de7391402af1e7517cc9))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.24 to ^1.0.0-beta.25
    * @authup/kit bumped from ^1.0.0-beta.24 to ^1.0.0-beta.25
    * @authup/core-kit bumped from ^1.0.0-beta.24 to ^1.0.0-beta.25
    * @authup/server-core bumped from ^1.0.0-beta.24 to ^1.0.0-beta.25

## [1.0.0-beta.24](https://github.com/authup/authup/compare/v1.0.0-beta.23...v1.0.0-beta.24) (2025-01-18)


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 26 updates ([#2524](https://github.com/authup/authup/issues/2524)) ([0c9dd69](https://github.com/authup/authup/commit/0c9dd697705b0156412cb9c3bad09a83caea5948))
* **deps:** bump the minorandpatch group with 12 updates ([#2554](https://github.com/authup/authup/issues/2554)) ([cbccab3](https://github.com/authup/authup/commit/cbccab35970ec9cc5d3a6e9950f932b773e07c07))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.23 to ^1.0.0-beta.24
    * @authup/kit bumped from ^1.0.0-beta.23 to ^1.0.0-beta.24
    * @authup/core-kit bumped from ^1.0.0-beta.23 to ^1.0.0-beta.24
    * @authup/server-core bumped from ^1.0.0-beta.23 to ^1.0.0-beta.24

## [1.0.0-beta.23](https://github.com/authup/authup/compare/v1.0.0-beta.22...v1.0.0-beta.23) (2024-11-10)


### Bug Fixes

* update copyright & adjusted eslint configuration ([c7ddfbf](https://github.com/authup/authup/commit/c7ddfbfab886d5fd1c05cfb2e9eb32f21bdf1d8c))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.22 to ^1.0.0-beta.23
    * @authup/kit bumped from ^1.0.0-beta.22 to ^1.0.0-beta.23
    * @authup/core-kit bumped from ^1.0.0-beta.22 to ^1.0.0-beta.23
    * @authup/server-core bumped from ^1.0.0-beta.22 to ^1.0.0-beta.23

## [1.0.0-beta.22](https://github.com/authup/authup/compare/v1.0.0-beta.21...v1.0.0-beta.22) (2024-10-23)


### Features

* moved and seperated domains directory ([#2424](https://github.com/authup/authup/issues/2424)) ([fde5757](https://github.com/authup/authup/commit/fde5757243868cc1a5af0d2c9f75ab82dd2af8a2))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.21 to ^1.0.0-beta.22
    * @authup/kit bumped from ^1.0.0-beta.21 to ^1.0.0-beta.22
    * @authup/core-kit bumped from ^1.0.0-beta.21 to ^1.0.0-beta.22
    * @authup/server-core bumped from ^1.0.0-beta.21 to ^1.0.0-beta.22

## [1.0.0-beta.21](https://github.com/authup/authup/compare/v1.0.0-beta.20...v1.0.0-beta.21) (2024-10-13)


### Bug Fixes

* remove unused enum for package-command ([8ecd6cb](https://github.com/authup/authup/commit/8ecd6cbbedacaa48bd497757fb082c7e1f64b464))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.20 to ^1.0.0-beta.21
    * @authup/kit bumped from ^1.0.0-beta.20 to ^1.0.0-beta.21
    * @authup/core-kit bumped from ^1.0.0-beta.20 to ^1.0.0-beta.21
    * @authup/server-core bumped from ^1.0.0-beta.20 to ^1.0.0-beta.21

## [1.0.0-beta.20](https://github.com/authup/authup/compare/v1.0.0-beta.19...v1.0.0-beta.20) (2024-09-28)


### Features

* reogranised cli package ([#2343](https://github.com/authup/authup/issues/2343)) ([89acd59](https://github.com/authup/authup/commit/89acd59c6accfda1ece80af50e93f52a332c97c8))
* support multiple packages via start command ([817c253](https://github.com/authup/authup/commit/817c253f80744616ce69b90173477aead6f69b4a))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.19 to ^1.0.0-beta.20
    * @authup/kit bumped from ^1.0.0-beta.19 to ^1.0.0-beta.20
    * @authup/core-kit bumped from ^1.0.0-beta.19 to ^1.0.0-beta.20
    * @authup/server-core bumped from ^1.0.0-beta.19 to ^1.0.0-beta.20

## [1.0.1-beta.18](https://github.com/authup/authup/compare/v1.0.0-beta.18...v1.0.1-beta.18) (2024-06-30)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.18 to ^1.0.0-beta.19
    * @authup/client-web-config bumped from ^1.0.0-beta.18 to ^1.0.1-beta.18
    * @authup/config bumped from ^1.0.0-beta.18 to ^1.0.1-beta.18
    * @authup/kit bumped from ^1.0.0-beta.18 to ^1.0.0-beta.19
    * @authup/core-kit bumped from ^1.0.0-beta.18 to ^1.0.0-beta.19
    * @authup/server-core bumped from ^1.0.0-beta.18 to ^1.0.0-beta.19

## [1.0.0-beta.18](https://github.com/authup/authup/compare/v1.0.0-beta.18...v1.0.0-beta.18) (2024-06-24)


### Features

* reorganized code ([#1945](https://github.com/authup/authup/issues/1945)) ([f5622d3](https://github.com/authup/authup/commit/f5622d3d75c83bdbb5e89ef82ae5ce2aa56416e6))


### Bug Fixes

* **deps:** bump zod from 3.22.4 to 3.22.5 ([#1912](https://github.com/authup/authup/issues/1912)) ([366b48e](https://github.com/authup/authup/commit/366b48e952f10b98ffe4f4885bf0b03bba185884))
* **deps:** bump zod from 3.23.0 to 3.23.7 ([#1958](https://github.com/authup/authup/issues/1958)) ([0cf64ca](https://github.com/authup/authup/commit/0cf64ca8f9a63e253e32c011c050e5c45b260f88))
* **deps:** bump zod from 3.23.7 to 3.23.8 ([#1962](https://github.com/authup/authup/issues/1962)) ([25f63cb](https://github.com/authup/authup/commit/25f63cb29e9bcd1f3e5a8eb0cfdd27f95f4912fc))
* import utils form kit package ([15465b3](https://github.com/authup/authup/commit/15465b3a766cf66a9a5614aac181a307f1794025))
* minor changes to include package as release-candidate ([7b2da27](https://github.com/authup/authup/commit/7b2da274054c9ee2f722771739654ccc54c2001d))

## [1.0.1-beta.17](https://github.com/authup/authup/compare/v1.0.0-beta.17...v1.0.1-beta.17) (2024-06-23)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.17 to ^1.0.1-beta.17
    * @authup/core-kit bumped from ^1.0.0-beta.17 to ^1.0.0-beta.18
    * @authup/server-core bumped from ^1.0.0-beta.17 to ^1.0.0-beta.18

## [1.0.0-beta.17](https://github.com/authup/authup/compare/v1.0.0-beta.17...v1.0.0-beta.17) (2024-06-23)


### Features

* reorganized code ([#1945](https://github.com/authup/authup/issues/1945)) ([f5622d3](https://github.com/authup/authup/commit/f5622d3d75c83bdbb5e89ef82ae5ce2aa56416e6))


### Bug Fixes

* **deps:** bump zod from 3.22.4 to 3.22.5 ([#1912](https://github.com/authup/authup/issues/1912)) ([366b48e](https://github.com/authup/authup/commit/366b48e952f10b98ffe4f4885bf0b03bba185884))
* **deps:** bump zod from 3.23.0 to 3.23.7 ([#1958](https://github.com/authup/authup/issues/1958)) ([0cf64ca](https://github.com/authup/authup/commit/0cf64ca8f9a63e253e32c011c050e5c45b260f88))
* **deps:** bump zod from 3.23.7 to 3.23.8 ([#1962](https://github.com/authup/authup/issues/1962)) ([25f63cb](https://github.com/authup/authup/commit/25f63cb29e9bcd1f3e5a8eb0cfdd27f95f4912fc))
* import utils form kit package ([15465b3](https://github.com/authup/authup/commit/15465b3a766cf66a9a5614aac181a307f1794025))
* minor changes to include package as release-candidate ([7b2da27](https://github.com/authup/authup/commit/7b2da274054c9ee2f722771739654ccc54c2001d))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web-config bumped from ^1.0.1-beta.13 to ^1.0.0-beta.17

## [1.0.0-beta.17](https://github.com/authup/authup/compare/v1.0.2-beta.14...v1.0.0-beta.17) (2024-06-23)


### Features

* reorganized code ([#1945](https://github.com/authup/authup/issues/1945)) ([f5622d3](https://github.com/authup/authup/commit/f5622d3d75c83bdbb5e89ef82ae5ce2aa56416e6))


### Bug Fixes

* **deps:** bump zod from 3.22.4 to 3.22.5 ([#1912](https://github.com/authup/authup/issues/1912)) ([366b48e](https://github.com/authup/authup/commit/366b48e952f10b98ffe4f4885bf0b03bba185884))
* **deps:** bump zod from 3.23.0 to 3.23.7 ([#1958](https://github.com/authup/authup/issues/1958)) ([0cf64ca](https://github.com/authup/authup/commit/0cf64ca8f9a63e253e32c011c050e5c45b260f88))
* **deps:** bump zod from 3.23.7 to 3.23.8 ([#1962](https://github.com/authup/authup/issues/1962)) ([25f63cb](https://github.com/authup/authup/commit/25f63cb29e9bcd1f3e5a8eb0cfdd27f95f4912fc))
* import utils form kit package ([15465b3](https://github.com/authup/authup/commit/15465b3a766cf66a9a5614aac181a307f1794025))
* minor changes to include package as release-candidate ([7b2da27](https://github.com/authup/authup/commit/7b2da274054c9ee2f722771739654ccc54c2001d))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.16 to ^1.0.0-beta.17
    * @authup/client-web-config bumped from ^1.0.0-beta.13 to ^1.0.1-beta.13
    * @authup/kit bumped from ^1.0.0-beta.13 to ^1.0.0-beta.17
    * @authup/core-kit bumped from ^1.0.0-beta.13 to ^1.0.0-beta.17
    * @authup/server-core bumped from ^1.0.0-beta.16 to ^1.0.0-beta.17

## [1.0.2-beta.14](https://github.com/authup/authup/compare/v1.0.1-beta.14...v1.0.2-beta.14) (2024-06-07)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.1-beta.14 to ^1.0.0-beta.16
    * @authup/server-core bumped from ^1.0.0-beta.13 to ^1.0.0-beta.16

## [1.0.1-beta.14](https://github.com/authup/authup/compare/v1.0.0-beta.14...v1.0.1-beta.14) (2024-05-13)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.14 to ^1.0.1-beta.14

## [1.0.0-beta.14](https://github.com/authup/authup/compare/v1.0.0-beta.13...v1.0.0-beta.14) (2024-05-13)


### Bug Fixes

* import utils form kit package ([15465b3](https://github.com/authup/authup/commit/15465b3a766cf66a9a5614aac181a307f1794025))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.13 to ^1.0.0-beta.14

## [1.0.0-beta.13](https://github.com/authup/authup/compare/v1.0.0-beta.12...v1.0.0-beta.13) (2024-05-13)


### Bug Fixes

* minor changes to include package as release-candidate ([7b2da27](https://github.com/authup/authup/commit/7b2da274054c9ee2f722771739654ccc54c2001d))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.12 to ^1.0.0-beta.13
    * @authup/client-web-config bumped from ^1.0.0-beta.12 to ^1.0.0-beta.13
    * @authup/config bumped from ^1.0.0-beta.12 to ^1.0.0-beta.13
    * @authup/kit bumped from ^1.0.0-beta.12 to ^1.0.0-beta.13
    * @authup/core-kit bumped from ^1.0.0-beta.12 to ^1.0.0-beta.13
    * @authup/server-core bumped from ^1.0.0-beta.12 to ^1.0.0-beta.13

## [1.0.0-beta.12](https://github.com/authup/authup/compare/v1.0.0-beta.11...v1.0.0-beta.12) (2024-05-10)


### Features

* reorganized code ([#1945](https://github.com/authup/authup/issues/1945)) ([f5622d3](https://github.com/authup/authup/commit/f5622d3d75c83bdbb5e89ef82ae5ce2aa56416e6))


### Bug Fixes

* **deps:** bump zod from 3.22.4 to 3.22.5 ([#1912](https://github.com/authup/authup/issues/1912)) ([366b48e](https://github.com/authup/authup/commit/366b48e952f10b98ffe4f4885bf0b03bba185884))
* **deps:** bump zod from 3.23.0 to 3.23.7 ([#1958](https://github.com/authup/authup/issues/1958)) ([0cf64ca](https://github.com/authup/authup/commit/0cf64ca8f9a63e253e32c011c050e5c45b260f88))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.11 to ^1.0.0-beta.12
    * @authup/client-web-config bumped from ^1.0.0-beta.11 to ^1.0.0-beta.12
    * @authup/kit bumped from ^1.0.0-beta.11 to ^1.0.0-beta.12
    * @authup/core-kit bumped from ^1.0.0-beta.11 to ^1.0.0-beta.12
    * @authup/server-core bumped from ^1.0.0-beta.11 to ^1.0.0-beta.12

## [1.0.1-beta.10](https://github.com/authup/authup/compare/v1.0.0-beta.10...v1.0.1-beta.10) (2024-05-09)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.10 to ^1.0.1-beta.10
    * @authup/server-core bumped from ^1.0.0-beta.10 to ^1.0.1-beta.10

## [1.0.0-beta.10](https://github.com/authup/authup/compare/v1.0.0-beta.9...v1.0.0-beta.10) (2024-05-08)


### Features

* reorganized code ([#1945](https://github.com/authup/authup/issues/1945)) ([f5622d3](https://github.com/authup/authup/commit/f5622d3d75c83bdbb5e89ef82ae5ce2aa56416e6))


### Bug Fixes

* **deps:** bump zod from 3.22.4 to 3.22.5 ([#1912](https://github.com/authup/authup/issues/1912)) ([366b48e](https://github.com/authup/authup/commit/366b48e952f10b98ffe4f4885bf0b03bba185884))
* **deps:** bump zod from 3.23.0 to 3.23.7 ([#1958](https://github.com/authup/authup/issues/1958)) ([0cf64ca](https://github.com/authup/authup/commit/0cf64ca8f9a63e253e32c011c050e5c45b260f88))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.9 to ^1.0.0-beta.10
    * @authup/client-web-config bumped from ^1.0.0-beta.9 to ^1.0.0-beta.10
    * @authup/config bumped from ^1.0.0-beta.9 to ^1.0.1-beta.9
    * @authup/kit bumped from ^1.0.0-beta.9 to ^1.0.0-beta.10
    * @authup/core-kit bumped from ^1.0.0-beta.9 to ^1.0.0-beta.10
    * @authup/server-core bumped from ^1.0.0-beta.9 to ^1.0.0-beta.10

## [1.0.0-beta.9](https://github.com/authup/authup/compare/global-authup-v1.0.0-beta.8...global-authup-v1.0.0-beta.9) (2024-04-10)


### Bug Fixes

* **deps:** bump smob from 1.4.1 to 1.5.0 ([#1843](https://github.com/authup/authup/issues/1843)) ([4741a8a](https://github.com/authup/authup/commit/4741a8a93ea069fe4fcb7ab897d789414e372d69))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.8 to ^1.0.0-beta.9
    * @authup/client-web-config bumped from ^1.0.0-beta.8 to ^1.0.0-beta.9
    * @authup/config bumped from ^1.0.0-beta.8 to ^1.0.0-beta.9
    * @authup/core bumped from ^1.0.0-beta.8 to ^1.0.0-beta.9
    * @authup/server-core bumped from ^1.0.0-beta.8 to ^1.0.0-beta.9

## [1.0.0-beta.8](https://github.com/authup/authup/compare/global-authup-v1.0.0-beta.7...global-authup-v1.0.0-beta.8) (2024-03-26)


### Miscellaneous Chores

* **global-authup:** Synchronize main versions


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.7 to ^1.0.0-beta.8
    * @authup/client-web-config bumped from ^1.0.0-beta.7 to ^1.0.0-beta.8
    * @authup/config bumped from ^1.0.0-beta.7 to ^1.0.0-beta.8
    * @authup/core bumped from ^1.0.0-beta.7 to ^1.0.0-beta.8
    * @authup/server-core bumped from ^1.0.0-beta.7 to ^1.0.0-beta.8

## [1.0.0-beta.7](https://github.com/authup/authup/compare/global-authup-v1.0.0-beta.6...global-authup-v1.0.0-beta.7) (2024-03-06)


### Miscellaneous Chores

* **global-authup:** Synchronize main versions


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.6 to ^1.0.0-beta.7
    * @authup/client-web-config bumped from ^1.0.0-beta.6 to ^1.0.0-beta.7
    * @authup/config bumped from ^1.0.0-beta.6 to ^1.0.0-beta.7
    * @authup/core bumped from ^1.0.0-beta.6 to ^1.0.0-beta.7
    * @authup/server-core bumped from ^1.0.0-beta.6 to ^1.0.0-beta.7

## [1.0.0-beta.6](https://github.com/authup/authup/compare/global-authup-v1.0.0-beta.5...global-authup-v1.0.0-beta.6) (2024-02-28)


### Miscellaneous Chores

* **global-authup:** Synchronize main versions


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.5 to ^1.0.0-beta.6
    * @authup/client-web-config bumped from ^1.0.0-beta.5 to ^1.0.0-beta.6
    * @authup/config bumped from ^1.0.0-beta.5 to ^1.0.0-beta.6
    * @authup/core bumped from ^1.0.0-beta.5 to ^1.0.0-beta.6
    * @authup/server-core bumped from ^1.0.0-beta.5 to ^1.0.0-beta.6

## [1.0.0-beta.5](https://github.com/authup/authup/compare/global-authup-v1.0.0-beta.4...global-authup-v1.0.0-beta.5) (2024-02-26)


### Miscellaneous Chores

* **global-authup:** Synchronize main versions


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.4 to ^1.0.0-beta.5
    * @authup/client-web-config bumped from ^1.0.0-beta.4 to ^1.0.0-beta.5
    * @authup/config bumped from ^1.0.0-beta.4 to ^1.0.0-beta.5
    * @authup/core bumped from ^1.0.0-beta.4 to ^1.0.0-beta.5
    * @authup/server-core bumped from ^1.0.0-beta.4 to ^1.0.0-beta.5

## [1.0.0-beta.4](https://github.com/authup/authup/compare/global-authup-v1.0.0-beta.3...global-authup-v1.0.0-beta.4) (2024-02-19)


### Miscellaneous Chores

* **global-authup:** Synchronize main versions


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.3 to ^1.0.0-beta.4
    * @authup/client-web-config bumped from ^1.0.0-beta.3 to ^1.0.0-beta.4
    * @authup/config bumped from ^1.0.0-beta.3 to ^1.0.0-beta.4
    * @authup/core bumped from ^1.0.0-beta.3 to ^1.0.0-beta.4
    * @authup/server-core bumped from ^1.0.0-beta.3 to ^1.0.0-beta.4

## [1.0.0-beta.3](https://github.com/authup/authup/compare/global-authup-v1.0.0-beta.2...global-authup-v1.0.0-beta.3) (2024-02-06)


### Bug Fixes

* remove nuxt module for loading configuration file ([3ad5f8c](https://github.com/authup/authup/commit/3ad5f8ca00ecbefb79ba41ea0784e6a36e38492a))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.2 to ^1.0.0-beta.3
    * @authup/client-web-config bumped from ^1.0.0-beta.2 to ^1.0.0-beta.3
    * @authup/config bumped from ^1.0.0-beta.2 to ^1.0.0-beta.3
    * @authup/core bumped from ^1.0.0-beta.2 to ^1.0.0-beta.3
    * @authup/server-core bumped from ^1.0.0-beta.2 to ^1.0.0-beta.3

## [1.0.0-beta.2](https://github.com/authup/authup/compare/global-authup-v1.0.0-beta.1...global-authup-v1.0.0-beta.2) (2024-01-14)


### Miscellaneous Chores

* **global-authup:** Synchronize main versions


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.1 to ^1.0.0-beta.2
    * @authup/client-web-config bumped from ^1.0.0-beta.1 to ^1.0.0-beta.2
    * @authup/config bumped from ^1.0.0-beta.1 to ^1.0.0-beta.2
    * @authup/core bumped from ^1.0.0-beta.1 to ^1.0.0-beta.2
    * @authup/server-core bumped from ^1.0.0-beta.1 to ^1.0.0-beta.2

## [1.0.0-beta.1](https://github.com/authup/authup/compare/global-authup-v1.0.0-beta.0...global-authup-v1.0.0-beta.1) (2024-01-09)


### Miscellaneous Chores

* **global-authup:** Synchronize main versions


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^1.0.0-beta.0 to ^1.0.0-beta.1
    * @authup/client-web-config bumped from ^1.0.0-beta.0 to ^1.0.0-beta.1
    * @authup/config bumped from ^1.0.0-beta.0 to ^1.0.0-beta.1
    * @authup/core bumped from ^1.0.0-beta.0 to ^1.0.0-beta.1
    * @authup/server-core bumped from ^1.0.0-beta.0 to ^1.0.0-beta.1

## [1.0.0-beta.0](https://github.com/authup/authup/compare/global-authup-v0.45.10...global-authup-v1.0.0-beta.0) (2024-01-05)


### Miscellaneous Chores

* **global-authup:** Synchronize main versions


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web bumped from ^0.45.10 to ^1.0.0-beta.0
    * @authup/client-web-config bumped from ^0.0.0 to ^1.0.0-beta.0
    * @authup/config bumped from ^0.0.0 to ^1.0.0-beta.0
    * @authup/core bumped from ^0.45.10 to ^1.0.0-beta.0
    * @authup/server-core bumped from ^0.45.10 to ^1.0.0-beta.0

## 0.45.10

### Patch Changes

- [`ecf8797f`](https://github.com/authup/authup/commit/ecf8797fcacff6a560564fb9d01561c04b56cc63) Thanks [@tada5hi](https://github.com/tada5hi)! - fix throwing error

- Updated dependencies [[`ecf8797f`](https://github.com/authup/authup/commit/ecf8797fcacff6a560564fb9d01561c04b56cc63)]:
  - @authup/client-ui@0.45.10
  - @authup/core@0.45.10
  - @authup/server-api@0.45.10
  - @authup/server-core@0.45.10

## 0.45.9

### Patch Changes

- [`f0b015a0`](https://github.com/authup/authup/commit/f0b015a07c960610031412368f83fc07ba4dde40) Thanks [@tada5hi](https://github.com/tada5hi)! - patch ecosystem

- Updated dependencies [[`f0b015a0`](https://github.com/authup/authup/commit/f0b015a07c960610031412368f83fc07ba4dde40)]:
  - @authup/client-ui@0.45.9
  - @authup/core@0.45.9
  - @authup/server-api@0.45.9
  - @authup/server-core@0.45.9

## 0.45.8

### Patch Changes

- [`63b4414e`](https://github.com/authup/authup/commit/63b4414eed4442a40dd25aab7c0dd69d0bd46f26) Thanks [@tada5hi](https://github.com/tada5hi)! - fix docker build

- Updated dependencies [[`63b4414e`](https://github.com/authup/authup/commit/63b4414eed4442a40dd25aab7c0dd69d0bd46f26)]:
  - @authup/client-ui@0.45.8
  - @authup/core@0.45.8
  - @authup/server-api@0.45.8
  - @authup/server-core@0.45.8

## 0.45.7

### Patch Changes

- [`7faa3d10`](https://github.com/authup/authup/commit/7faa3d10dc0a048a84792d6d0d7a2dc717f13e1b) Thanks [@tada5hi](https://github.com/tada5hi)! - next patch release

- Updated dependencies [[`7faa3d10`](https://github.com/authup/authup/commit/7faa3d10dc0a048a84792d6d0d7a2dc717f13e1b)]:
  - @authup/client-ui@0.45.7
  - @authup/core@0.45.7
  - @authup/server-api@0.45.7
  - @authup/server-core@0.45.7

## 0.45.6

### Patch Changes

- [`9b94d2be`](https://github.com/authup/authup/commit/9b94d2be82498faa4e28d63450d8e8c1beda5d37) Thanks [@tada5hi](https://github.com/tada5hi)! - force docker publish to docker.io

- Updated dependencies [[`9b94d2be`](https://github.com/authup/authup/commit/9b94d2be82498faa4e28d63450d8e8c1beda5d37)]:
  - @authup/client-ui@0.45.6
  - @authup/core@0.45.6
  - @authup/server-api@0.45.6
  - @authup/server-core@0.45.6

## 0.45.5

### Patch Changes

- [`3f5d3d72`](https://github.com/authup/authup/commit/3f5d3d728576a51ec96fac740a2738451d2d2cd1) Thanks [@tada5hi](https://github.com/tada5hi)! - release docker

- Updated dependencies [[`3f5d3d72`](https://github.com/authup/authup/commit/3f5d3d728576a51ec96fac740a2738451d2d2cd1)]:
  - @authup/client-ui@0.45.5
  - @authup/core@0.45.5
  - @authup/server-api@0.45.5
  - @authup/server-core@0.45.5

## 0.45.4

### Patch Changes

- [`622729b0`](https://github.com/authup/authup/commit/622729b086d0a833b4e18bcb0ce9c046ebe0d1d8) Thanks [@tada5hi](https://github.com/tada5hi)! - force docker release

- Updated dependencies [[`622729b0`](https://github.com/authup/authup/commit/622729b086d0a833b4e18bcb0ce9c046ebe0d1d8)]:
  - @authup/client-ui@0.45.4
  - @authup/core@0.45.4
  - @authup/server-api@0.45.4
  - @authup/server-core@0.45.4

## 0.45.3

### Patch Changes

- [`05849783`](https://github.com/authup/authup/commit/058497834a176c5efa4412408fda5de144a3bc61) Thanks [@tada5hi](https://github.com/tada5hi)! - trigger release workflow

- Updated dependencies [[`05849783`](https://github.com/authup/authup/commit/058497834a176c5efa4412408fda5de144a3bc61)]:
  - @authup/client-ui@0.45.3
  - @authup/core@0.45.3
  - @authup/server-api@0.45.3
  - @authup/server-core@0.45.3

## 0.45.2

### Patch Changes

- [`c4f56913`](https://github.com/authup/authup/commit/c4f56913ceb64100ec86f443d1eceddb4adc0d1c) Thanks [@tada5hi](https://github.com/tada5hi)! - bump to next patch version

- Updated dependencies [[`c4f56913`](https://github.com/authup/authup/commit/c4f56913ceb64100ec86f443d1eceddb4adc0d1c)]:
  - @authup/client-ui@0.45.2
  - @authup/core@0.45.2
  - @authup/server-api@0.45.2
  - @authup/server-core@0.45.2

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.45.1](https://github.com/authup/authup/compare/v0.45.0...v0.45.1) (2023-10-23)

**Note:** Version bump only for package authup

# [0.45.0](https://github.com/authup/authup/compare/v0.44.0...v0.45.0) (2023-10-23)

**Note:** Version bump only for package authup

# [0.44.0](https://github.com/authup/authup/compare/v0.42.0...v0.44.0) (2023-10-07)

**Note:** Version bump only for package authup

# [0.43.0](https://github.com/authup/authup/compare/v0.42.0...v0.43.0) (2023-10-05)

**Note:** Version bump only for package authup

# [0.42.0](https://github.com/authup/authup/compare/v0.41.0...v0.42.0) (2023-10-05)

### Bug Fixes

- **deps:** bump zod from 3.22.2 to 3.22.3 ([#1386](https://github.com/authup/authup/issues/1386)) ([1663dc8](https://github.com/authup/authup/commit/1663dc845aa8235db9f73aaa9c5dd1324da87f03))
- **deps:** bump zod from 3.22.3 to 3.22.4 ([#1404](https://github.com/authup/authup/issues/1404)) ([abcedb9](https://github.com/authup/authup/commit/abcedb929cff68c3c6105b023563fd30d7c4119d))

# [0.41.0](https://github.com/authup/authup/compare/v0.40.3...v0.41.0) (2023-09-01)

### Bug Fixes

- **deps:** bump zod from 3.22.1 to 3.22.2 ([#1346](https://github.com/authup/authup/issues/1346)) ([584e804](https://github.com/authup/authup/commit/584e804fb2f6ac4288297ccf2814abff82dce328))

## [0.40.3](https://github.com/authup/authup/compare/v0.40.2...v0.40.3) (2023-08-21)

**Note:** Version bump only for package authup

## [0.40.2](https://github.com/authup/authup/compare/v0.40.1...v0.40.2) (2023-08-20)

**Note:** Version bump only for package authup

## [0.40.1](https://github.com/authup/authup/compare/v0.40.0...v0.40.1) (2023-08-16)

### Bug Fixes

- **deps:** bump zod from 3.21.4 to 3.22.1 ([#1312](https://github.com/authup/authup/issues/1312)) ([976bdf5](https://github.com/authup/authup/commit/976bdf54059da4d47d10eab2402ac5abced77f84))

# [0.40.0](https://github.com/authup/authup/compare/v0.39.1...v0.40.0) (2023-08-15)

### Features

- simplified entity assign actions ([c22ab45](https://github.com/authup/authup/commit/c22ab4528b1df0e81500bfdc59ab6bcf08517a08))

## [0.39.1](https://github.com/authup/authup/compare/v0.39.0...v0.39.1) (2023-07-22)

### Bug Fixes

- migration location for non lazy execution ([4663b58](https://github.com/authup/authup/commit/4663b584c682daf38606b350a8970d86cabe8cb1))

# [0.39.0](https://github.com/authup/authup/compare/v0.38.0...v0.39.0) (2023-07-18)

### Bug Fixes

- **deps:** bump consola from 3.2.2 to 3.2.3 ([#1242](https://github.com/authup/authup/issues/1242)) ([ca7dc53](https://github.com/authup/authup/commit/ca7dc53d41416e25db9aaee671653b026a011951))
- env parse and apply for client-ui via cli service ([135f85c](https://github.com/authup/authup/commit/135f85c7abbad39d67ee0eb600503bb90d32becf))

# [0.38.0](https://github.com/authup/authup/compare/v0.37.1...v0.38.0) (2023-06-29)

### Bug Fixes

- **deps:** bump consola from 3.1.0 to 3.2.2 ([#1214](https://github.com/authup/authup/issues/1214)) ([0ff89ef](https://github.com/authup/authup/commit/0ff89ef4bcf44973131880b8b987be710845686f))
- extended status endpoint information ([b889f68](https://github.com/authup/authup/commit/b889f688d8d9a92c950c8b167bc752ea7c807d37))

## [0.37.1](https://github.com/authup/authup/compare/v0.37.0...v0.37.1) (2023-06-14)

**Note:** Version bump only for package authup

# [0.37.0](https://github.com/authup/authup/compare/v0.36.0...v0.37.0) (2023-05-31)

### Bug Fixes

- **deps:** bump smob to v1.4.0 ([8eefa83](https://github.com/authup/authup/commit/8eefa83a55271ad139dde2e0ccbacc8c937e6a4e))

# [0.36.0](https://github.com/authup/authup/compare/v0.35.0...v0.36.0) (2023-05-27)

**Note:** Version bump only for package authup

# [0.35.0](https://github.com/authup/authup/compare/v0.34.0...v0.35.0) (2023-05-25)

**Note:** Version bump only for package authup

# [0.34.0](https://github.com/authup/authup/compare/v0.33.0...v0.34.0) (2023-05-24)

### Bug Fixes

- **deps:** bump smob from 1.0.0 to 1.1.1 ([#1122](https://github.com/authup/authup/issues/1122)) ([0dc6667](https://github.com/authup/authup/commit/0dc66679c7b65c37f2eec5793727d00b0c35c013))

# [0.33.0](https://github.com/authup/authup/compare/v0.32.3...v0.33.0) (2023-04-24)

### Bug Fixes

- **deps:** bump consola from 2.15.3 to 3.0.1 ([#1023](https://github.com/authup/authup/issues/1023)) ([0d6274d](https://github.com/authup/authup/commit/0d6274d3d4bdffa57c1774ff43268db3765e7fc3))
- **deps:** bump consola from 3.0.1 to 3.0.2 ([#1025](https://github.com/authup/authup/issues/1025)) ([f1361ae](https://github.com/authup/authup/commit/f1361aeb2a785d2c501a3dd9b0546486d9b3dd07))
- **deps:** bump consola from 3.0.2 to 3.1.0 ([#1037](https://github.com/authup/authup/issues/1037)) ([c44c12e](https://github.com/authup/authup/commit/c44c12ee122dd17ddb3c0148712d6c4bda1521b1))
- **deps:** bump continu from 1.2.0 to 1.3.1 ([#1010](https://github.com/authup/authup/issues/1010)) ([21730dd](https://github.com/authup/authup/commit/21730dd64284198c6111f14f5cf31a55774d89fb))

## [0.32.2](https://github.com/authup/authup/compare/v0.32.1...v0.32.2) (2023-04-05)

### Bug Fixes

- restructured ability-manger in module + force version bump ([b59f485](https://github.com/authup/authup/commit/b59f485eec2e6e7ddf6d771f7eaad0f1ef46b569))

## [0.32.1](https://github.com/authup/authup/compare/v0.32.0...v0.32.1) (2023-04-04)

**Note:** Version bump only for package authup

# [0.32.0](https://github.com/authup/authup/compare/v0.31.3...v0.32.0) (2023-04-03)

**Note:** Version bump only for package authup

## [0.31.3](https://github.com/authup/authup/compare/v0.31.2...v0.31.3) (2023-04-03)

**Note:** Version bump only for package authup

## [0.31.2](https://github.com/authup/authup/compare/v0.31.1...v0.31.2) (2023-04-03)

**Note:** Version bump only for package authup

## [0.31.1](https://github.com/authup/authup/compare/v0.31.0...v0.31.1) (2023-04-03)

**Note:** Version bump only for package authup

# [0.31.0](https://github.com/authup/authup/compare/v0.30.1...v0.31.0) (2023-04-03)

**Note:** Version bump only for package authup

## [0.30.1](https://github.com/authup/authup/compare/v0.30.0...v0.30.1) (2023-04-03)

**Note:** Version bump only for package authup

# [0.30.0](https://github.com/authup/authup/compare/v0.29.0...v0.30.0) (2023-04-03)

**Note:** Version bump only for package authup

# [0.29.0](https://github.com/authup/authup/compare/v0.28.0...v0.29.0) (2023-04-01)

### Bug Fixes

- enhance executorÂ ([31624c1](https://github.com/authup/authup/commit/31624c1a6a91c33a0fd29a9e33f451e9133d5cf1))

### Features

- restructured & renamed packages ([dd587a8](https://github.com/authup/authup/commit/dd587a8102f375b56c6c64cd09b13c92b624a6e1))

# [0.28.0](https://github.com/authup/authup/compare/v0.27.0...v0.28.0) (2023-04-01)

**Note:** Version bump only for package authup

# [0.27.0](https://github.com/authup/authup/compare/v0.26.0...v0.27.0) (2023-04-01)

### Bug Fixes

- cleanup cli commands ([8a37cde](https://github.com/authup/authup/commit/8a37cdeb3b4eba59dc006e4336ad0f1a55133ffc))

### Features

- load config file for frontend ui if present ([7776430](https://github.com/authup/authup/commit/7776430963d6bc469887fa1261ccc8b65c49fd0a))

# [0.26.0](https://github.com/authup/authup/compare/v0.25.0...v0.26.0) (2023-03-30)

**Note:** Version bump only for package authup

# [0.25.0](https://github.com/authup/authup/compare/v0.24.0...v0.25.0) (2023-03-30)

**Note:** Version bump only for package authup

# [0.24.0](https://github.com/authup/authup/compare/v0.23.1...v0.24.0) (2023-03-30)

### Features

- dynamic config getter for public-url ([5e17b05](https://github.com/authup/authup/commit/5e17b055c4e29fe43938fda90e465eccc7157d8e))

## [0.23.1](https://github.com/authup/authup/compare/v0.23.0...v0.23.1) (2023-03-30)

**Note:** Version bump only for package authup

# [0.23.0](https://github.com/authup/authup/compare/v0.22.0...v0.23.0) (2023-03-30)

### Bug Fixes

- **deps:** bump continu from 1.0.5 to 1.1.0 ([#982](https://github.com/authup/authup/issues/982)) ([91d901d](https://github.com/authup/authup/commit/91d901d1200cacf140dbda407813db5ad1a1f2b3))

### Features

- add support for docker image to run multiple apps simultanously ([dfae6d5](https://github.com/authup/authup/commit/dfae6d54539a2d14620eed4d97aec56f6817b50f))
- cleanup cli package & prefix node built-in module imports ([1ee269f](https://github.com/authup/authup/commit/1ee269f085e221f078adfa51cf87ddabde05715f))
- refactored config loading & building ([07de0e3](https://github.com/authup/authup/commit/07de0e38542f2760d00ba3df77c76d673f76b6a8))

# [0.22.0](https://github.com/Tada5hi/authup/compare/v0.21.0...v0.22.0) (2023-03-26)

**Note:** Version bump only for package authup

# [0.21.0](https://github.com/Tada5hi/authup/compare/v0.20.1...v0.21.0) (2023-03-26)

**Note:** Version bump only for package authup

## [0.20.1](https://github.com/Tada5hi/authup/compare/v0.20.0...v0.20.1) (2023-03-25)

**Note:** Version bump only for package authup

# [0.20.0](https://github.com/Tada5hi/authup/compare/v0.19.0...v0.20.0) (2023-03-24)

**Note:** Version bump only for package authup

# [0.19.0](https://github.com/Tada5hi/authup/compare/v0.18.0...v0.19.0) (2023-03-23)

**Note:** Version bump only for package authup

# [0.18.0](https://github.com/Tada5hi/authup/compare/v0.17.2...v0.18.0) (2023-03-23)

### Bug Fixes

- **deps:** bump smob from 0.1.0 to 1.0.0 ([#952](https://github.com/Tada5hi/authup/issues/952)) ([363fc69](https://github.com/Tada5hi/authup/commit/363fc6902848a16982626f4fbe3cb7e5c1afd053))

## [0.17.2](https://github.com/Tada5hi/authup/compare/v0.17.1...v0.17.2) (2023-03-20)

**Note:** Version bump only for package authup

## [0.17.1](https://github.com/Tada5hi/authup/compare/v0.17.0...v0.17.1) (2023-03-14)

**Note:** Version bump only for package authup

# [0.17.0](https://github.com/Tada5hi/authup/compare/v0.16.0...v0.17.0) (2023-03-13)

### Bug Fixes

- **deps:** bump zod from 3.20.6 to 3.21.4 ([#919](https://github.com/Tada5hi/authup/issues/919)) ([e24a5ef](https://github.com/Tada5hi/authup/commit/e24a5efcc7201aba2b747d9352927a648d88e954))

# [0.16.0](https://github.com/Tada5hi/authup/compare/v0.15.4...v0.16.0) (2023-02-28)

**Note:** Version bump only for package authup

## [0.15.4](https://github.com/Tada5hi/authup/compare/v0.15.3...v0.15.4) (2023-02-24)

**Note:** Version bump only for package authup

## [0.15.3](https://github.com/Tada5hi/authup/compare/v0.15.2...v0.15.3) (2023-02-23)

**Note:** Version bump only for package authup

## [0.15.2](https://github.com/Tada5hi/authup/compare/v0.15.1...v0.15.2) (2023-02-14)

### Bug Fixes

- **deps:** bump zod from 3.20.2 to 3.20.6 ([#843](https://github.com/Tada5hi/authup/issues/843)) ([b94e056](https://github.com/Tada5hi/authup/commit/b94e056c8d4fe100845bb446019da381a61322e5))

## [0.15.1](https://github.com/Tada5hi/authup/compare/v0.15.0...v0.15.1) (2023-02-08)

**Note:** Version bump only for package authup

# [0.15.0](https://github.com/Tada5hi/authup/compare/v0.14.1...v0.15.0) (2023-02-07)

**Note:** Version bump only for package authup

## [0.14.1](https://github.com/Tada5hi/authup/compare/v0.14.0...v0.14.1) (2023-01-30)

### Bug Fixes

- **server:** bump locter dependency ([d0d0ad2](https://github.com/Tada5hi/authup/commit/d0d0ad2ea29c7d6ab0a64beb37835f4df40afde5))

# [0.14.0](https://github.com/Tada5hi/authup/compare/v0.13.0...v0.14.0) (2023-01-29)

**Note:** Version bump only for package authup

# [0.13.0](https://github.com/Tada5hi/authup/compare/v0.12.1...v0.13.0) (2023-01-28)

**Note:** Version bump only for package authup

## [0.12.1](https://github.com/Tada5hi/authup/compare/v0.12.0...v0.12.1) (2023-01-28)

### Bug Fixes

- peer-dependency version + updated license information ([f693215](https://github.com/Tada5hi/authup/commit/f69321538afbd2923287209593cdebcedaa29637))

# [0.12.0](https://github.com/Tada5hi/authup/compare/v0.11.1...v0.12.0) (2023-01-28)

**Note:** Version bump only for package authup

## [0.11.1](https://github.com/Tada5hi/authup/compare/v0.11.0...v0.11.1) (2023-01-27)

### Bug Fixes

- **deps:** updated dependencies ([b3d221c](https://github.com/Tada5hi/authup/commit/b3d221c862c4f4dbd0ccf018566ef00796fcd591))

# [0.11.0](https://github.com/Tada5hi/authup/compare/v0.10.1...v0.11.0) (2023-01-27)

### Bug Fixes

- **deps:** bump rc9 from 2.0.0 to 2.0.1 ([#789](https://github.com/Tada5hi/authup/issues/789)) ([943df77](https://github.com/Tada5hi/authup/commit/943df77563c2d282ff1fc716179409fd41e30036))

## [0.10.1](https://github.com/Tada5hi/authup/compare/v0.10.0...v0.10.1) (2023-01-23)

**Note:** Version bump only for package authup

# [0.10.0](https://github.com/Tada5hi/authup/compare/v0.9.0...v0.10.0) (2023-01-20)

**Note:** Version bump only for package authup

# [0.9.0](https://github.com/Tada5hi/authup/compare/v0.8.0...v0.9.0) (2023-01-20)

### Bug Fixes

- **deps:** bump locter from 0.6.2 to 0.7.1 ([9e1d44b](https://github.com/Tada5hi/authup/commit/9e1d44b580826202f8e210c7e4f2e45531398b22))

# [0.8.0](https://github.com/Tada5hi/authup/compare/v0.7.0...v0.8.0) (2023-01-16)

### Bug Fixes

- **deps:** bump smob from 0.0.6 to 0.0.7 ([535685c](https://github.com/Tada5hi/authup/commit/535685cfb55e58dfa88635d1f08c0e3909d417dd))

# [0.7.0](https://github.com/Tada5hi/authup/compare/v0.6.3...v0.7.0) (2023-01-11)

### Bug Fixes

- **deps:** bump locter from 0.6.1 to 0.6.2 ([b50a892](https://github.com/Tada5hi/authup/commit/b50a892101f677a91d8661c1d74627310c8d54c6))

## [0.6.3](https://github.com/Tada5hi/authup/compare/v0.6.2...v0.6.3) (2023-01-10)

**Note:** Version bump only for package authup

## [0.6.2](https://github.com/Tada5hi/authup/compare/v0.6.1...v0.6.2) (2023-01-10)

**Note:** Version bump only for package authup

## [0.6.1](https://github.com/Tada5hi/authup/compare/v0.6.0...v0.6.1) (2023-01-08)

**Note:** Version bump only for package authup

# [0.6.0](https://github.com/Tada5hi/authup/compare/v0.5.0...v0.6.0) (2023-01-08)

**Note:** Version bump only for package authup

# [0.5.0](https://github.com/Tada5hi/authup/compare/v0.4.0...v0.5.0) (2023-01-08)

**Note:** Version bump only for package authup

# [0.4.0](https://github.com/Tada5hi/authup/compare/v0.3.1...v0.4.0) (2022-12-21)

### Bug Fixes

- **deps:** bump locter from 0.6.0 to 0.6.1 ([236bf62](https://github.com/Tada5hi/authup/commit/236bf627fc338e670671615c2a6b036811aff086))
- **deps:** bump zod from 3.19.1 to 3.20.1 ([8c7075e](https://github.com/Tada5hi/authup/commit/8c7075e27f7105f89dddf7bec2c341e146788771))
- **deps:** bump zod from 3.20.1 to 3.20.2 ([4477c61](https://github.com/Tada5hi/authup/commit/4477c6160da7a579db589e49f81c22aaca4e414c))

## [0.3.1](https://github.com/Tada5hi/authup/compare/v0.3.0...v0.3.1) (2022-12-12)

**Note:** Version bump only for package authup

# [0.3.0](https://github.com/Tada5hi/authup/compare/v0.2.2...v0.3.0) (2022-12-12)

**Note:** Version bump only for package authup

## [0.2.2](https://github.com/Tada5hi/authup/compare/v0.2.1...v0.2.2) (2022-12-09)

**Note:** Version bump only for package authup

## [0.2.1](https://github.com/Tada5hi/authup/compare/v0.2.0...v0.2.1) (2022-12-09)

**Note:** Version bump only for package authup

# [0.2.0](https://github.com/Tada5hi/authup/compare/v0.1.6...v0.2.0) (2022-12-09)

**Note:** Version bump only for package authup

## [0.1.6](https://github.com/Tada5hi/authup/compare/v0.1.5...v0.1.6) (2022-12-08)

### Bug Fixes

- **authup:** better process output parsing ([edc3ca4](https://github.com/Tada5hi/authup/commit/edc3ca471821d2ef7f122e8cdc86452364d56a69))

## [0.1.5](https://github.com/Tada5hi/authup/compare/v0.1.4...v0.1.5) (2022-12-08)

### Bug Fixes

- **ui:** make output file executable ([ba21fad](https://github.com/Tada5hi/authup/commit/ba21fadd4ff062091283ca5ff632bb5279f1655b))

## [0.1.4](https://github.com/Tada5hi/authup/compare/v0.1.3...v0.1.4) (2022-12-08)

### Bug Fixes

- use package-name for npx execution ([401dd26](https://github.com/Tada5hi/authup/commit/401dd267ea556ba86c126ffb3ba4a16388c04475))

## [0.1.3](https://github.com/Tada5hi/authup/compare/v0.1.2...v0.1.3) (2022-12-08)

### Bug Fixes

- **authup:** reading config for ui & server ([605d8ee](https://github.com/Tada5hi/authup/commit/605d8eecc70a63ff2ad0a5267aaef56525c98759))

## [0.1.2](https://github.com/Tada5hi/authup/compare/v0.1.1...v0.1.2) (2022-12-08)

### Bug Fixes

- **server:** add shebang to cli entrypoint ([f77eb85](https://github.com/Tada5hi/authup/commit/f77eb85a55d4becdcd996a634a4fbcc463b2cba4))

## [0.1.1](https://github.com/Tada5hi/authup/compare/v0.1.0...v0.1.1) (2022-12-08)

### Bug Fixes

- **authup:** use module path only as fallback for execution ([e0ddcb0](https://github.com/Tada5hi/authup/commit/e0ddcb09c04a9b5c6a4e12c95a618d527fbc4a30))

# 0.1.0 (2022-12-08)

### Features

- add global cli & enhanced config handling ([95a1549](https://github.com/Tada5hi/authup/commit/95a1549c70ed18e9bc58e2f4fb5734712ab20a35))
- better config handling ([b1582b7](https://github.com/Tada5hi/authup/commit/b1582b798174c2c44e06271f3250db637a159bfd))
- prepare global cli ([ed4539c](https://github.com/Tada5hi/authup/commit/ed4539c0b736f8b522e7a1af716ff6e3ab2d8200))
