# @authup/client-web-admin

The building blocks of the Authup admin console, for apps that mount its pages into their own shell. It currently holds the section registry (`adminSections`): the route, icon, label and permission gate of each console section. `provideAdminContext(app, { sections, config, base })` gives one app its mounted sections and the urls under its base; `injectAdminContext()` reads it.

## License

Made with 💚

Published under [Apache 2.0](./LICENSE).
