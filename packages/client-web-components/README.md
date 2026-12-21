# @authup/client-web-components

The Vue 3 components of Authup's web clients, built on [`@authup/client-web-kit`](../client-web-kit):

- **Workflows:** the login, authorize, MFA, register, password and device forms (`ALoginForm`, `AAuthorize`, ...).
- **Entities:** list, record, form and picker components for every Authup entity (`AUsers`, `AUserForm`, `AFormPathPicker`, ...).
- **Entity views:** a filter panel, pagination and a sortable table per collection (`AUsersView`, `AEventsView`, ...), embeddable in a host app. See [Embedding Entity Views](https://authup.org/guide/development/entity-views).

```shell
npm install @authup/client-web-kit @authup/client-web-components @authup/client-web-components-theme
```

The package has one entry, so every vuecs peer it declares is required. Install the kit first (`install()` from `@authup/client-web-kit`), then this package's `install()`, which registers the entity components globally when given `components: true` or a list of names.

The components ship no CSS: their styles are [`@authup/client-web-components-theme`](../client-web-components-theme).

## License

Made with 💚

Published under the [Apache 2.0 License](./LICENSE).
