# Your Own Admin Console

Authup's [admin console](../deployment/configuration-client-admin-console.md)
is one call of `createAdminConsole` from `@authup/client-web-admin`. Make the
same call in a project of your own to serve a panel with fewer sections, with
extra ones, or under your own name.

For colours, fonts and a logo alone, use the
[theme directory](../deployment/theming.md) instead: it needs no build. To put
single admin pages inside an app you already have, mount the sections yourself;
the package's README describes that.

## Create the project

```shell
npm install @authup/client-web-admin @authup/client-web-components-theme @authup/client-web-theme
npm install -D vite @tailwindcss/vite tailwindcss @nuxt/icon @iconify-json/fa6-solid @iconify-json/fa6-brands
```

`index.html` carries the marker the serving service replaces with the runtime
configuration, and an element with the id `root`:

```html
<!doctype html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Acme Admin</title>
    <!--admin-config-->
</head>
<body>
    <div id="root"></div>
    <script type="module" src="/src/main.ts"></script>
</body>
</html>
```

`src/style.css` loads the styles:

```css
@import '@authup/client-web-theme/index.css';
```

`src/main.ts` boots the console:

```ts
import { adminSections, createAdminConsole, omitAdminSections } from '@authup/client-web-admin';
import clientWebComponentsTheme from '@authup/client-web-components-theme';
import clientWebTheme from '@authup/client-web-theme';

import 'virtual:nuxt-icon-bundle/register';
import './style.css';

const adminConsole = await createAdminConsole({
    themes: [clientWebComponentsTheme(), clientWebTheme()],
    sections: omitAdminSections(adminSections, ['keys', 'trust-anchors']),
    brand: { name: 'Acme' },
});

await adminConsole.mount('#root');
```

`vite.config.ts` builds it for the path it is served at:

```ts
import tailwindcss from '@tailwindcss/vite';
import { NuxtIconBundle } from '@nuxt/icon/vite';
import { defineConfig } from 'vite';

export default defineConfig({
    base: '/console/admin/',
    experimental: {
        // urls inside the bundle stay relative, so a public url with a path works
        renderBuiltUrl: (_filename, { hostType }) => (hostType === 'html' ? undefined : { relative: true }),
    },
    plugins: [
        tailwindcss(),
        NuxtIconBundle({
            scan: {
                globInclude: [
                    'src/**/*.{vue,ts}',
                    'node_modules/@authup/client-web-admin/dist/**/*.mjs',
                    'node_modules/@authup/client-web-components/dist/**/*.mjs',
                    'node_modules/@vuecs/icons-font-awesome/dist/*.mjs',
                ],
                globExclude: [],
            },
        }),
    ],
    resolve: {
        dedupe: ['pinia', 'vue', 'vue-router'],
        // no icon is fetched from a foreign host, which the script policy refuses
        alias: [{ find: /^@iconify\/vue$/, replacement: '@iconify/vue/offline' }],
    },
});
```

An icon the scan misses shows as an empty slot, without a build error.

## Change what it shows

| Goal | How |
|---|---|
| Fewer sections | `omitAdminSections(adminSections, [...])` or `pickAdminSections(adminSections, [...])` |
| A section of your own | Add `defineAdminSection({ ... })` to `sections` |
| A page beside the sections | `routes: [{ path: '/reports', component }]` |
| Another landing page | A route at `/`, which replaces the dashboard |
| Your name and logo | `brand: { name, logo }` |

Leaving out a section hides its pages. It takes no permission away: what a user
may read or change is decided by the API.

## Serve it

Build the project, then point the server at the directory that holds `dist/`:

::: code-group
```dotenv [.env]
ADMIN_CONSOLE_PATH=/opt/acme-admin
```

```yaml [authup.yml]
adminConsole:
  path: /opt/acme-admin
```
:::

It is then served at `<publicUrl>/console/admin` in place of Authup's console
and signs in the same way. The marker and the vite `base` above must stay as
they are: neither is checked at boot.

To serve it from another host, see
[Standalone hosting](../deployment/configuration-client-admin-console.md#standalone-hosting).
