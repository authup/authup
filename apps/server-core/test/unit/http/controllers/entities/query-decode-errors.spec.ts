/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { ErrorCode } from '@authup/errors';
import { httpRequest } from '../../../../utils/index.ts';
import { createTestApplication } from '../../../../app/index.ts';

// A rapiq decode failure is client input, not a server fault: the wire
// query is request-controlled, so a ParseError must surface as 400
// (sanitizeError maps rapiq ParseError/CodecError → BAD_REQUEST). The
// expression dialect throws on disallowed keys by design, and since
// rapiq 2.0.0-beta.20 a pagination key carrying a prototype segment
// throws instead of being silently ignored.
describe('src/http/controllers/entities (query decode errors)', () => {
    const suite = createTestApplication();

    const basic = `Basic ${Buffer.from('admin:start123').toBase64()}`;

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('should answer 400 for a disallowed key in the expression dialect', async () => {
        const response = await httpRequest(suite, 'GET', "/roles?codec=url-expression&filter=eq(secret,'x')", { headers: { Authorization: basic } });

        expect(response.status).toEqual(400);

        const body = await response.json();

        expect(body.code).toEqual(ErrorCode.BAD_REQUEST);

        // control: same dialect and request shape, an ALLOWED key. Without
        // this the 400 above could come from the dialect stamp or the shape
        // rather than from `secret` being off the allow-list.
        const allowed = await httpRequest(suite, 'GET', "/roles?codec=url-expression&filter=eq(name,'admin')", { headers: { Authorization: basic } });

        expect(allowed.status).toEqual(200);
    });

    it('should answer 400 for a pagination key with a prototype segment', async () => {
        const response = await httpRequest(suite, 'GET', '/roles?page[prototype][limit]=10', { headers: { Authorization: basic } });

        expect(response.status).toEqual(400);

        const body = await response.json();

        expect(body.code).toEqual(ErrorCode.BAD_REQUEST);
    });

    // #3647: a non-uuid value on a uuid column answers the same on every
    // dialect. The declared field type refuses it at decode and the leaf
    // fails closed (tada5hi/rapiq#1118): the read matches nothing instead of
    // dropping the filter.
    it('should match nothing for a non-uuid value on a uuid column', async () => {
        // control: the unfiltered read has rows, so an empty answer means the filter held
        const all = await httpRequest(suite, 'GET', '/roles', { headers: { Authorization: basic } });

        expect((await all.json()).data.length).toBeGreaterThan(0);

        const read = await httpRequest(suite, 'GET', '/roles?filter[realmId]=not-a-uuid', { headers: { Authorization: basic } });

        expect(read.status).toEqual(200);
        expect((await read.json()).data).toEqual([]);

        const revoke = await httpRequest(suite, 'DELETE', '/sessions?filter[id]=not-a-uuid', { headers: { Authorization: basic } });

        expect(revoke.status).toEqual(400);
        expect((await revoke.json()).code).toEqual(ErrorCode.BAD_REQUEST);
    });

    // Every schema declares `filters.arrays: []`, so an array operator on a
    // scalar column is refused at decode time; undeclared, `size` reached
    // adapter-sql, which cannot render it, and answered 500.
    it('should answer 400 for an array operator on a scalar column', async () => {
        const response = await httpRequest(suite, 'GET', "/roles?codec=url-expression&filter=size(name,'3')", { headers: { Authorization: basic } });

        expect(response.status).toEqual(400);
        expect((await response.json()).code).toEqual(ErrorCode.BAD_REQUEST);
    });

    it('should keep serving a well-formed query', async () => {
        const response = await httpRequest(suite, 'GET', '/roles?page[limit]=10&sort=-createdAt', { headers: { Authorization: basic } });

        expect(response.status).toEqual(200);
    });
});
