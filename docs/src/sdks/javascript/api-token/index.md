# API-Token

`@authup/api-token` gives your app API tokens it stores itself, checked with the same permissions and policies as an authup login. An authup server is optional: a first token can come from your configuration.

```sh
npm install @authup/api-token @authup/access @repoly/memory
```

```typescript
import type { Grant } from '@authup/access';
import { evaluateRecord } from '@authup/access';
import type { ApiToken } from '@authup/api-token';
import { ApiTokenService, StaticApiTokenVerifier } from '@authup/api-token';
import { MemoryEntityRepository } from '@repoly/memory';

export async function run() {
    // the first login: a token from the app's configuration
    const all: Grant[] = [
        { permission: { name: 'post_read' }, realmScope: 'any' },
        { permission: { name: 'post_update' }, realmScope: 'any' },
    ];
    const admins = await StaticApiTokenVerifier.create([
        {
            name: 'admin',
            value: 'a-long-secret-from-the-environment',
            grants: all,
        },
    ]);
    const admin = await admins.verify('a-long-secret-from-the-environment');

    // a token for a script that may edit the posts of one team
    const repository = new MemoryEntityRepository<ApiToken>({ uniqueProperties: [['hash']] });
    const tokens = new ApiTokenService({ repository, prefix: 'blog' });
    const { value } = await tokens.create({
        name: 'newsletter',
        grants: [{
            permission: { name: 'post_update' },
            realmScope: 'any',
            policies: [{ type: 'attributes', query: { team: 'news' } }],
        }],
        expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
    }, admin!);

    // a request with it: undefined would mean another authenticator's credential
    const actor = await tokens.verify(value);

    const edit = (team: string) => evaluateRecord(actor!.permissionEvaluator, {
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

A token gets a grant only where one of its creator's grants covers it: the same permission, no further reach, and every restriction of that grant and of the permission's definition. It may add more. A policy that reads who asks is passed on only to a token acting as its creator. A stored token creates no tokens.

A token keeps its grants until it expires or is revoked, unless it acts as its creator. For such a token your app passes `resolveCreatorSnapshot` to say what that user holds now, so the token loses what its creator loses, or `'unchecked'` to go without. Listing and revoking take no caller: your app decides who may.
