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
