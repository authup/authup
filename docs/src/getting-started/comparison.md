# API Comparison

How the Authup API compares with Keycloak, authentik and Zitadel when you want to query data, count it and react to changes.
Other topics, such as protocols or login flows, are not covered.
Every column compares what a client can reach over the network: HTTP or gRPC APIs, and calls or messages the server sends out. Where a product only offers something else, such as an extension that runs inside the server, the cell says so. No command line tools are compared. Keycloak paths without a prefix are relative to `/admin/realms/{realm}`, its admin REST API.

Links point to the file a statement was read from. Cells without a link are our reading of the API as a whole, and "no endpoint found" means we looked and found none.

Checked on 2026-12-16 against the source code and documentation of Keycloak 26.8.3, authentik 2026.11.0 and Zitadel 4.22.0. These projects move quickly: if a statement is out of date, please [open an issue](https://github.com/authup/authup/issues).

## In short

- **All four** can combine conditions with `and` / `or` when you search for users.
- **Authup** uses one query language on every collection, can attach related records on request, and counts rows over time for 13 entities, not only events.
- **Zitadel** stores every change as an event you can read back, and it calls your webhooks on events. Authup has no webhooks for entity changes.
- **authentik** has the more detailed event statistics, such as unique users and top applications, and it also sends webhooks.
- **Keycloak** lets you run your own code on every event inside the server. Its built-in HTTP push is experimental and covers a few security events.

## Querying

| | Authup | Keycloak | authentik | Zitadel |
| --- | --- | --- | --- | --- |
| Nested `and` / `or` | Every collection | `/realms/{realm}/scim/v2/Users` and `/Groups`, the SCIM API ([Filtering resources](https://github.com/keycloak/keycloak/blob/26.8.3/docs/documentation/server_admin/topics/scim/filtering-resources.adoc)) | Users, groups and events, through AKQL ([AKQL search syntax](https://github.com/goauthentik/authentik/blob/version/2026.11.0/website/docs/sys-mgmt/akql.mdx)) | Users ([`user/v2/query.proto`](https://github.com/zitadel/zitadel/blob/v4.22.0/proto/zitadel/user/v2/query.proto)) |
| Other collections | The same language | Fixed parameters per endpoint, for example [`GET /clients`](https://github.com/keycloak/keycloak/blob/26.8.3/services/src/main/java/org/keycloak/services/resources/admin/ClientsResource.java#L128) and [`GET /roles`](https://github.com/keycloak/keycloak/blob/26.8.3/services/src/main/java/org/keycloak/services/resources/admin/RoleContainerResource.java#L133) | Fixed filters per endpoint, plus text search ([default filter backends in `settings.py`](https://github.com/goauthentik/authentik/blob/version/2026.11.0/authentik/root/settings.py#L234)) | Typed filters per endpoint ([`org/v2/query.proto`](https://github.com/zitadel/zitadel/blob/v4.22.0/proto/zitadel/org/v2/query.proto), [`project/v2/query.proto`](https://github.com/zitadel/zitadel/blob/v4.22.0/proto/zitadel/project/v2/query.proto)) |
| Custom attributes | Users and roles: `filter[attributes.x]` | Users: [`GET /users?q=key:value`](https://github.com/keycloak/keycloak/blob/26.8.3/services/src/main/java/org/keycloak/services/resources/admin/UsersResource.java#L286), or SCIM extension attributes | Users and groups, in AKQL ([AKQL search syntax](https://github.com/goauthentik/authentik/blob/version/2026.11.0/website/docs/sys-mgmt/akql.mdx)) | Users, by metadata key and value ([`user/v2/query.proto`](https://github.com/zitadel/zitadel/blob/v4.22.0/proto/zitadel/user/v2/query.proto)) |
| Sorting | Every collection, several keys on the main ones | Not on users: SCIM accepts the parameter and ignores it ([Filtering resources](https://github.com/keycloak/keycloak/blob/26.8.3/docs/documentation/server_admin/topics/scim/filtering-resources.adoc)) | By ordering fields ([default filter backends in `settings.py`](https://github.com/goauthentik/authentik/blob/version/2026.11.0/authentik/root/settings.py#L234)) | By one column ([`ListUsersRequest`](https://github.com/zitadel/zitadel/blob/v4.22.0/proto/zitadel/user/v2/user_service.proto#L2245)) |
| Related records | `include` on request, nested | Separate requests for most relations | Fixed per endpoint, for example `include_groups` ([`users.py`](https://github.com/goauthentik/authentik/blob/version/2026.11.0/authentik/core/api/users.py#L705)) | Separate requests for most relations |
| Published vocabulary | `GET /schemas`, `meta.schema`, OpenAPI | `/realms/{realm}/scim/v2/Schemas` for users and groups ([Enabling SCIM for a realm](https://github.com/keycloak/keycloak/blob/26.8.3/docs/documentation/server_admin/topics/scim/enabling-scim.adoc)) | `autocomplete` in AKQL responses, OpenAPI ([`pagination.py`](https://github.com/goauthentik/authentik/blob/version/2026.11.0/authentik/api/pagination.py)) | Protobuf and OpenAPI definitions |

## Counting

| | Authup | Keycloak | authentik | Zitadel |
| --- | --- | --- | --- | --- |
| Counts over time | 13 entities, per hour, day or month | Not in the admin API. User event counters on the Prometheus metrics endpoint, meant for monitoring and reset on restart ([Event metrics](https://github.com/keycloak/keycloak/blob/26.8.3/docs/guides/observability/event-metrics.adoc)) | Events, in 6-hour steps, up to 90 days back ([`events.py`](https://github.com/goauthentik/authentik/blob/version/2026.11.0/authentik/events/api/events.py)) | No endpoint found |
| Group by | Event scope, name and entity type; the other entities per time bucket only | Metrics: realm, client, identity provider | Event action; top applications with unique users | No endpoint found |
| Other counts | `meta.total` of any filtered list | [`GET /users/count`](https://github.com/keycloak/keycloak/blob/26.8.3/services/src/main/java/org/keycloak/services/resources/admin/UsersResource.java#L411), active sessions per client with [`GET /client-session-stats`](https://github.com/keycloak/keycloak/blob/26.8.3/services/src/main/java/org/keycloak/services/resources/admin/RealmAdminResource.java#L777) | Total of any filtered list | Total of a filtered list |

Authup counts rows only. It offers no distinct counts, sums or averages.

## Following changes

| | Authup | Keycloak | authentik | Zitadel |
| --- | --- | --- | --- | --- |
| Read changes over HTTP | `GET /events/@feed`, resumable by cursor | [`GET /admin-events`](https://github.com/keycloak/keycloak/blob/26.8.3/services/src/main/java/org/keycloak/services/resources/admin/RealmAdminResource.java#L1004), by date and offset; storing them is off by default ([Auditing admin events](https://github.com/keycloak/keycloak/blob/26.8.3/docs/documentation/server_admin/topics/events/admin.adoc)) | Event list, by filters and page | Event API, by sequence number ([Event API](https://github.com/zitadel/zitadel/blob/v4.22.0/apps/docs/content/guides/integrate/zitadel-apis/event-api.mdx)) |
| History | 7 days by default, configurable | Configurable once enabled | 365 days by default ([Event retention and forwarding](https://github.com/goauthentik/authentik/blob/version/2026.11.0/website/docs/sys-mgmt/events/index.mdx)) | Every change is stored as an event ([Event API](https://github.com/zitadel/zitadel/blob/v4.22.0/apps/docs/content/guides/integrate/zitadel-apis/event-api.mdx)) |
| Push | Redis pub/sub, and socket.io through a server you run yourself ([Live Events](../guide/development/live-events)) | HTTP push of a few security events, such as revoked sessions and changed credentials; experimental and off by default ([SSF support](https://github.com/keycloak/keycloak/blob/26.8.3/docs/guides/securing-apps/ssf-support.adoc)). Email to the affected user ([Event listener](https://github.com/keycloak/keycloak/blob/26.8.3/docs/documentation/server_admin/topics/events/login.adoc)). Everything else needs a Java extension inside the server ([Event Listener SPI](https://github.com/keycloak/keycloak/blob/26.8.3/docs/documentation/server_development/topics/events.adoc)) | Webhooks and email, by notification rule ([Notification transports](https://github.com/goauthentik/authentik/blob/version/2026.11.0/website/docs/sys-mgmt/events/transports.mdx)) | Webhooks, through Actions ([Using Actions](https://github.com/zitadel/zitadel/blob/v4.22.0/apps/docs/content/guides/integrate/actions/usage.mdx)) |
