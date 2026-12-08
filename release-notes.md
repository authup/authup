:robot: I have created a release *beep* *boop*
---


<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

* custom user attributes are no longer merged into the user record; read them with fields=+attributes. locale and colorMode are written through the user, not as /user-attributes rows.
* **client-web-kit:** syncTranslatorLocaleFromManager is removed from @authup/client-web-kit. Call syncLocale(app, { match: matchLocale }) from @ilingo/vuecs instead.

### Features

* **client-web-kit:** adopt new vuecs and ilingo locale and pagination features ([#3938](https://github.com/authup/authup/issues/3938)) ([58990a5](https://github.com/authup/authup/commit/58990a563be0a0a8c3859b7e6ede82019f42ab4c))
* clientMatch policy and client_admin role ([#3913](https://github.com/authup/authup/issues/3913)) ([29b08be](https://github.com/authup/authup/commit/29b08be9bfc970248dab41ae6f376bd3f13a689f))
* custom user and role attributes under attributes ([#4016](https://github.com/authup/authup/issues/4016)) ([739c6f0](https://github.com/authup/authup/commit/739c6f0c45dd076c2fe706ee0b912118c0f754fa))
* **server-core:** identity-provider and policy settings on the attribute store ([#4035](https://github.com/authup/authup/issues/4035)) ([98ee28d](https://github.com/authup/authup/commit/98ee28d2150636d3447d913eaf597651d9b71934))
* store attribute values with their type ([#4015](https://github.com/authup/authup/issues/4015)) ([f8bd0f9](https://github.com/authup/authup/commit/f8bd0f9ab62219eda04a36818a1ed2e8a3672f2e))


### Bug Fixes

* run dev from source and follow the color mode in native controls ([#3952](https://github.com/authup/authup/issues/3952)) ([8af549b](https://github.com/authup/authup/commit/8af549b606f23a54b3f22964343af72baf6c6bc3))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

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
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

* custom user attributes are no longer merged into the user record; read them with fields=+attributes. locale and colorMode are written through the user, not as /user-attributes rows.
* **client-web-kit:** @authup/client-web-kit no longer exports useTranslator. Import useTranslate from @ilingo/vue instead. It honors ctx.locale instead of always forcing the active locale, and a missing key or an empty-string translation resolves to the namespaced key (namespace.key) instead of ctx.key or an empty string.
* **client-web-components:** AJunctionAssignDialog is no longer exported; the assign dialog of AJunctionAssignments comes from @vuecs/assignments, which is a new peer dependency together with @vuecs/table-card. A host translates its labels by spreading buildAssignmentDefaults() into the defaults of app.use(vuecs, ...).
* **client-web-components:** the per-junction assignment components are gone from @authup/client-web-components and are not restored. Replace them as follows (`entity` is the owner record `{ id, realmId }`):
* **client-admin-console:** @authup/i18n drops the unused TranslatorTranslationCommonKey members LOCKED, NOT_LOCKED and EMAIL_NOT_VERIFIED.
* **client-admin-console:** the per-junction assignment components (AClientPermissionAssignments, AUserRoleAssignment and the rest of both families for client-permission, client-role, client-scope, permission-client, permission-policy, permission-role, permission-user, role-client, role-permission, role-user, scope-client, user-permission and user-role) are removed. Use the entity data views with a junction filter instead. AIdentityProviderRoleAssignments stays: a role mapping carries a claim condition the data views cannot edit.
* components, buildVuecsInstallOptions, the form defaults and the components option of install() are no longer exported by @authup/client-web-kit. Import them from @authup/client-web-components and register global components with its install(app, { components }). Replace @authup/client-web-kit-theme with @authup/client-web-components-theme (clientWebKitTheme is now clientWebComponentsTheme).
* **client-web-kit:** syncTranslatorLocaleFromManager is removed from @authup/client-web-kit. Call syncLocale(app, { match: matchLocale }) from @ilingo/vuecs instead.

### Features

* add a filter rail and sortable columns to the admin console ([#3939](https://github.com/authup/authup/issues/3939)) ([cbb9f23](https://github.com/authup/authup/commit/cbb9f23ea63ecc4beb163d6eb4729a4f53c104a7))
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
* **client-admin-console:** space the record view switch buttons ([43af820](https://github.com/authup/authup/commit/43af82089a998d48cb1e3f8f35970b603c0e94f8))
* **client-web-admin-kit:** never compose an empty and() filter ([#3958](https://github.com/authup/authup/issues/3958)) ([a232dd9](https://github.com/authup/authup/commit/a232dd98f06c1cbe845c3f54842371c0798964e8))
* **deps:** bump the minorandpatch group across 1 directory with 15 updates ([#3972](https://github.com/authup/authup/issues/3972)) ([47966fc](https://github.com/authup/authup/commit/47966fc1501d606164beb1e5f28d69946506fb77))


### Code Refactoring

* **client-web-components:** adopt the released vuecs components ([#3987](https://github.com/authup/authup/issues/3987)) ([2a31cd6](https://github.com/authup/authup/commit/2a31cd633929a7187108f5f090d629c3cc2fa4c2))
* **client-web-kit:** replace useTranslator with @ilingo/vue useTranslate ([#3991](https://github.com/authup/authup/issues/3991)) ([db81b61](https://github.com/authup/authup/commit/db81b61f4c1fbc76f775eb9c2294493ce2da3db2))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/access bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/client-web-components bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/client-web-components-theme bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/client-web-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/client-web-theme bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-http-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/errors bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/i18n bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/specs bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

* custom user attributes are no longer merged into the user record; read them with fields=+attributes. locale and colorMode are written through the user, not as /user-attributes rows.
* **client-web-components:** AJunctionAssignDialog is no longer exported; the assign dialog of AJunctionAssignments comes from @vuecs/assignments, which is a new peer dependency together with @vuecs/table-card. A host translates its labels by spreading buildAssignmentDefaults() into the defaults of app.use(vuecs, ...).
* components, buildVuecsInstallOptions, the form defaults and the components option of install() are no longer exported by @authup/client-web-kit. Import them from @authup/client-web-components and register global components with its install(app, { components }). Replace @authup/client-web-kit-theme with @authup/client-web-components-theme (clientWebKitTheme is now clientWebComponentsTheme).
* **client-web-kit:** syncTranslatorLocaleFromManager is removed from @authup/client-web-kit. Call syncLocale(app, { match: matchLocale }) from @ilingo/vuecs instead.

### Features

* **client-admin-console:** adopt vuecs features and rework header and navigation ([#3995](https://github.com/authup/authup/issues/3995)) ([1b530ef](https://github.com/authup/authup/commit/1b530ef0c2c6e1d301a5c8f208af5f957a6f2693))
* **client-web-admin-kit:** embeddable entity data views on @vuecs/filters ([#3951](https://github.com/authup/authup/issues/3951)) ([34ad662](https://github.com/authup/authup/commit/34ad6629e40f5109bce8c85904a59fdd9e9d8f03))
* **client-web-kit:** adopt @vuecs/data 1.0, translated toast labels and a pagination landmark ([#3953](https://github.com/authup/authup/issues/3953)) ([f4b9895](https://github.com/authup/authup/commit/f4b9895f2358342fe32fb649db4d3eed2f93caae)), closes [#3955](https://github.com/authup/authup/issues/3955)
* **client-web-kit:** adopt new vuecs and ilingo locale and pagination features ([#3938](https://github.com/authup/authup/issues/3938)) ([58990a5](https://github.com/authup/authup/commit/58990a563be0a0a8c3859b7e6ede82019f42ab4c))
* per-realm workflow settings ([#4020](https://github.com/authup/authup/issues/4020)) ([4f0bf16](https://github.com/authup/authup/commit/4f0bf160c5ca3a5a7c97bb5aa70753972c8087a4))
* rapiq filter syntax and url page state in data views, bump vuecs ([#4010](https://github.com/authup/authup/issues/4010)) ([e74e0bb](https://github.com/authup/authup/commit/e74e0bbaeb5d3178de495b486a87d9f7100e14cb))
* realm-aware device page and attribute and preference forms ([#4036](https://github.com/authup/authup/issues/4036)) ([14f7c8e](https://github.com/authup/authup/commit/14f7c8e3f00e63eb98e412106fc8e6cf64b80384))
* serve a landing page to browsers at GET / ([#4006](https://github.com/authup/authup/issues/4006)) ([57a86b9](https://github.com/authup/authup/commit/57a86b95eae89efe7cb61cdad24fd8598d841744))
* serve the deployment status at /.well-known/authup-configuration ([#4007](https://github.com/authup/authup/issues/4007)) ([41c5997](https://github.com/authup/authup/commit/41c5997d19ba0bf5d8d11dd367344cf557f33c8e))
* split the components out of client-web-kit into client-web-components ([#3960](https://github.com/authup/authup/issues/3960)) ([2d439d3](https://github.com/authup/authup/commit/2d439d394c2afcc3497694fe17114d93e3f1c372))


### Bug Fixes

* adopt vuecs, vite and hapic features ([#4043](https://github.com/authup/authup/issues/4043)) ([e73c5f5](https://github.com/authup/authup/commit/e73c5f5460caeca8761262ab4e636e9466e46e33)), closes [#4001](https://github.com/authup/authup/issues/4001)
* **deps:** bump the minorandpatch group across 1 directory with 15 updates ([#3972](https://github.com/authup/authup/issues/3972)) ([47966fc](https://github.com/authup/authup/commit/47966fc1501d606164beb1e5f28d69946506fb77))


### Code Refactoring

* **client-web-components:** adopt the released vuecs components ([#3987](https://github.com/authup/authup/issues/3987)) ([2a31cd6](https://github.com/authup/authup/commit/2a31cd633929a7187108f5f090d629c3cc2fa4c2))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
  * devDependencies
    * @authup/client-web-components bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/client-web-components-theme bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/client-web-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/client-web-theme bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/i18n bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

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
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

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
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

* custom user attributes are no longer merged into the user record; read them with fields=+attributes. locale and colorMode are written through the user, not as /user-attributes rows.
* custom user attributes are no longer merged into the user record; read them with fields=+attributes. locale and colorMode are written through the user, not as /user-attributes rows.
* **client-web-kit:** @authup/client-web-kit no longer exports useTranslator. Import useTranslate from @ilingo/vue instead. It honors ctx.locale instead of always forcing the active locale, and a missing key or an empty-string translation resolves to the namespaced key (namespace.key) instead of ctx.key or an empty string.
* **client-web-components:** AJunctionAssignDialog is no longer exported; the assign dialog of AJunctionAssignments comes from @vuecs/assignments, which is a new peer dependency together with @vuecs/table-card. A host translates its labels by spreading buildAssignmentDefaults() into the defaults of app.use(vuecs, ...).
* **client-admin-console:** @authup/i18n drops the unused TranslatorTranslationCommonKey members LOCKED, NOT_LOCKED and EMAIL_NOT_VERIFIED.
* **client-admin-console:** the per-junction assignment components (AClientPermissionAssignments, AUserRoleAssignment and the rest of both families for client-permission, client-role, client-scope, permission-client, permission-policy, permission-role, permission-user, role-client, role-permission, role-user, scope-client, user-permission and user-role) are removed. Use the entity data views with a junction filter instead. AIdentityProviderRoleAssignments stays: a role mapping carries a claim condition the data views cannot edit.
* components, buildVuecsInstallOptions, the form defaults and the components option of install() are no longer exported by @authup/client-web-kit. Import them from @authup/client-web-components and register global components with its install(app, { components }). Replace @authup/client-web-kit-theme with @authup/client-web-components-theme (clientWebKitTheme is now clientWebComponentsTheme).
* **client-web-kit:** syncTranslatorLocaleFromManager is removed from @authup/client-web-kit. Call syncLocale(app, { match: matchLocale }) from @ilingo/vuecs instead.

### Features

* bump dependencies and adopt their new features ([#3914](https://github.com/authup/authup/issues/3914)) ([aaf787b](https://github.com/authup/authup/commit/aaf787b98e6409c8f3e68e54a051d37f3093f551))
* **client-admin-console:** check permissions and section the record overviews ([#3962](https://github.com/authup/authup/issues/3962)) ([33448df](https://github.com/authup/authup/commit/33448dfc3fc199954a538a08428db6f5981d1580))
* **client-admin-console:** group record pages into overview, access, security and activity ([#3945](https://github.com/authup/authup/issues/3945)) ([489eac4](https://github.com/authup/authup/commit/489eac42217fdc7bc19a598a02f678a25d411fff))
* **client-admin-console:** live URL generator, cross-realm performer filter, permission check data ([#3971](https://github.com/authup/authup/issues/3971)) ([9cb5081](https://github.com/authup/authup/commit/9cb50818440bb182fc50a79a9fe60d6b1c2490a5))
* **client-web-admin-kit:** embeddable entity data views on @vuecs/filters ([#3951](https://github.com/authup/authup/issues/3951)) ([34ad662](https://github.com/authup/authup/commit/34ad6629e40f5109bce8c85904a59fdd9e9d8f03))
* **client-web-kit:** adopt @vuecs/data 1.0, translated toast labels and a pagination landmark ([#3953](https://github.com/authup/authup/issues/3953)) ([f4b9895](https://github.com/authup/authup/commit/f4b9895f2358342fe32fb649db4d3eed2f93caae)), closes [#3955](https://github.com/authup/authup/issues/3955)
* **client-web-kit:** adopt new vuecs and ilingo locale and pagination features ([#3938](https://github.com/authup/authup/issues/3938)) ([58990a5](https://github.com/authup/authup/commit/58990a563be0a0a8c3859b7e6ede82019f42ab4c))
* clientMatch policy and client_admin role ([#3913](https://github.com/authup/authup/issues/3913)) ([29b08be](https://github.com/authup/authup/commit/29b08be9bfc970248dab41ae6f376bd3f13a689f))
* **core-kit:** give client and identity-provider validation failures their own codes ([#3994](https://github.com/authup/authup/issues/3994)) ([0ec9ee5](https://github.com/authup/authup/commit/0ec9ee5f83b3ea1695fcaa9c86d8e9f6a1b5cbbe)), closes [#3948](https://github.com/authup/authup/issues/3948)
* custom user and role attributes under attributes ([#4016](https://github.com/authup/authup/issues/4016)) ([739c6f0](https://github.com/authup/authup/commit/739c6f0c45dd076c2fe706ee0b912118c0f754fa))
* per-realm workflow settings ([#4020](https://github.com/authup/authup/issues/4020)) ([4f0bf16](https://github.com/authup/authup/commit/4f0bf160c5ca3a5a7c97bb5aa70753972c8087a4))
* rapiq filter syntax and url page state in data views, bump vuecs ([#4010](https://github.com/authup/authup/issues/4010)) ([e74e0bb](https://github.com/authup/authup/commit/e74e0bbaeb5d3178de495b486a87d9f7100e14cb))
* realm-aware device page and attribute and preference forms ([#4036](https://github.com/authup/authup/issues/4036)) ([14f7c8e](https://github.com/authup/authup/commit/14f7c8e3f00e63eb98e412106fc8e6cf64b80384))
* split the components out of client-web-kit into client-web-components ([#3960](https://github.com/authup/authup/issues/3960)) ([2d439d3](https://github.com/authup/authup/commit/2d439d394c2afcc3497694fe17114d93e3f1c372))
* store attribute values with their type ([#4015](https://github.com/authup/authup/issues/4015)) ([f8bd0f9](https://github.com/authup/authup/commit/f8bd0f9ab62219eda04a36818a1ed2e8a3672f2e))


### Bug Fixes

* adopt vuecs, vite and hapic features ([#4043](https://github.com/authup/authup/issues/4043)) ([e73c5f5](https://github.com/authup/authup/commit/e73c5f5460caeca8761262ab4e636e9466e46e33)), closes [#4001](https://github.com/authup/authup/issues/4001)
* beta.78 review follow-ups (policy options, legacy attributes, refresh queue, versions) ([#4046](https://github.com/authup/authup/issues/4046)) ([01c08b9](https://github.com/authup/authup/commit/01c08b927d86925e7e84dad56a785423ec28a092))
* **client-web-kit:** never refresh from the authentication hook during a server render ([#3926](https://github.com/authup/authup/issues/3926)) ([92966c4](https://github.com/authup/authup/commit/92966c4755cbb6cba1277136c3fd6e047e566d5e))
* **deps:** bump the minorandpatch group across 1 directory with 15 updates ([#3972](https://github.com/authup/authup/issues/3972)) ([47966fc](https://github.com/authup/authup/commit/47966fc1501d606164beb1e5f28d69946506fb77))
* never refresh a token twice across server renders and tabs ([#3927](https://github.com/authup/authup/issues/3927)) ([589ac82](https://github.com/authup/authup/commit/589ac82096e333580478aef977f70f6fde47cb1a))
* **specs:** make OAuth2TokenGrantResponse.expires_in optional ([#3993](https://github.com/authup/authup/issues/3993)) ([13fbff3](https://github.com/authup/authup/commit/13fbff37ff5c8fbb9a648855980f262f32ec420c)), closes [#3988](https://github.com/authup/authup/issues/3988)


### Code Refactoring

* **client-web-components:** adopt the released vuecs components ([#3987](https://github.com/authup/authup/issues/3987)) ([2a31cd6](https://github.com/authup/authup/commit/2a31cd633929a7187108f5f090d629c3cc2fa4c2))
* **client-web-kit:** replace useTranslator with @ilingo/vue useTranslate ([#3991](https://github.com/authup/authup/issues/3991)) ([db81b61](https://github.com/authup/authup/commit/db81b61f4c1fbc76f775eb9c2294493ce2da3db2))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-http-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-realtime-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/errors bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/i18n bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/specs bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

* components, buildVuecsInstallOptions, the form defaults and the components option of install() are no longer exported by @authup/client-web-kit. Import them from @authup/client-web-components and register global components with its install(app, { components }). Replace @authup/client-web-kit-theme with @authup/client-web-components-theme (clientWebKitTheme is now clientWebComponentsTheme).

### Features

* adopt routup, hapic, nuxt and vuecs features ([#3933](https://github.com/authup/authup/issues/3933)) ([35bfa2e](https://github.com/authup/authup/commit/35bfa2e5d4493ecfb74d32e1b84e84c0e349cb27))
* bump dependencies and adopt their new features ([#3914](https://github.com/authup/authup/issues/3914)) ([aaf787b](https://github.com/authup/authup/commit/aaf787b98e6409c8f3e68e54a051d37f3093f551))
* split the components out of client-web-kit into client-web-components ([#3960](https://github.com/authup/authup/issues/3960)) ([2d439d3](https://github.com/authup/authup/commit/2d439d394c2afcc3497694fe17114d93e3f1c372))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 15 updates ([#3972](https://github.com/authup/authup/issues/3972)) ([47966fc](https://github.com/authup/authup/commit/47966fc1501d606164beb1e5f28d69946506fb77))
* never refresh a token twice across server renders and tabs ([#3927](https://github.com/authup/authup/issues/3927)) ([589ac82](https://github.com/authup/authup/commit/589ac82096e333580478aef977f70f6fde47cb1a))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/client-web-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-http-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

* **client-web-components:** AJunctionAssignDialog is no longer exported; the assign dialog of AJunctionAssignments comes from @vuecs/assignments, which is a new peer dependency together with @vuecs/table-card. A host translates its labels by spreading buildAssignmentDefaults() into the defaults of app.use(vuecs, ...).
* components, buildVuecsInstallOptions, the form defaults and the components option of install() are no longer exported by @authup/client-web-kit. Import them from @authup/client-web-components and register global components with its install(app, { components }). Replace @authup/client-web-kit-theme with @authup/client-web-components-theme (clientWebKitTheme is now clientWebComponentsTheme).
* **client-web-kit:** syncTranslatorLocaleFromManager is removed from @authup/client-web-kit. Call syncLocale(app, { match: matchLocale }) from @ilingo/vuecs instead.

### Features

* add a filter rail and sortable columns to the admin console ([#3939](https://github.com/authup/authup/issues/3939)) ([cbb9f23](https://github.com/authup/authup/commit/cbb9f23ea63ecc4beb163d6eb4729a4f53c104a7))
* **client-admin-console:** adopt vuecs features and rework header and navigation ([#3995](https://github.com/authup/authup/issues/3995)) ([1b530ef](https://github.com/authup/authup/commit/1b530ef0c2c6e1d301a5c8f208af5f957a6f2693))
* **client-web-admin-kit:** embeddable entity data views on @vuecs/filters ([#3951](https://github.com/authup/authup/issues/3951)) ([34ad662](https://github.com/authup/authup/commit/34ad6629e40f5109bce8c85904a59fdd9e9d8f03))
* **client-web-components:** realm switcher at the top of the admin sidebar ([#3998](https://github.com/authup/authup/issues/3998)) ([0d1893a](https://github.com/authup/authup/commit/0d1893a1531fa02404b605f8eb2fa1db37010cb7))
* **client-web-kit:** adopt @vuecs/data 1.0, translated toast labels and a pagination landmark ([#3953](https://github.com/authup/authup/issues/3953)) ([f4b9895](https://github.com/authup/authup/commit/f4b9895f2358342fe32fb649db4d3eed2f93caae)), closes [#3955](https://github.com/authup/authup/issues/3955)
* **client-web-kit:** adopt new vuecs and ilingo locale and pagination features ([#3938](https://github.com/authup/authup/issues/3938)) ([58990a5](https://github.com/authup/authup/commit/58990a563be0a0a8c3859b7e6ede82019f42ab4c))
* rapiq filter syntax and url page state in data views, bump vuecs ([#4010](https://github.com/authup/authup/issues/4010)) ([e74e0bb](https://github.com/authup/authup/commit/e74e0bbaeb5d3178de495b486a87d9f7100e14cb))
* split the components out of client-web-kit into client-web-components ([#3960](https://github.com/authup/authup/issues/3960)) ([2d439d3](https://github.com/authup/authup/commit/2d439d394c2afcc3497694fe17114d93e3f1c372))


### Bug Fixes

* adopt vuecs, vite and hapic features ([#4043](https://github.com/authup/authup/issues/4043)) ([e73c5f5](https://github.com/authup/authup/commit/e73c5f5460caeca8761262ab4e636e9466e46e33)), closes [#4001](https://github.com/authup/authup/issues/4001)
* **client-web-theme:** paint stat cards on the elevated surface ([#3997](https://github.com/authup/authup/issues/3997)) ([88cfaee](https://github.com/authup/authup/commit/88cfaee6e4175f1726f926dc49cf744ba6c2bad1))


### Code Refactoring

* **client-web-components:** adopt the released vuecs components ([#3987](https://github.com/authup/authup/issues/3987)) ([2a31cd6](https://github.com/authup/authup/commit/2a31cd633929a7187108f5f090d629c3cc2fa4c2))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web-components-theme bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

* custom user attributes are no longer merged into the user record; read them with fields=+attributes. locale and colorMode are written through the user, not as /user-attributes rows.
* custom user attributes are no longer merged into the user record; read them with fields=+attributes. locale and colorMode are written through the user, not as /user-attributes rows.

### Features

* adopt routup, hapic, nuxt and vuecs features ([#3933](https://github.com/authup/authup/issues/3933)) ([35bfa2e](https://github.com/authup/authup/commit/35bfa2e5d4493ecfb74d32e1b84e84c0e349cb27))
* bump dependencies and adopt their new features ([#3914](https://github.com/authup/authup/issues/3914)) ([aaf787b](https://github.com/authup/authup/commit/aaf787b98e6409c8f3e68e54a051d37f3093f551))
* **core-http-kit:** realm for createClientTokenCreator ([#3912](https://github.com/authup/authup/issues/3912)) ([cafe55f](https://github.com/authup/authup/commit/cafe55ffd380df90f91ac1234d9a96a60f9b1d72)), closes [#3908](https://github.com/authup/authup/issues/3908)
* custom user and role attributes under attributes ([#4016](https://github.com/authup/authup/issues/4016)) ([739c6f0](https://github.com/authup/authup/commit/739c6f0c45dd076c2fe706ee0b912118c0f754fa))
* entity change feed for durable delivery of domain events ([#3919](https://github.com/authup/authup/issues/3919)) ([287ec70](https://github.com/authup/authup/commit/287ec70c3757e99a9d061f0ab10fb8a889ba4ba0))
* per-realm workflow settings ([#4020](https://github.com/authup/authup/issues/4020)) ([4f0bf16](https://github.com/authup/authup/commit/4f0bf160c5ca3a5a7c97bb5aa70753972c8087a4))
* serve the deployment status at /.well-known/authup-configuration ([#4007](https://github.com/authup/authup/issues/4007)) ([41c5997](https://github.com/authup/authup/commit/41c5997d19ba0bf5d8d11dd367344cf557f33c8e))
* **server-core:** identity-provider and policy settings on the attribute store ([#4035](https://github.com/authup/authup/issues/4035)) ([98ee28d](https://github.com/authup/authup/commit/98ee28d2150636d3447d913eaf597651d9b71934))
* store attribute values with their type ([#4015](https://github.com/authup/authup/issues/4015)) ([f8bd0f9](https://github.com/authup/authup/commit/f8bd0f9ab62219eda04a36818a1ed2e8a3672f2e))


### Bug Fixes

* adopt vuecs, vite and hapic features ([#4043](https://github.com/authup/authup/issues/4043)) ([e73c5f5](https://github.com/authup/authup/commit/e73c5f5460caeca8761262ab4e636e9466e46e33)), closes [#4001](https://github.com/authup/authup/issues/4001)
* **client-web-kit:** never refresh from the authentication hook during a server render ([#3926](https://github.com/authup/authup/issues/3926)) ([92966c4](https://github.com/authup/authup/commit/92966c4755cbb6cba1277136c3fd6e047e566d5e))
* run dev from source and follow the color mode in native controls ([#3952](https://github.com/authup/authup/issues/3952)) ([8af549b](https://github.com/authup/authup/commit/8af549b606f23a54b3f22964343af72baf6c6bc3))
* **specs:** make OAuth2TokenGrantResponse.expires_in optional ([#3993](https://github.com/authup/authup/issues/3993)) ([13fbff3](https://github.com/authup/authup/commit/13fbff37ff5c8fbb9a648855980f262f32ec420c)), closes [#3988](https://github.com/authup/authup/issues/3988)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/specs bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

* custom user attributes are no longer merged into the user record; read them with fields=+attributes. locale and colorMode are written through the user, not as /user-attributes rows.
* custom user attributes are no longer merged into the user record; read them with fields=+attributes. locale and colorMode are written through the user, not as /user-attributes rows.
* **client-web-kit:** syncTranslatorLocaleFromManager is removed from @authup/client-web-kit. Call syncLocale(app, { match: matchLocale }) from @ilingo/vuecs instead.

### Features

* **client-web-kit:** adopt new vuecs and ilingo locale and pagination features ([#3938](https://github.com/authup/authup/issues/3938)) ([58990a5](https://github.com/authup/authup/commit/58990a563be0a0a8c3859b7e6ede82019f42ab4c))
* clientMatch policy and client_admin role ([#3913](https://github.com/authup/authup/issues/3913)) ([29b08be](https://github.com/authup/authup/commit/29b08be9bfc970248dab41ae6f376bd3f13a689f))
* **core-kit:** give client and identity-provider validation failures their own codes ([#3994](https://github.com/authup/authup/issues/3994)) ([0ec9ee5](https://github.com/authup/authup/commit/0ec9ee5f83b3ea1695fcaa9c86d8e9f6a1b5cbbe)), closes [#3948](https://github.com/authup/authup/issues/3948)
* custom user and role attributes under attributes ([#4016](https://github.com/authup/authup/issues/4016)) ([739c6f0](https://github.com/authup/authup/commit/739c6f0c45dd076c2fe706ee0b912118c0f754fa))
* per-realm workflow settings ([#4020](https://github.com/authup/authup/issues/4020)) ([4f0bf16](https://github.com/authup/authup/commit/4f0bf160c5ca3a5a7c97bb5aa70753972c8087a4))
* **server-core:** find audit events by every entity they touch ([#3944](https://github.com/authup/authup/issues/3944)) ([ff03149](https://github.com/authup/authup/commit/ff031497ddf7aa8d35c1fcd8f183bbf0189cc080))
* **server-core:** identity-provider and policy settings on the attribute store ([#4035](https://github.com/authup/authup/issues/4035)) ([98ee28d](https://github.com/authup/authup/commit/98ee28d2150636d3447d913eaf597651d9b71934))
* store attribute values as text and filter them through a value hash ([#4039](https://github.com/authup/authup/issues/4039)) ([281ff9b](https://github.com/authup/authup/commit/281ff9ba98aa2e8015e7e28208442b894fa46466))
* store attribute values with their type ([#4015](https://github.com/authup/authup/issues/4015)) ([f8bd0f9](https://github.com/authup/authup/commit/f8bd0f9ab62219eda04a36818a1ed2e8a3672f2e))


### Bug Fixes

* beta.78 review follow-ups (policy options, legacy attributes, refresh queue, versions) ([#4046](https://github.com/authup/authup/issues/4046)) ([01c08b9](https://github.com/authup/authup/commit/01c08b927d86925e7e84dad56a785423ec28a092))
* run dev from source and follow the color mode in native controls ([#3952](https://github.com/authup/authup/issues/3952)) ([8af549b](https://github.com/authup/authup/commit/8af549b606f23a54b3f22964343af72baf6c6bc3))
* **server-core:** give event references an id primary key ([#3950](https://github.com/authup/authup/issues/3950)) ([9220496](https://github.com/authup/authup/commit/9220496ab5b36d07ad4756df2470dd7a9e71a2f8))
* **server-core:** validate partial identity-provider updates and adopt rapiq 2.8.1 features ([#4042](https://github.com/authup/authup/issues/4042)) ([05e8a01](https://github.com/authup/authup/commit/05e8a01e837cddd55c44a0a0a0a25d1622befc86))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/specs bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### Bug Fixes

* run dev from source and follow the color mode in native controls ([#3952](https://github.com/authup/authup/issues/3952)) ([8af549b](https://github.com/authup/authup/commit/8af549b606f23a54b3f22964343af72baf6c6bc3))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### Features

* adopt routup body media types, upsert responses and route coverage ([#3920](https://github.com/authup/authup/issues/3920)) ([64cc972](https://github.com/authup/authup/commit/64cc972fd306a55effbf2b17051fdf981d27fc3b))


### Bug Fixes

* run dev from source and follow the color mode in native controls ([#3952](https://github.com/authup/authup/issues/3952)) ([8af549b](https://github.com/authup/authup/commit/8af549b606f23a54b3f22964343af72baf6c6bc3))
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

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
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### Features

* entity change feed for durable delivery of domain events ([#3919](https://github.com/authup/authup/issues/3919)) ([287ec70](https://github.com/authup/authup/commit/287ec70c3757e99a9d061f0ab10fb8a889ba4ba0))


### Bug Fixes

* run dev from source and follow the color mode in native controls ([#3952](https://github.com/authup/authup/issues/3952)) ([8af549b](https://github.com/authup/authup/commit/8af549b606f23a54b3f22964343af72baf6c6bc3))
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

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
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### Features

* adopt routup body media types, upsert responses and route coverage ([#3920](https://github.com/authup/authup/issues/3920)) ([64cc972](https://github.com/authup/authup/commit/64cc972fd306a55effbf2b17051fdf981d27fc3b))
* bump dependencies and adopt their new features ([#3914](https://github.com/authup/authup/issues/3914)) ([aaf787b](https://github.com/authup/authup/commit/aaf787b98e6409c8f3e68e54a051d37f3093f551))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 15 updates ([#3972](https://github.com/authup/authup/issues/3972)) ([47966fc](https://github.com/authup/authup/commit/47966fc1501d606164beb1e5f28d69946506fb77))
* run dev from source and follow the color mode in native controls ([#3952](https://github.com/authup/authup/issues/3952)) ([8af549b](https://github.com/authup/authup/commit/8af549b606f23a54b3f22964343af72baf6c6bc3))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-account-console bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-config bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-config-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-console-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### Features

* bump dependencies and adopt their new features ([#3914](https://github.com/authup/authup/issues/3914)) ([aaf787b](https://github.com/authup/authup/commit/aaf787b98e6409c8f3e68e54a051d37f3093f551))


### Bug Fixes

* **specs:** make OAuth2TokenGrantResponse.expires_in optional ([#3993](https://github.com/authup/authup/issues/3993)) ([13fbff3](https://github.com/authup/authup/commit/13fbff37ff5c8fbb9a648855980f262f32ec420c)), closes [#3988](https://github.com/authup/authup/issues/3988)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/errors bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/specs bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
  * devDependencies
    * @authup/server-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### Bug Fixes

* beta.78 review follow-ups (policy options, legacy attributes, refresh queue, versions) ([#4046](https://github.com/authup/authup/issues/4046)) ([01c08b9](https://github.com/authup/authup/commit/01c08b927d86925e7e84dad56a785423ec28a092))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/server-adapter-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### Features

* bump dependencies and adopt their new features ([#3914](https://github.com/authup/authup/issues/3914)) ([aaf787b](https://github.com/authup/authup/commit/aaf787b98e6409c8f3e68e54a051d37f3093f551))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/server-adapter-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### Bug Fixes

* beta.78 review follow-ups (policy options, legacy attributes, refresh queue, versions) ([#4046](https://github.com/authup/authup/issues/4046)) ([01c08b9](https://github.com/authup/authup/commit/01c08b927d86925e7e84dad56a785423ec28a092))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/server-adapter-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### Bug Fixes

* beta.78 review follow-ups (policy options, legacy attributes, refresh queue, versions) ([#4046](https://github.com/authup/authup/issues/4046)) ([01c08b9](https://github.com/authup/authup/commit/01c08b927d86925e7e84dad56a785423ec28a092))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/server-adapter-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
  * devDependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/errors bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/specs bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### Features

* adopt routup body media types, upsert responses and route coverage ([#3920](https://github.com/authup/authup/issues/3920)) ([64cc972](https://github.com/authup/authup/commit/64cc972fd306a55effbf2b17051fdf981d27fc3b))
* bump dependencies and adopt their new features ([#3914](https://github.com/authup/authup/issues/3914)) ([aaf787b](https://github.com/authup/authup/commit/aaf787b98e6409c8f3e68e54a051d37f3093f551))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 15 updates ([#3972](https://github.com/authup/authup/issues/3972)) ([47966fc](https://github.com/authup/authup/commit/47966fc1501d606164beb1e5f28d69946506fb77))
* run dev from source and follow the color mode in native controls ([#3952](https://github.com/authup/authup/issues/3952)) ([8af549b](https://github.com/authup/authup/commit/8af549b606f23a54b3f22964343af72baf6c6bc3))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-admin-console bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-config bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-config-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-console-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

* custom user attributes are no longer merged into the user record; read them with fields=+attributes. locale and colorMode are written through the user, not as /user-attributes rows.

### Features

* adopt routup body media types, upsert responses and route coverage ([#3920](https://github.com/authup/authup/issues/3920)) ([64cc972](https://github.com/authup/authup/commit/64cc972fd306a55effbf2b17051fdf981d27fc3b))
* bump dependencies and adopt their new features ([#3914](https://github.com/authup/authup/issues/3914)) ([aaf787b](https://github.com/authup/authup/commit/aaf787b98e6409c8f3e68e54a051d37f3093f551))
* per-realm workflow settings ([#4020](https://github.com/authup/authup/issues/4020)) ([4f0bf16](https://github.com/authup/authup/commit/4f0bf160c5ca3a5a7c97bb5aa70753972c8087a4))
* realm-aware device page and attribute and preference forms ([#4036](https://github.com/authup/authup/issues/4036)) ([14f7c8e](https://github.com/authup/authup/commit/14f7c8e3f00e63eb98e412106fc8e6cf64b80384))
* serve a landing page to browsers at GET / ([#4006](https://github.com/authup/authup/issues/4006)) ([57a86b9](https://github.com/authup/authup/commit/57a86b95eae89efe7cb61cdad24fd8598d841744))
* serve the deployment status at /.well-known/authup-configuration ([#4007](https://github.com/authup/authup/issues/4007)) ([41c5997](https://github.com/authup/authup/commit/41c5997d19ba0bf5d8d11dd367344cf557f33c8e))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 15 updates ([#3972](https://github.com/authup/authup/issues/3972)) ([47966fc](https://github.com/authup/authup/commit/47966fc1501d606164beb1e5f28d69946506fb77))
* run dev from source and follow the color mode in native controls ([#3952](https://github.com/authup/authup/issues/3952)) ([8af549b](https://github.com/authup/authup/commit/8af549b606f23a54b3f22964343af72baf6c6bc3))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-http-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/errors bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-config bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-config-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-console-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/specs bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### Features

* bump dependencies and adopt their new features ([#3914](https://github.com/authup/authup/issues/3914)) ([aaf787b](https://github.com/authup/authup/commit/aaf787b98e6409c8f3e68e54a051d37f3093f551))
* entity change feed for durable delivery of domain events ([#3919](https://github.com/authup/authup/issues/3919)) ([287ec70](https://github.com/authup/authup/commit/287ec70c3757e99a9d061f0ab10fb8a889ba4ba0))


### Bug Fixes

* adopt envix 2 and typeorm-extension 4.7 ([#3959](https://github.com/authup/authup/issues/3959)) ([6c43e73](https://github.com/authup/authup/commit/6c43e737759bf52c546a4fbdab13773fa3444a04))
* **deps:** bump the minorandpatch group across 1 directory with 15 updates ([#3972](https://github.com/authup/authup/issues/3972)) ([47966fc](https://github.com/authup/authup/commit/47966fc1501d606164beb1e5f28d69946506fb77))
* run dev from source and follow the color mode in native controls ([#3952](https://github.com/authup/authup/issues/3952)) ([8af549b](https://github.com/authup/authup/commit/8af549b606f23a54b3f22964343af72baf6c6bc3))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-config-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

* **client-web-kit:** syncTranslatorLocaleFromManager is removed from @authup/client-web-kit. Call syncLocale(app, { match: matchLocale }) from @ilingo/vuecs instead.

### Features

* **client-web-kit:** adopt new vuecs and ilingo locale and pagination features ([#3938](https://github.com/authup/authup/issues/3938)) ([58990a5](https://github.com/authup/authup/commit/58990a563be0a0a8c3859b7e6ede82019f42ab4c))


### Bug Fixes

* adopt envix 2 and typeorm-extension 4.7 ([#3959](https://github.com/authup/authup/issues/3959)) ([6c43e73](https://github.com/authup/authup/commit/6c43e737759bf52c546a4fbdab13773fa3444a04))
* run dev from source and follow the color mode in native controls ([#3952](https://github.com/authup/authup/issues/3952)) ([8af549b](https://github.com/authup/authup/commit/8af549b606f23a54b3f22964343af72baf6c6bc3))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

* components, buildVuecsInstallOptions, the form defaults and the components option of install() are no longer exported by @authup/client-web-kit. Import them from @authup/client-web-components and register global components with its install(app, { components }). Replace @authup/client-web-kit-theme with @authup/client-web-components-theme (clientWebKitTheme is now clientWebComponentsTheme).
* **client-web-kit:** syncTranslatorLocaleFromManager is removed from @authup/client-web-kit. Call syncLocale(app, { match: matchLocale }) from @ilingo/vuecs instead.

### Features

* adopt routup body media types, upsert responses and route coverage ([#3920](https://github.com/authup/authup/issues/3920)) ([64cc972](https://github.com/authup/authup/commit/64cc972fd306a55effbf2b17051fdf981d27fc3b))
* bump dependencies and adopt their new features ([#3914](https://github.com/authup/authup/issues/3914)) ([aaf787b](https://github.com/authup/authup/commit/aaf787b98e6409c8f3e68e54a051d37f3093f551))
* **client-web-kit:** adopt new vuecs and ilingo locale and pagination features ([#3938](https://github.com/authup/authup/issues/3938)) ([58990a5](https://github.com/authup/authup/commit/58990a563be0a0a8c3859b7e6ede82019f42ab4c))
* split the components out of client-web-kit into client-web-components ([#3960](https://github.com/authup/authup/issues/3960)) ([2d439d3](https://github.com/authup/authup/commit/2d439d394c2afcc3497694fe17114d93e3f1c372))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 15 updates ([#3972](https://github.com/authup/authup/issues/3972)) ([47966fc](https://github.com/authup/authup/commit/47966fc1501d606164beb1e5f28d69946506fb77))
* run dev from source and follow the color mode in native controls ([#3952](https://github.com/authup/authup/issues/3952)) ([8af549b](https://github.com/authup/authup/commit/8af549b606f23a54b3f22964343af72baf6c6bc3))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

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
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

* custom user attributes are no longer merged into the user record; read them with fields=+attributes. locale and colorMode are written through the user, not as /user-attributes rows.

### Features

* bump dependencies and adopt their new features ([#3914](https://github.com/authup/authup/issues/3914)) ([aaf787b](https://github.com/authup/authup/commit/aaf787b98e6409c8f3e68e54a051d37f3093f551))
* clientMatch policy and client_admin role ([#3913](https://github.com/authup/authup/issues/3913)) ([29b08be](https://github.com/authup/authup/commit/29b08be9bfc970248dab41ae6f376bd3f13a689f))
* custom user and role attributes under attributes ([#4016](https://github.com/authup/authup/issues/4016)) ([739c6f0](https://github.com/authup/authup/commit/739c6f0c45dd076c2fe706ee0b912118c0f754fa))
* store attribute values with their type ([#4015](https://github.com/authup/authup/issues/4015)) ([f8bd0f9](https://github.com/authup/authup/commit/f8bd0f9ab62219eda04a36818a1ed2e8a3672f2e))


### Bug Fixes

* run dev from source and follow the color mode in native controls ([#3952](https://github.com/authup/authup/issues/3952)) ([8af549b](https://github.com/authup/authup/commit/8af549b606f23a54b3f22964343af72baf6c6bc3))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-realtime-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/errors bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/specs bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

* custom user attributes are no longer merged into the user record; read them with fields=+attributes. locale and colorMode are written through the user, not as /user-attributes rows.

### Features

* clientMatch policy and client_admin role ([#3913](https://github.com/authup/authup/issues/3913)) ([29b08be](https://github.com/authup/authup/commit/29b08be9bfc970248dab41ae6f376bd3f13a689f))
* custom user and role attributes under attributes ([#4016](https://github.com/authup/authup/issues/4016)) ([739c6f0](https://github.com/authup/authup/commit/739c6f0c45dd076c2fe706ee0b912118c0f754fa))
* store attribute values with their type ([#4015](https://github.com/authup/authup/issues/4015)) ([f8bd0f9](https://github.com/authup/authup/commit/f8bd0f9ab62219eda04a36818a1ed2e8a3672f2e))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/core-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### Bug Fixes

* run dev from source and follow the color mode in native controls ([#3952](https://github.com/authup/authup/issues/3952)) ([8af549b](https://github.com/authup/authup/commit/8af549b606f23a54b3f22964343af72baf6c6bc3))
* **specs:** make OAuth2TokenGrantResponse.expires_in optional ([#3993](https://github.com/authup/authup/issues/3993)) ([13fbff3](https://github.com/authup/authup/commit/13fbff37ff5c8fbb9a648855980f262f32ec420c)), closes [#3988](https://github.com/authup/authup/issues/3988)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


###   BREAKING CHANGES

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
</details>

<details><summary>1.0.0-beta.78</summary>

## [1.0.0-beta.78](https://github.com/authup/authup/compare/v1.0.0-beta.77...v1.0.0-beta.78) (2026-12-08)


### Features

* bump dependencies and adopt their new features ([#3914](https://github.com/authup/authup/issues/3914)) ([aaf787b](https://github.com/authup/authup/commit/aaf787b98e6409c8f3e68e54a051d37f3093f551))


### Bug Fixes

* **deps:** bump the minorandpatch group across 1 directory with 15 updates ([#3972](https://github.com/authup/authup/issues/3972)) ([47966fc](https://github.com/authup/authup/commit/47966fc1501d606164beb1e5f28d69946506fb77))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/server-config bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
    * @authup/server-config-kit bumped from ^1.0.0-beta.77 to ^1.0.0-beta.78
</details>

---
This PR was generated with [Release Please](https://github.com/googleapis/release-please). See [documentation](https://github.com/googleapis/release-please#release-please).