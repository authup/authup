/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import type { ViteDevServer } from 'vite';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { createConsoleViteServer } from '../../src/dev/index.ts';

const SECRET = 'authup-dev-fs-secret';

const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'authup-dev-fs-')));

function write(file: string, content: string) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), content);
}

write('vite.config.ts', 'export default {};\n');
write('index.html', '<html><body><script type="module" src="/src/main.ts"></script></body></html>');
write('src/main.ts', 'export const value: number = 1;\n');
write('writable/db.sql', SECRET);
write('writable/keys.json', `{"key":"${SECRET}"}`);
write('authup.yml', `secret: ${SECRET}\n`);
write('authup.yaml', `secret: ${SECRET}\n`);
write('authup.json', `{"secret":"${SECRET}"}`);
write('authup.ts', `export default { secret: '${SECRET}' };\n`);
write('provisioning/users.yml', `password: ${SECRET}\n`);
write('.env', `SECRET=${SECRET}\n`);

let vite : ViteDevServer;
let server : http.Server;
let baseURL : string;

beforeAll(async () => {
    ({ server: vite } = await createConsoleViteServer({
        packageName: '@authup/test-console',
        root,
        basePath: '/console/test',
    }));

    server = http.createServer(vite.middlewares);
    await new Promise<void>((resolve) => {
        server.listen(0, '127.0.0.1', resolve);
    });

    baseURL = `http://127.0.0.1:${(server.address() as AddressInfo).port}/console/test`;
}, 30_000);

afterAll(async () => {
    await new Promise((resolve) => {
        server.close(resolve);
    });
    await vite.close();
    fs.rmSync(root, { recursive: true, force: true });
});

describe('createConsoleViteServer', () => {
    it('checks every module request against the file system rules', () => {
        expect(vite.config.server.fs.strict).toEqual('extended');
    });

    it('still serves a source module', async () => {
        const response = await fetch(`${baseURL}/src/main.ts`);

        expect(response.status).toEqual(200);
        expect(await response.text()).toContain('value');
    });

    it.each([
        '/writable/db.sql',
        '/writable/keys.json',
        '/authup.yml',
        '/authup.yaml',
        '/authup.json',
        '/authup.ts',
        '/provisioning/users.yml',
        '/.env',
    ])('refuses %s however it is requested', async (file) => {
        const urls = [
            `${baseURL}${file}`,
            `${baseURL}${file}?import`,
            `${baseURL}${file}?raw`,
            `${baseURL}${file}?inline`,
            `${baseURL}/@fs${root}${file}`,
            `${baseURL}/@fs${root}${file}?import`,
            `${baseURL}/@fs${root}${file}?raw`,
            `${baseURL}/@fs${root}${file}?inline`,
        ];

        for (const url of urls) {
            const response = await fetch(url);
            const body = await response.text();

            expect(body, url).not.toContain(SECRET);
        }
    });
});
