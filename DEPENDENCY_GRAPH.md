# Package Dependency Graph

<!-- This file is auto-generated. Update it by running /update-dependency-graph -->

```mermaid
graph TD
    subgraph Foundation
        create-authup
        errors
        kit
    end

    subgraph Layer 1
        access
        core-realtime-kit
        server-console-kit
        specs
    end

    subgraph Layer 2
        api-token
        core-kit
    end

    subgraph Layer 3
        core-http-kit
        i18n
        server-config
        server-kit
    end

    subgraph Layer 4
        server-adapter-kit
        server-test-kit
    end

    subgraph Layer 5
        server-adapter-node
        server-adapter-redis
        server-adapter-socket-io
        server-adapter-web
    end

    subgraph Application Libraries
        client-web-admin
        client-web-components
        client-web-components-theme
        client-web-kit
        client-web-nuxt
        client-web-theme
    end

    subgraph Apps
        authup
        client-account-console
        client-admin-console
        client-auth-console
        server-account-console
        server-admin-console
        server-auth-console
        server-core
    end

    %% Foundation has no internal deps at runtime.
    %% create-authup: devDependencies only, for the schema drift spec
    create-authup --> server-config

    %% Layer 1
    access --> errors
    access --> kit
    core-realtime-kit --> kit
    server-console-kit --> errors
    server-console-kit --> kit
    specs --> errors
    specs --> kit

    %% Layer 2
    api-token --> access
    api-token --> errors
    api-token --> kit
    core-kit --> errors
    core-kit --> kit
    core-kit --> specs

    %% Layer 3
    core-http-kit --> access
    core-http-kit --> core-kit
    core-http-kit --> errors
    core-http-kit --> kit
    core-http-kit --> specs
    i18n --> core-kit
    i18n --> errors
    server-config --> core-kit
    server-config --> kit
    server-kit --> access
    server-kit --> core-kit
    server-kit --> core-realtime-kit
    server-kit --> kit
    server-kit --> specs

    %% Layer 4
    server-adapter-kit --> core-http-kit
    server-adapter-kit --> errors
    server-adapter-kit --> kit
    server-adapter-kit --> server-kit
    server-adapter-kit --> specs
    server-test-kit --> access
    server-test-kit --> api-token
    server-test-kit --> core-kit
    server-test-kit --> errors
    server-test-kit --> kit
    server-test-kit --> server-kit

    %% Layer 5
    server-adapter-node --> errors
    server-adapter-node --> server-adapter-kit
    server-adapter-redis --> server-adapter-kit
    server-adapter-socket-io --> errors
    server-adapter-socket-io --> server-adapter-kit
    server-adapter-web --> errors
    server-adapter-web --> server-adapter-kit

    %% Application Libraries
    client-web-kit --> access
    client-web-kit --> core-http-kit
    client-web-kit --> core-kit
    client-web-kit --> core-realtime-kit
    client-web-kit --> i18n
    client-web-kit --> kit
    client-web-kit --> specs
    client-web-admin --> access
    client-web-admin --> client-web-components
    client-web-admin --> client-web-kit
    client-web-admin --> core-http-kit
    client-web-admin --> core-kit
    client-web-admin --> i18n
    client-web-admin --> kit
    client-web-components --> access
    client-web-components --> client-web-kit
    client-web-components --> core-http-kit
    client-web-components --> core-kit
    client-web-components --> errors
    client-web-components --> i18n
    client-web-components --> kit
    client-web-components --> specs
    client-web-components-theme --> client-web-admin
    client-web-components-theme --> client-web-components
    client-web-nuxt --> access
    client-web-nuxt --> client-web-kit
    client-web-nuxt --> core-http-kit
    client-web-nuxt --> kit
    client-web-theme --> client-web-components-theme

    %% Apps
    authup --> client-auth-console
    authup --> errors
    authup --> kit
    authup --> server-account-console
    authup --> server-admin-console
    authup --> server-auth-console
    authup --> server-console-kit
    authup --> server-core
    client-account-console --> client-web-components
    client-account-console --> client-web-kit
    client-account-console --> client-web-components-theme
    client-account-console --> client-web-theme
    client-account-console --> core-http-kit
    client-account-console --> core-kit
    client-account-console --> i18n
    client-account-console --> kit
    client-account-console --> specs
    client-admin-console --> access
    client-admin-console --> client-web-admin
    client-admin-console --> client-web-components
    client-admin-console --> client-web-kit
    client-admin-console --> client-web-components-theme
    client-admin-console --> client-web-theme
    client-admin-console --> core-http-kit
    client-admin-console --> core-kit
    client-admin-console --> i18n
    client-admin-console --> kit
    client-admin-console --> specs
    client-auth-console --> client-web-components
    client-auth-console --> client-web-kit
    client-auth-console --> client-web-components-theme
    client-auth-console --> client-web-theme
    client-auth-console --> core-http-kit
    client-auth-console --> core-kit
    client-auth-console --> i18n
    client-auth-console --> kit
    server-account-console --> client-account-console
    server-account-console --> kit
    server-account-console --> server-config
    server-account-console --> server-console-kit
    server-admin-console --> client-admin-console
    server-admin-console --> kit
    server-admin-console --> server-config
    server-admin-console --> server-console-kit
    server-auth-console --> client-auth-console
    server-auth-console --> core-http-kit
    server-auth-console --> errors
    server-auth-console --> kit
    server-auth-console --> server-config
    server-auth-console --> server-console-kit
    server-core --> access
    server-core --> core-http-kit
    server-core --> core-kit
    server-core --> errors
    server-core --> i18n
    server-core --> kit
    server-core --> server-config
    server-core --> server-console-kit
    server-core --> server-kit
    server-core --> server-test-kit
    server-core --> specs
```
