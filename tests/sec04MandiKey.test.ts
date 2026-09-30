import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fetchVerifiedMandiRates } from '../services/mandiService';

test('SEC-04: Remove hardcoded DATA.GOV API key fallback test suite', async (t) => {
  await t.test('1. services/mandiService.ts does not contain hardcoded Data.gov API keys', () => {
    const fileContent = fs.readFileSync(path.resolve(process.cwd(), 'services/mandiService.ts'), 'utf-8');
    const oldHardcodedKey = '579b464db66ec23bdd000001daaef7bdf6f0440272455ec815b69782';
    assert.strictEqual(fileContent.includes(oldHardcodedKey), false, 'Hardcoded key must not exist in services/mandiService.ts');
    assert.strictEqual(/DATA_GOV_API_KEY\s*\|\|\s*['"][a-zA-Z0-9]{10,}['"]/.test(fileContent), false, 'No fallback string literal for DATA_GOV_API_KEY');
  });

  await t.test('2. Missing DATA_GOV_API_KEY safely returns UPSTREAM_UNAVAILABLE without crashing or fabricating', async () => {
    const originalKey = process.env.DATA_GOV_API_KEY;
    delete process.env.DATA_GOV_API_KEY;

    try {
      const uniqueCommodity = `TestCrop_${Date.now()}`;
      const res = await fetchVerifiedMandiRates({
        params: { commodity: uniqueCommodity, state: 'Karnataka' },
        clientIp: '127.0.0.99'
      });
      assert.strictEqual(res.success, false);
      assert.strictEqual(res.errorCode, 'UPSTREAM_UNAVAILABLE');
      assert.strictEqual(res.error, 'Market data is currently unavailable. Please try again in a few minutes.');
      assert.strictEqual((res as any).rates, undefined);
    } finally {
      if (originalKey !== undefined) {
        process.env.DATA_GOV_API_KEY = originalKey;
      }
    }
  });
});
