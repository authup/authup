# @authup/client-web-admin

The building blocks of the Authup admin console, for apps that mount its pages into their own shell. It currently holds the section registry (`adminSections`): the route, icon, label and permission gate of each console section. `provideAdminContext(app, { sections, config, base })` gives one app its mounted sections and the urls under its base; `injectAdminContext()` reads it. It also holds the composables the pages share: section and record breadcrumbs and urls, record headings and links, toasts and the statistics reads. A section's `views` are the tabs of its record page: `ARecordTabPage`, `ARecordViewPage` and `ARecordSummaries` render them, so dropping or adding a view is an edit of the section. `AEntityActivity` shows a collection's counts. The client section's sign-in test needs a host route named `AdminRouteName.CLIENT_TEST_CALLBACK`.

Every module renders on a server. The package ships no CSS: the stylesheet of `@authup/client-web-components-theme` scans it for class names. It ships no icon data either: a host that bundles its icons has to scan this package's `dist/` too.

## License

Made with 💚

Published under [Apache 2.0](./LICENSE).
