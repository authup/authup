# API-Token

`@authup/api-token` gives your app API tokens it stores itself, checked with the same permissions and policies as an authup login. An authup server is optional: a first token can come from your configuration.

```sh
npm install @authup/api-token @authup/access
```

```typescript
import type { Grant } from '@authup/access';
import { evaluateRecord } from '@authup/access';
import {
    ApiTokenService,
    MemoryApiTokenRepository,
    createApiTokenActor,
    createStaticApiTokens,
} from '@authup/api-token';

export async function run() {
    // the first login: a token from the app's configuration
    const all: Grant[] = [
        { permission: { name: 'post_read' }, realmScope: 'any' },
        { permission: { name: 'post_update' }, realmScope: 'any' },
    ];
    const findStatic = await createStaticApiTokens([
        {
            name: 'admin',
            value: 'a-long-secret-from-the-environment',
            grants: all,
        },
    ]);
    const admin = findStatic('a-long-secret-from-the-environment')!;

    // a token for a script that may edit the posts of one team
    const tokens = new ApiTokenService({ repository: new MemoryApiTokenRepository(), prefix: 'blog' });
    const { value } = await tokens.create({
        name: 'newsletter',
        grants: [{
            permission: { name: 'post_update' },
            realmScope: 'any',
            policies: [{ type: 'attributes', query: { team: 'news' } }],
        }],
        expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
    }, admin);

    // a request with it: undefined would mean another authenticator's credential
    const token = await tokens.verify(value);
    const { permissionEvaluator } = await createApiTokenActor(token!);

    const edit = (team: string) => evaluateRecord(permissionEvaluator, {
        name: 'post_update',
        realm: null,
        data: { attributes: { team } },
    });

    await edit('news');

    return edit('sports').then(() => 'allowed', () => 'refused');
}
```

The [README of the package](https://github.com/authup/authup/tree/master/packages/api-token) covers tokens created by an authup login, tokens acting as their creator, and storages.

## What a token may do

A token gets a grant only where one of its creator's grants covers it:

- It names the same permission, reaches no further, and carries every restriction of that one grant. It may add more.
- The restrictions of a grant are its own policies and those of the permission's definition. authup's default policy adds none.
- A policy that reads who asks (an identity type, a client) is passed on only to a token acting as its creator. For any other token, a grant with one is refused, and so is a grant with a policy type this package does not know.
- A token of another realm than its creator's gets only grants that reach every realm.
- No token expires later than the token creating it.

A token keeps its grants until it expires or is revoked. A token acting as its creator is not refused when that user is disabled in authup, unless your app passes `isOwnerActive`.
