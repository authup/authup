# API-Token

`@authup/api-token` gives your app API tokens it stores itself, checked with the same permissions and policies as an authup login. An authup server is optional: the app itself can create the first token.

```sh
npm install @authup/api-token @authup/access @repoly/memory
```

```typescript
import { evaluateRecord } from '@authup/access';
import type { ApiToken } from '@authup/api-token';
import { ApiTokenService, createApiTokenActor } from '@authup/api-token';
import { MemoryEntityRepository } from '@repoly/memory';

export async function run() {
    const repository = new MemoryEntityRepository<ApiToken>({ uniqueProperties: [['hash']] });
    const tokens = new ApiTokenService({ repository, prefix: 'blog' });

    // a token of the app itself, for a script that may edit the posts of one team
    const { value } = await tokens.create({
        name: 'newsletter',
        owner: null,
        grants: [{
            permission: { name: 'post_update' },
            realmScope: 'any',
            policies: [{ type: 'attributes', query: { team: 'news' } }],
        }],
        expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
    });

    // a request with it: undefined would mean another authenticator's credential
    const token = await tokens.verify(value);
    const actor = await createApiTokenActor(token!);

    const edit = (team: string) => evaluateRecord(actor.permissionEvaluator, {
        name: 'post_update',
        realm: null,
        data: { attributes: { team } },
    });

    await edit('news');

    return edit('sports').then(() => 'allowed', () => 'refused');
}
```

The [README of the package](https://github.com/authup/authup/tree/master/packages/api-token) covers tokens created by a user for themselves or for somebody else, tokens acting as their owner, and storages.

## What a token may do

A token created for a user names its `owner` with the grants that owner holds. It gets a grant only where one of those covers it: the same permission, no further reach, and every restriction of that grant and of the permission's definition, which the service takes as `definitions`. It may add more. A policy that reads who asks is passed on only to a token acting as its owner. `owner: null` is for a token your app creates itself, whose grants are taken as given.

`create` does not know who calls. Before the call, your app refuses a caller signed in by an API token and decides who may create a token for somebody else. Never pass the body of a request to it as it is.

A token keeps its grants until it expires or is revoked, unless it acts as its owner. For such a token your app passes `resolveOwnerGrants` to say what that user holds now, so the token loses what its owner loses, or `'unchecked'` to go without. Listing and revoking take no caller: your app decides who may.
