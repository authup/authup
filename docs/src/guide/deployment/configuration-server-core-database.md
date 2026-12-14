# Database

With no database configured, `SQLite` is used, which is enough to run Authup locally.
For anything beyond that, `MySQL` or `Postgres` is a requirement rather than a recommendation:
Authup refuses to start on `SQLite` when the environment is `production`, and the Docker image
sets `NODE_ENV=production`. They are also the better fit for a real deployment, since they
provide superior performance, scalability and advanced features such as built-in replication.

## MySQL

The environment variables in the .env file variant can also be provided via runtime environment.
::: code-group

```typescript{3-10} [authup.ts]

export default {
    // ...
    db: {
        type: 'mysql',
        host: '127.0.0.1', 
        port: 3306, 
        username: 'root', 
        password: 'start123',
        database: 'app'
    }   
    // ...
}
```

```yaml [authup.yml]
db:
  type: mysql
  host: 127.0.0.1
  port: 3306
  username: root
  password: start123
  database: app
```

```dotenv [.env]
DB_TYPE=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USERNAME=root
DB_PASSWORD=start123
DB_DATABASE=app
```
:::

Without TLS, MySQL 8 and 9 need the server's RSA key until a login is cached, and the driver
fetches it only when allowed: connect over TLS (`ssl`), pin the key (`serverPublicKey`), or, on a
trusted network, set `allowPublicKeyRetrieval` in `db.extra` (env:
`DB_DRIVER_EXTRA={"allowPublicKeyRetrieval":true}`, read only together with `DB_TYPE`).

When the server may run the `NO_BACKSLASH_ESCAPES` SQL mode, set `noBackslashEscapes` in
`db.extra` next to any other driver option (env: `DB_DRIVER_EXTRA={"noBackslashEscapes":true}`),
so every value is escaped in a way that is valid in either mode. Without it the driver escapes for
the mode the server last reported, and a mode set after the login (`init_connect`) or changed
during a session is seen only with the next reply.

## Postgres

The environment variables in the .env file variant can also be provided via runtime environment.

::: code-group

```typescript{3-10} [authup.ts]

export default {
    // ...
    db: {
        type: 'postgres',
        host: '127.0.0.1', 
        port: 5432, 
        username: 'root', 
        password: 'start123',
        database: 'app'
    }   
    // ...
}
```

```yaml [authup.yml]
db:
  type: postgres
  host: 127.0.0.1
  port: 5432
  username: root
  password: start123
  database: app
```

```dotenv [.env]
DB_TYPE=postgres
DB_HOST=127.0.0.1
DB_PORT=5432
DB_USERNAME=root
DB_PASSWORD=start123
DB_DATABASE=app
```
:::

To keep authup's tables in a schema other than `public`, set `DB_SCHEMA` (or `schema` in the `db` block). Authup puts that schema first on the connection's `search_path`, followed by `public`, unless the connection options already set a `search_path`.
