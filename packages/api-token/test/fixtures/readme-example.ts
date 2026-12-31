import type { Grant } from '@authup/access';
import { evaluateRecord } from '@authup/access';
import type { ApiTokenRecord } from '@authup/api-token';
import { ApiTokenService, createStaticApiTokens } from '@authup/api-token';
import { MemoryEntityRepository } from '@repoly/memory';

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
    const admin = await findStatic('a-long-secret-from-the-environment');

    // a token for a script that may edit the posts of one team
    const repository = new MemoryEntityRepository<ApiTokenRecord>({ uniqueProperties: [['hash']] });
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
