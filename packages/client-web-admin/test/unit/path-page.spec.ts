/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { expect, it } from 'vitest';
import { mountAdminPage } from '../utils/index.ts';

const PATH_ID = '9a5c1d3e-2b4f-4a6c-8d7e-1f2a3b4c5d6e';

it.each([
    ['a global folder', null, true],
    ['not a folder of a realm', '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c11', false],
])('should mark %s as global in the heading', async (_name, realmId, marked) => {
    const { wrapper } = await mountAdminPage(`/paths/${PATH_ID}`, {
        handlers: {
            'GET /paths/:id': () => ({
                data: {
                    id: PATH_ID,
                    name: 'forum',
                    path: 'forum',
                    parentId: null,
                    realmId,
                },
                meta: {},
            }),
            '*': () => ({ data: [], meta: { total: 0 } }),
        },
    });

    expect(wrapper.find('h1').text()).toContain('forum');
    expect(wrapper.find('h1').text().includes('Global')).toBe(marked);

    wrapper.unmount();
});
