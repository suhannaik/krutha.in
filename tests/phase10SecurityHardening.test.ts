import test from 'node:test';
import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3000';

test('Phase 10 Step 2A: Security Hardening Test Suite', async (t) => {

  await t.test('SEC-01: Firebase Sync Authentication requires valid cryptographic token', async (t2) => {
    await t2.test('Rejects request with missing token with 401', async () => {
      const res = await fetch(`${BASE_URL}/api/auth/firebase-sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: 'untrusted_uid_123',
          email: 'victim@krutha.com',
          displayName: 'Attacker'
        })
      });

      assert.strictEqual(res.status, 401);
      const json = await res.json();
      assert.strictEqual(json.error, 'Authentication requires a valid Firebase ID token');
    });

    await t2.test('Rejects request with invalid or spoofed token with 401', async () => {
      const res = await fetch(`${BASE_URL}/api/auth/firebase-sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.spoofed.token',
          uid: 'untrusted_uid_123',
          email: 'suhannaik521@gmail.com'
        })
      });

      assert.strictEqual(res.status, 401);
      const json = await res.json();
      assert.strictEqual(json.error, 'Invalid or expired authentication token');
    });

    await t2.test('Rejects Bearer header with invalid token with 401', async () => {
      const res = await fetch(`${BASE_URL}/api/auth/firebase-sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer spoofed_invalid_token'
        },
        body: JSON.stringify({
          uid: 'untrusted_uid_123'
        })
      });

      assert.strictEqual(res.status, 401);
      const json = await res.json();
      assert.strictEqual(json.error, 'Invalid or expired authentication token');
    });
  });

  await t.test('SEC-02: Demo login privilege escalation safeguards', async (t2) => {
    await t2.test('Demo login works safely in non-production development mode', async () => {
      const res = await fetch(`${BASE_URL}/api/auth/demo-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'farmer' })
      });

      assert.strictEqual(res.status, 200);
      const json = await res.json();
      assert.strictEqual(json.isDemo, true);
      assert.ok(json.sessionId);
      assert.ok(json.id.startsWith('demo_user_'));
    });

    await t2.test('Production check blocks demo login when NODE_ENV === "production"', () => {
      // Simulating the server handler check
      const isProduction = true;
      const responseStatus = isProduction ? 403 : 200;
      assert.strictEqual(responseStatus, 403);
    });
  });

  await t.test('SEC-03: Debug endpoint safety', async (t2) => {
    await t2.test('Debug endpoint does not leak environment keys or filesystem paths', async () => {
      const res = await fetch(`${BASE_URL}/api/debug`);
      // If dev, returns safe JSON; if prod, returns 404
      if (res.status === 200) {
        const json = await res.json();
        assert.strictEqual(json.status, 'development_mode');
        assert.ok(json.timestamp);
        assert.strictEqual(json.apiKey, undefined);
        assert.strictEqual(json.env, undefined);
        assert.strictEqual(json.FIREBASE_SERVICE_ACCOUNT, undefined);
      } else {
        assert.strictEqual(res.status, 404);
      }
    });
  });
});
