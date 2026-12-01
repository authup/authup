# Client-Web-Kit

`@authup/client-web-kit` is the headless client: the session store, the HTTP
client and permission checks. The **lists**, **forms** and **records** for all
[resources](../core-kit/api-reference) of the ecosystem come from
`@authup/client-web-components`, which builds on it.

## Installation

Add the package as a dev-dependency to the project.

```sh
npm install @authup/client-web-kit @authup/client-web-components --save-dev
```

## Configuration

Create a file in the plugins folder (e.g. `plugins/authup.ts`) to integrate it into the application.

```typescript
import { install } from '@authup/client-web-kit';
import { install as installComponents } from '@authup/client-web-components';
import { createApp } from 'vue'

const app = createApp({
  /* root component options */
});

app.use(install, {
    baseURL: 'http://localhost:3000'
});
app.use(installComponents);
```
