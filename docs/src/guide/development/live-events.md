# Live Events

When Redis is configured, Authup publishes every entity change (`created`, `updated`, `deleted`) the moment it is written.
Use it to refresh a screen or drop a cache entry without polling.

Live events are fire-and-forget. When a missed change would leave your data wrong, read the [Entity Change Feed](./event-feed) instead, or in addition:

| | Live events | Entity change feed |
| --- | --- | --- |
| Transport | Redis pub/sub, socket.io | `GET /events/@feed` |
| Delivery | at most once, only while you are connected | at least once, resumable by cursor |
| Delay | immediate | the settle window (10 seconds by default) |
| Content | the entity's columns | which entity changed, and a `diff` for updates |
| Access control | none, you add it | `EVENT_READ`, bounded by realm reach |
| Needs | Redis | the event log (on by default) |

## Enable

Set [`redis`](../deployment/configuration-server-core-redis). Without it nothing is published live.

## Redis channels

Each change is published to up to four channels:

| Channel | Receives |
| --- | --- |
| `user` | every user change |
| `user:<id>` | changes of one user |
| `/realm#<realmId>:user` | every user change in one realm |
| `/realm#<realmId>:user:<id>` | changes of one user, addressed through its realm |

The name is the entity type, in camelCase: `user`, `role`, `client`, `userRole`, `identityProvider`, and so on.
The realm channels exist only for entities that belong to a realm, so a global role is published on `role` and `role:<id>` alone.

```typescript
import { Redis } from 'ioredis';

const redis = new Redis('redis://127.0.0.1:6379');

redis.on('message', (channel, message) => {
    const { type, event, data } = JSON.parse(message);
    console.log(`${type} ${data.id} was ${event}`);
});

await redis.subscribe('user', 'role');
```

The message is JSON:

```json
{
    "type": "user",
    "event": "created",
    "data": {
        "id": "01a27b93-2f64-7f46-b688-aef81e3bd545",
        "name": "ada",
        "displayName": "Ada",
        "active": true,
        "realmId": "01a27b92-a2d6-7db2-8aa3-dfa01c666333"
    }
}
```

`data` holds the entity's columns (shortened here). Columns a read withholds, such as secrets, password hashes and a user's `email`, are never part of it.

## Socket.io

Authup also emits each change through a socket.io Redis emitter, so browsers can receive it.
It does not run a socket.io server: you run one, connected to the same Redis through `@socket.io/redis-adapter`.

- The event name is the entity type and the verb: `userCreated`, `roleUpdated`, `clientDeleted`.
- The rooms are `user` and `user:<id>`.
- Changes of all realms go to the namespace `/`, those of one realm also to `/realm#<realmId>`.
- The payload is the message above plus `meta.roomName` and, in the room of a single entity, `meta.roomId`.

Your server decides who joins which room. Authup checks no permission on this path, so verify the token with the [socket.io adapter](../../sdks/javascript/server-adapter/socket-middleware) and check that the caller may read the entity before you let a socket join.
Register the middleware on every namespace you serve: socket.io runs `io.use()` for `/` only.

In the browser, `ClientManager` of [`@authup/core-realtime-kit`](https://github.com/authup/authup/tree/master/packages/core-realtime-kit) connects to a namespace and sends the access token with the handshake.

## Limits

- **Keep Redis private.** Anyone who can connect to it reads the changes of every realm.
- **A message can precede the commit.** It is published while the write's transaction is still open, so a read right after it may return the old state, and a write that is rolled back was announced anyway. Treat a message as a hint and read the entity before you act on it.
- **Cascaded deletes.** Deleting a realm removes its content without a message per row. React to the realm's `deleted` message.
- **Not every entity is published.** Sessions, keys, trust anchors, authenticators, the attribute and permission mappings of identity providers and the event log itself send no live events.
