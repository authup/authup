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
