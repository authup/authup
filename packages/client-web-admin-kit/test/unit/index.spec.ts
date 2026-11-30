import { describe, expect, it } from 'vitest';

describe('index', () => {
    it('resolves', async () => {
        await expect(import('../../src/index.ts')).resolves.toBeDefined();
    });
});
