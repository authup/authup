:robot: I have created a release *beep* *boop*
---


<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Features

* **access:** ask a remote policy endpoint over hapic, through the environment's proxy ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **access:** ask an AuthZEN policy decision point through a remote policy ([#4073](https://github.com/authup/authup/issues/4073)) ([093c561](https://github.com/authup/authup/commit/093c56129e5bc4b9213b87deffc5013d88bb6b3e))
* **access:** define policy types with descriptors ([5235812](https://github.com/authup/authup/commit/52358125f4e76d4cfea629d1a7e2940df98958cd))
* **access:** host the actor context and catalog cache and export isSameGrant ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))
* **access:** let a policy engine ask decision points beyond the local one ([#4075](https://github.com/authup/authup/issues/4075)) ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **access:** name the resource an attributes policy reads and check its query keys ([#4071](https://github.com/authup/authup/issues/4071)) ([f3ca875](https://github.com/authup/authup/commit/f3ca8757a41668c3a2354402afee94558c88b503))
* **authup:** print the JSON Schema of a theme manifest with authup theme schema ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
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
* **server-core:** refuse an attributes policy value its resource field type does not hold ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** register custom policy types from configured modules ([#3676](https://github.com/authup/authup/issues/3676)) ([4f53790](https://github.com/authup/authup/commit/4f53790f965b894f851ca9997d994b074ab6a322))


### Bug Fixes

* **access:** drop a grant a refetched catalog still lacks instead of refetching per request ([#4062](https://github.com/authup/authup/issues/4062)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **errors:** answer the fallback status for a code that names an inherited object member ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-adapter-kit:** refuse a bearer value that is not one token ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** address a bare policy, permission or role name to the clientless row ([#4059](https://github.com/authup/authup/issues/4059)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **server-core:** compare client ids case-insensitively in the policy tree owner check ([#4060](https://github.com/authup/authup/issues/4060)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **server-core:** count a webauthn registration the library refuses as a failed attempt ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** decide user self writes in one place and fall back to user_self_manage ([#4063](https://github.com/authup/authup/issues/4063)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **server-core:** evaluate a checked policy with its options and children ([5235812](https://github.com/authup/authup/commit/52358125f4e76d4cfea629d1a7e2940df98958cd))
* **server-core:** hold the custom attribute bound under concurrent writes ([#4031](https://github.com/authup/authup/issues/4031)) ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))
* **server-core:** keep an error no handler answered in the production access log ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** refuse custom attributes on a user self write ([#4038](https://github.com/authup/authup/issues/4038)) ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))
* **server-core:** serialize a policy update against concurrent writes ([#4047](https://github.com/authup/authup/issues/4047)) ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))


### Performance Improvements

* **server-core:** lock rows FOR NO KEY UPDATE on postgres ([#4064](https://github.com/authup/authup/issues/4064)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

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
</details>

<details><summary>1.0.0-beta.79</summary>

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
    * @authup/access bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/client-web-components bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/client-web-components-theme bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/client-web-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/client-web-theme bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-http-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/errors bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/i18n bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/specs bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Bug Fixes

* **deps:** bump the minorandpatch group and allow mysql RSA key retrieval ([#4049](https://github.com/authup/authup/issues/4049)) ([ced9ab0](https://github.com/authup/authup/commit/ced9ab0c76e76ed7202661e932c65b619b4a64db))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
  * devDependencies
    * @authup/client-web-components bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/client-web-components-theme bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/client-web-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/client-web-theme bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/i18n bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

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
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Bug Fixes

* ensure consistent version for release ([9cc084b](https://github.com/authup/authup/commit/9cc084b97606c93b9c56c3aeffe946a49063b742))


### Dependencies

* The following workspace dependencies were updated
  * peerDependencies
    * @authup/client-web-components bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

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
    * @authup/access bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-http-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-realtime-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/errors bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/i18n bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/specs bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Bug Fixes

* **deps:** bump the minorandpatch group and allow mysql RSA key retrieval ([#4049](https://github.com/authup/authup/issues/4049)) ([ced9ab0](https://github.com/authup/authup/commit/ced9ab0c76e76ed7202661e932c65b619b4a64db))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/client-web-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-http-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Bug Fixes

* ensure consistent version for release ([9cc084b](https://github.com/authup/authup/commit/9cc084b97606c93b9c56c3aeffe946a49063b742))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-web-components-theme bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Features

* **access:** ask a remote policy endpoint over hapic, through the environment's proxy ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **access:** define policy types with descriptors ([5235812](https://github.com/authup/authup/commit/52358125f4e76d4cfea629d1a7e2940df98958cd))
* **access:** let a policy engine ask decision points beyond the local one ([#4075](https://github.com/authup/authup/issues/4075)) ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **authup:** print the JSON Schema of a theme manifest with authup theme schema ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **core-http-kit:** name the owning client on a permission, role or policy read and check ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **core-realtime-kit:** let the client manager send a handshake auth object of the caller's choice ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* keep filter values as text for the typed receiver and check policy values with rapiq 2.12 ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* serve an AuthZEN evaluation endpoint for resource servers ([#4074](https://github.com/authup/authup/issues/4074)) ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **server-config-kit:** mark entries required and reject set but blank variables ([#4056](https://github.com/authup/authup/issues/4056)) ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **server-config:** read the policy endpoints from POLICY_ENDPOINTS as a JSON document ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **server-console-kit:** describe the theme manifest as a JSON Schema ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** add a policy type registry and describe policy types ([#3676](https://github.com/authup/authup/issues/3676)) ([5235812](https://github.com/authup/authup/commit/52358125f4e76d4cfea629d1a7e2940df98958cd))
* **server-core:** address the owning client of a permission, role or policy by name ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **server-core:** declare the field types of the user locale and color mode ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** let clients own policies ([#4058](https://github.com/authup/authup/issues/4058)) ([03222b6](https://github.com/authup/authup/commit/03222b65539394eba6d13f62f87afababd079ac6))
* **server-core:** refuse an attributes policy value its resource field type does not hold ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))


### Bug Fixes

* **access:** drop a grant a refetched catalog still lacks instead of refetching per request ([#4062](https://github.com/authup/authup/issues/4062)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **errors:** answer the fallback status for a code that names an inherited object member ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-adapter-kit:** refuse a bearer value that is not one token ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** address a bare policy, permission or role name to the clientless row ([#4059](https://github.com/authup/authup/issues/4059)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **server-core:** compare client ids case-insensitively in the policy tree owner check ([#4060](https://github.com/authup/authup/issues/4060)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **server-core:** count a webauthn registration the library refuses as a failed attempt ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** decide user self writes in one place and fall back to user_self_manage ([#4063](https://github.com/authup/authup/issues/4063)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **server-core:** evaluate a checked policy with its options and children ([5235812](https://github.com/authup/authup/commit/52358125f4e76d4cfea629d1a7e2940df98958cd))
* **server-core:** keep an error no handler answered in the production access log ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))


### Performance Improvements

* **server-core:** lock rows FOR NO KEY UPDATE on postgres ([#4064](https://github.com/authup/authup/issues/4064)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/specs bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Features

* **client-web-components:** add a sort chip bar to multi-sort data views ([#4070](https://github.com/authup/authup/issues/4070)) ([229bd09](https://github.com/authup/authup/commit/229bd09f3b6329f13bb3599fab75d042b3532d44))
* **server-core:** let clients own policies ([#4058](https://github.com/authup/authup/issues/4058)) ([03222b6](https://github.com/authup/authup/commit/03222b65539394eba6d13f62f87afababd079ac6))


### Bug Fixes

* **client-web-components:** hold back premature policy option issues ([#4077](https://github.com/authup/authup/issues/4077)) ([229bd09](https://github.com/authup/authup/commit/229bd09f3b6329f13bb3599fab75d042b3532d44))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/specs bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Features

* **authup:** print the JSON Schema of a theme manifest with authup theme schema ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **core-realtime-kit:** let the client manager send a handshake auth object of the caller's choice ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* keep filter values as text for the typed receiver and check policy values with rapiq 2.12 ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-console-kit:** describe the theme manifest as a JSON Schema ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** declare the field types of the user locale and color mode ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** refuse an attributes policy value its resource field type does not hold ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))


### Bug Fixes

* **errors:** answer the fallback status for a code that names an inherited object member ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-adapter-kit:** refuse a bearer value that is not one token ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** count a webauthn registration the library refuses as a failed attempt ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** keep an error no handler answered in the production access log ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Features

* **authup:** print the JSON Schema of a theme manifest with authup theme schema ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **core-realtime-kit:** let the client manager send a handshake auth object of the caller's choice ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* keep filter values as text for the typed receiver and check policy values with rapiq 2.12 ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-console-kit:** describe the theme manifest as a JSON Schema ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** declare the field types of the user locale and color mode ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** refuse an attributes policy value its resource field type does not hold ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))


### Bug Fixes

* **errors:** answer the fallback status for a code that names an inherited object member ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-adapter-kit:** refuse a bearer value that is not one token ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** count a webauthn registration the library refuses as a failed attempt ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** keep an error no handler answered in the production access log ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
</details>

<details><summary>1.0.0-beta.79</summary>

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
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Bug Fixes

* make Result type more flexible ([cd5ba7d](https://github.com/authup/authup/commit/cd5ba7d19106f9945ee3b97c2978ad1441e1717e))
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Features

* **access:** ask a remote policy endpoint over hapic, through the environment's proxy ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **access:** ask an AuthZEN policy decision point through a remote policy ([#4073](https://github.com/authup/authup/issues/4073)) ([093c561](https://github.com/authup/authup/commit/093c56129e5bc4b9213b87deffc5013d88bb6b3e))
* **access:** define policy types with descriptors ([5235812](https://github.com/authup/authup/commit/52358125f4e76d4cfea629d1a7e2940df98958cd))
* **access:** host the actor context and catalog cache and export isSameGrant ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))
* **access:** let a policy engine ask decision points beyond the local one ([#4075](https://github.com/authup/authup/issues/4075)) ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **access:** name the resource an attributes policy reads and check its query keys ([#4071](https://github.com/authup/authup/issues/4071)) ([f3ca875](https://github.com/authup/authup/commit/f3ca8757a41668c3a2354402afee94558c88b503))
* **authup:** print the JSON Schema of a theme manifest with authup theme schema ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **client-web-components:** add a sort chip bar to multi-sort data views ([#4070](https://github.com/authup/authup/issues/4070)) ([229bd09](https://github.com/authup/authup/commit/229bd09f3b6329f13bb3599fab75d042b3532d44))
* **client-web-components:** build the attributes policy query from rules ([#4080](https://github.com/authup/authup/issues/4080)) ([212e390](https://github.com/authup/authup/commit/212e390d2ca5f6bcef5484cea844b472b6a29ac3))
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
* **client-web-components:** hold back premature policy option issues ([#4077](https://github.com/authup/authup/issues/4077)) ([229bd09](https://github.com/authup/authup/commit/229bd09f3b6329f13bb3599fab75d042b3532d44))
* **client-web-components:** keep a stored attributes policy query the rules cannot show unchanged ([41962ad](https://github.com/authup/authup/commit/41962ad2f496823fd3fc141d268e695f1a0b9e65))
* **client-web-components:** validate a list entry against its current bounds ([#4093](https://github.com/authup/authup/issues/4093)) ([001099e](https://github.com/authup/authup/commit/001099e4e1d7611dec1b2bf22a4b12cfd14a3206))
* **deps:** bump the minorandpatch group and allow mysql RSA key retrieval ([#4049](https://github.com/authup/authup/issues/4049)) ([ced9ab0](https://github.com/authup/authup/commit/ced9ab0c76e76ed7202661e932c65b619b4a64db))
* **deps:** bump the minorandpatch group with 3 updates ([#4083](https://github.com/authup/authup/issues/4083)) ([fb67f68](https://github.com/authup/authup/commit/fb67f68347a9f2a8d2f66fcb2dc63b96caf42230))
* ensure consistent version for release ([9cc084b](https://github.com/authup/authup/commit/9cc084b97606c93b9c56c3aeffe946a49063b742))
* **errors:** answer the fallback status for a code that names an inherited object member ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* make Result type more flexible ([cd5ba7d](https://github.com/authup/authup/commit/cd5ba7d19106f9945ee3b97c2978ad1441e1717e))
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
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Bug Fixes

* **deps:** bump the minorandpatch group and allow mysql RSA key retrieval ([#4049](https://github.com/authup/authup/issues/4049)) ([ced9ab0](https://github.com/authup/authup/commit/ced9ab0c76e76ed7202661e932c65b619b4a64db))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-account-console bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-config bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-config-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-console-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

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
    * @authup/errors bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/specs bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
  * devDependencies
    * @authup/server-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Bug Fixes

* ensure consistent version for release ([9cc084b](https://github.com/authup/authup/commit/9cc084b97606c93b9c56c3aeffe946a49063b742))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/server-adapter-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Bug Fixes

* **deps:** bump the minorandpatch group and allow mysql RSA key retrieval ([#4049](https://github.com/authup/authup/issues/4049)) ([ced9ab0](https://github.com/authup/authup/commit/ced9ab0c76e76ed7202661e932c65b619b4a64db))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/server-adapter-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Bug Fixes

* ensure consistent version for release ([9cc084b](https://github.com/authup/authup/commit/9cc084b97606c93b9c56c3aeffe946a49063b742))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/server-adapter-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
  * devDependencies
    * @authup/errors bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Features

* **access:** host the actor context and catalog cache and export isSameGrant ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))
* **core-http-kit:** name the owning client on a permission, role or policy read and check ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **server-adapter-web:** build an actor from the token's grants and assert an identity ([#4050](https://github.com/authup/authup/issues/4050)) ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))
* **server-core:** address the owning client of a permission, role or policy by name ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))


### Bug Fixes

* **access:** drop a grant a refetched catalog still lacks instead of refetching per request ([#4062](https://github.com/authup/authup/issues/4062)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **server-core:** address a bare policy, permission or role name to the clientless row ([#4059](https://github.com/authup/authup/issues/4059)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **server-core:** compare client ids case-insensitively in the policy tree owner check ([#4060](https://github.com/authup/authup/issues/4060)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **server-core:** decide user self writes in one place and fall back to user_self_manage ([#4063](https://github.com/authup/authup/issues/4063)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))
* **server-core:** hold the custom attribute bound under concurrent writes ([#4031](https://github.com/authup/authup/issues/4031)) ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))
* **server-core:** refuse custom attributes on a user self write ([#4038](https://github.com/authup/authup/issues/4038)) ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))
* **server-core:** serialize a policy update against concurrent writes ([#4047](https://github.com/authup/authup/issues/4047)) ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))


### Performance Improvements

* **server-core:** lock rows FOR NO KEY UPDATE on postgres ([#4064](https://github.com/authup/authup/issues/4064)) ([80854fa](https://github.com/authup/authup/commit/80854faef198fff9f8b22060ea0b0663df53b5c4))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/errors bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-adapter-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
  * devDependencies
    * @authup/core-http-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/specs bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Bug Fixes

* **deps:** bump the minorandpatch group and allow mysql RSA key retrieval ([#4049](https://github.com/authup/authup/issues/4049)) ([ced9ab0](https://github.com/authup/authup/commit/ced9ab0c76e76ed7202661e932c65b619b4a64db))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-admin-console bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-config bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-config-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-console-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Bug Fixes

* **deps:** bump the minorandpatch group and allow mysql RSA key retrieval ([#4049](https://github.com/authup/authup/issues/4049)) ([ced9ab0](https://github.com/authup/authup/commit/ced9ab0c76e76ed7202661e932c65b619b4a64db))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/client-auth-console bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-http-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/errors bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-config bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-config-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-console-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/specs bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Features

* **access:** ask a remote policy endpoint over hapic, through the environment's proxy ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **access:** ask an AuthZEN policy decision point through a remote policy ([#4073](https://github.com/authup/authup/issues/4073)) ([093c561](https://github.com/authup/authup/commit/093c56129e5bc4b9213b87deffc5013d88bb6b3e))
* **access:** let a policy engine ask decision points beyond the local one ([#4075](https://github.com/authup/authup/issues/4075)) ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **client-web-components:** generated options form for custom policy types ([#2600](https://github.com/authup/authup/issues/2600)) ([4f53790](https://github.com/authup/authup/commit/4f53790f965b894f851ca9997d994b074ab6a322))
* serve an AuthZEN evaluation endpoint for resource servers ([#4074](https://github.com/authup/authup/issues/4074)) ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **server-config-kit:** mark entries required and reject set but blank variables ([#4056](https://github.com/authup/authup/issues/4056)) ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **server-config:** read the policy endpoints from POLICY_ENDPOINTS as a JSON document ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **server-core:** register custom policy types from configured modules ([#3676](https://github.com/authup/authup/issues/3676)) ([4f53790](https://github.com/authup/authup/commit/4f53790f965b894f851ca9997d994b074ab6a322))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/core-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-config-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Features

* **access:** ask a remote policy endpoint over hapic, through the environment's proxy ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **access:** let a policy engine ask decision points beyond the local one ([#4075](https://github.com/authup/authup/issues/4075)) ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* serve an AuthZEN evaluation endpoint for resource servers ([#4074](https://github.com/authup/authup/issues/4074)) ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **server-config-kit:** mark entries required and reject set but blank variables ([#4056](https://github.com/authup/authup/issues/4056)) ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))
* **server-config:** read the policy endpoints from POLICY_ENDPOINTS as a JSON document ([4e0ec46](https://github.com/authup/authup/commit/4e0ec4630c23ce9a6854031943c34f9efa8b68d8))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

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
    * @authup/errors bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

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
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Features

* **access:** host the actor context and catalog cache and export isSameGrant ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))
* **authup:** print the JSON Schema of a theme manifest with authup theme schema ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **core-realtime-kit:** let the client manager send a handshake auth object of the caller's choice ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* keep filter values as text for the typed receiver and check policy values with rapiq 2.12 ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-adapter-web:** build an actor from the token's grants and assert an identity ([#4050](https://github.com/authup/authup/issues/4050)) ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))
* **server-console-kit:** describe the theme manifest as a JSON Schema ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** declare the field types of the user locale and color mode ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** refuse an attributes policy value its resource field type does not hold ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))


### Bug Fixes

* **deps:** bump the minorandpatch group and allow mysql RSA key retrieval ([#4049](https://github.com/authup/authup/issues/4049)) ([ced9ab0](https://github.com/authup/authup/commit/ced9ab0c76e76ed7202661e932c65b619b4a64db))
* **errors:** answer the fallback status for a code that names an inherited object member ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-adapter-kit:** refuse a bearer value that is not one token ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** count a webauthn registration the library refuses as a failed attempt ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** hold the custom attribute bound under concurrent writes ([#4031](https://github.com/authup/authup/issues/4031)) ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))
* **server-core:** keep an error no handler answered in the production access log ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** refuse custom attributes on a user self write ([#4038](https://github.com/authup/authup/issues/4038)) ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))
* **server-core:** serialize a policy update against concurrent writes ([#4047](https://github.com/authup/authup/issues/4047)) ([a2a6c2c](https://github.com/authup/authup/commit/a2a6c2c1d5047079aadad4883d8192d3e702f558))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-realtime-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/errors bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/specs bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Features

* **authup:** print the JSON Schema of a theme manifest with authup theme schema ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **core-realtime-kit:** let the client manager send a handshake auth object of the caller's choice ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* keep filter values as text for the typed receiver and check policy values with rapiq 2.12 ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-console-kit:** describe the theme manifest as a JSON Schema ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** declare the field types of the user locale and color mode ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** refuse an attributes policy value its resource field type does not hold ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))


### Bug Fixes

* **errors:** answer the fallback status for a code that names an inherited object member ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-adapter-kit:** refuse a bearer value that is not one token ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** count a webauthn registration the library refuses as a failed attempt ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))
* **server-core:** keep an error no handler answered in the production access log ([e88f13f](https://github.com/authup/authup/commit/e88f13ff0cf1f94091352d04791c65ac3c0ff24a))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/access bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/core-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Bug Fixes

* ensure consistent version for release ([9cc084b](https://github.com/authup/authup/commit/9cc084b97606c93b9c56c3aeffe946a49063b742))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @authup/errors bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

<details><summary>1.0.0-beta.79</summary>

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
</details>

<details><summary>1.0.0-beta.79</summary>

## [1.0.0-beta.79](https://github.com/authup/authup/compare/v1.0.0-beta.78...v1.0.0-beta.79) (2026-12-14)


### Bug Fixes

* **deps:** bump the minorandpatch group and allow mysql RSA key retrieval ([#4049](https://github.com/authup/authup/issues/4049)) ([ced9ab0](https://github.com/authup/authup/commit/ced9ab0c76e76ed7202661e932c65b619b4a64db))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @authup/server-config bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
    * @authup/server-config-kit bumped from ^1.0.0-beta.78 to ^1.0.0-beta.79
</details>

---
This PR was generated with [Release Please](https://github.com/googleapis/release-please). See [documentation](https://github.com/googleapis/release-please#release-please).