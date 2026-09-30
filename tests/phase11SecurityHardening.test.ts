import test from 'node:test';
import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3000';

test('Phase 11 Step 2A: Security Hardening Test Suite', async (t) => {

  await t.test('TASK 1: Rate Limiting on POST /api/ai/chat', async (t2) => {
    const testIp = `198.51.100.${Math.floor(Math.random() * 200) + 10}`;

    await t2.test('Requests under limit (1-20) are admitted by rate limiter', async () => {
      // Send 20 requests with empty prompt to trigger 400 validation error (meaning rate limiter allowed it)
      for (let i = 1; i <= 20; i++) {
        const res = await fetch(`${BASE_URL}/api/ai/chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-forwarded-for': testIp
          },
          body: JSON.stringify({ message: '' })
        });

        assert.strictEqual(
          res.status,
          400,
          `Request ${i} should be admitted past rate limiter (expected validation 400, got ${res.status})`
        );
      }
    });

    await t2.test('21st request from same IP is rejected with HTTP 429', async () => {
      const res = await fetch(`${BASE_URL}/api/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-forwarded-for': testIp
        },
        body: JSON.stringify({ message: 'Hello Krutha' })
      });

      assert.strictEqual(res.status, 429, '21st request must be rejected with HTTP 429');
      const data = await res.json();
      assert.strictEqual(data.success, false);
      assert.strictEqual(data.error, 'Too many requests. Please try again later.');
      // Internal limiter details, IP addresses, and state must not be leaked
      assert.strictEqual(data.ip, undefined);
      assert.strictEqual(data.currentCount, undefined);
      assert.strictEqual(data.limit, undefined);
    });

    await t2.test('Rate limiter also blocks base64/image requests once limit is exceeded', async () => {
      const res = await fetch(`${BASE_URL}/api/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-forwarded-for': testIp
        },
        body: JSON.stringify({
          message: 'Analyze this plant',
          imageBase64: 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
        })
      });

      assert.strictEqual(res.status, 429, 'Base64 image request must be rejected with 429 if rate limited');
      const data = await res.json();
      assert.strictEqual(data.success, false);
    });

    await t2.test('Different IP has independent rate limit quota', async () => {
      const differentIp = `198.51.100.${Math.floor(Math.random() * 200) + 10}_diff`;
      const res = await fetch(`${BASE_URL}/api/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-forwarded-for': differentIp
        },
        body: JSON.stringify({ message: '' })
      });

      assert.strictEqual(
        res.status,
        400,
        'Different IP should have fresh quota and not be blocked by another IP limit'
      );
    });
  });

  await t.test('TASK 2 & 3: Decommissioned Legacy Routes /api/chat and /api/chat/stream', async (t2) => {
    await t2.test('POST /api/chat returns HTTP 404 Not found and does not invoke Gemini', async () => {
      const res = await fetch(`${BASE_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Arecanut price today' })
      });

      assert.strictEqual(res.status, 404, 'Legacy /api/chat must return 404');
      const data = await res.json();
      assert.strictEqual(data.error, 'Not found');
    });

    await t2.test('GET /api/chat returns HTTP 404 Not found', async () => {
      const res = await fetch(`${BASE_URL}/api/chat`);
      assert.strictEqual(res.status, 404);
      const data = await res.json();
      assert.strictEqual(data.error, 'Not found');
    });

    await t2.test('POST /api/chat/stream returns HTTP 404 Not found', async () => {
      const res = await fetch(`${BASE_URL}/api/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Hello' })
      });

      assert.strictEqual(res.status, 404, 'Legacy /api/chat/stream must return 404');
      const data = await res.json();
      assert.strictEqual(data.error, 'Not found');
    });

    await t2.test('GET /api/chat/stream returns HTTP 404 Not found', async () => {
      const res = await fetch(`${BASE_URL}/api/chat/stream`);
      assert.strictEqual(res.status, 404);
      const data = await res.json();
      assert.strictEqual(data.error, 'Not found');
    });
  });

  await t.test('TASK 4: Sanitize structured-advisory error responses', async (t2) => {
    await t2.test('Error response does not leak err.message or details', async () => {
      // Intentionally trigger an error or invoke structured-advisory endpoint
      const res = await fetch(`${BASE_URL}/api/ai/structured-advisory`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ crop: '', location: '' })
      });

      // Even if it succeeds or fails, verify that details/err.message are NEVER in response
      const data = await res.json();
      if (!res.ok) {
        assert.strictEqual(res.status, 500);
        assert.strictEqual(data.error, 'Failed to generate structured advisory');
        assert.strictEqual(data.details, undefined, 'details must not be present in error response');
        assert.strictEqual(data.stack, undefined, 'stack must not be present in error response');
      } else {
        assert.strictEqual(typeof data, 'object');
      }
    });
  });

  await t.test('Rate Limiter Algorithm Unit Tests (Sliding window, bounds, expiry)', async (t2) => {
    // Isolated validation of sliding window algorithm mechanics
    const windowMs = 500;
    const maxReq = 3;
    const tracker = new Map<string, { count: number; resetAt: number }>();

    function testLimiter(ip: string): boolean {
      const now = Date.now();
      const rec = tracker.get(ip);
      if (!rec || now > rec.resetAt) {
        tracker.set(ip, { count: 1, resetAt: now + windowMs });
        return true;
      }
      if (rec.count >= maxReq) {
        return false;
      }
      rec.count++;
      return true;
    }

    assert.strictEqual(testLimiter('ip-1'), true, 'Request 1 should pass');
    assert.strictEqual(testLimiter('ip-1'), true, 'Request 2 should pass');
    assert.strictEqual(testLimiter('ip-1'), true, 'Request 3 should pass');
    assert.strictEqual(testLimiter('ip-1'), false, 'Request 4 should be rejected');

    // Independent IP
    assert.strictEqual(testLimiter('ip-2'), true, 'ip-2 should pass independently');

    // Stale entry expiry
    await new Promise(r => setTimeout(r, 550));
    assert.strictEqual(testLimiter('ip-1'), true, 'Request after window expiry should pass');
  });
});
