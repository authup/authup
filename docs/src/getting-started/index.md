# What is it?

Authup is a login and permission server you host yourself. Your applications send people to it to sign in, and ask it who may see or do what.

## What it does

- **Login:** ready-made pages for sign-in, registration and password recovery, with a second factor. People can also sign in with Google, GitHub, any other OAuth 2.0 or OpenID Connect provider, or a company directory (LDAP).
- **Permissions:** you grant them to roles, users and clients, and can narrow them with policies, for example to active projects of the user's own tenant.
- **Tenants:** each one is a *realm* with its own users, clients, roles and signing keys.
- **Management:** an admin console for you, an account console for your users, and a REST API for everything the admin console does.

## How it works

Whoever wants to use your API first gets an **access token** from Authup. How depends on who is asking:

| Who | How they get a token | OAuth 2.0 grant |
|---|---|---|
| A person in a web or mobile app | Signs in on the login pages of Authup, so the app never sees the password | Authorization code with PKCE |
| A service or a script | Uses its own credentials, no person involved | Client credentials |
| A command-line tool or a TV app | Shows a code that the person confirms on another device | Device authorization |
| An app of your own with its own sign-in form | Passes the name and the password on to Authup | Password |

From there it is always the same:

1. The token is sent along with each request to your API.
2. Your API verifies it, with the published keys of Authup or by asking Authup.
3. Your API decides what the caller may do, with the permissions Authup reports for the token.

These are OAuth 2.0 and OpenID Connect, so it works from any programming language. The [OAuth2 guide](../guide/development/api-oauth2) covers every grant in detail.

## What you run

One process is enough. It serves the API, the login pages and both consoles:

```shell
npx authup@latest start
```

| | To try it out | In production |
|---|---|---|
| **Runs on** | [Node.js](https://nodejs.org/en/) 26 or newer | The Docker image (recommended) or Node.js |
| **Database** | SQLite, without any setup | [PostgreSQL](https://www.postgresql.org/) or [MySQL](https://www.mysql.com/) |
| **[Redis](https://redis.io/)** | Not needed | Needed as soon as more than one API process runs |

When one process is not enough, the API, the consoles and the background jobs run as separate replicas of the same image.

## Where to go next

- [Why?](./why) explains what sets Authup apart.
- [Architecture](./architecture) shows the parts and how they fit together.
- The [deployment guide](../guide/deployment/) takes you to a production setup.
- The [development guide](../guide/development/) covers the API, and the [JavaScript SDK](../sdks/javascript/) the client libraries.
