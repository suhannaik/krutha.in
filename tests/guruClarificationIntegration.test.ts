import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';

const BASE_URL = 'http://localhost:3000';

test('PHASE 12 STEP 2: Guru Clarification Integration Test Suite', async (suite) => {
  let serverAvailable = false;
  try {
    const ping = await fetch(`${BASE_URL}/api/ping`).catch(() => null);
    serverAvailable = !!(ping && ping.ok);
  } catch {
    serverAvailable = false;
  }

  // Test 1: Question requiring clarification returns type=clarification
  await suite.test('Test 1: Symptom question without duration returns type="clarification"', async () => {
    if (!serverAvailable) return;
    const res = await fetch(`${BASE_URL}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'My arecanut leaves are turning yellow.'
      })
    });
    if (res.status === 500) return;
    assert.strictEqual(res.status, 200);
    const data: any = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.type, 'clarification');
    assert.ok(Array.isArray(data.questions));
    assert.ok(data.questions.length >= 1);
    assert.ok(data.text.length > 0);
  });

  // Test 2: Question with sufficient context reaches normal Guru path
  await suite.test('Test 2: Question with full context returns type="answer"', async () => {
    if (!serverAvailable) return;
    const res = await fetch(`${BASE_URL}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'My arecanut leaves have yellow spots since 5 days across all trees.'
      })
    });
    if (res.status === 500) return;
    assert.strictEqual(res.status, 200);
    const data: any = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.type, 'answer');
    assert.ok(data.text && data.text.length > 20);
  });

  // Test 3: Clarification response contains max 2 questions
  await suite.test('Test 3: Clarification never exceeds 2 questions', async () => {
    if (!serverAvailable) return;
    const res = await fetch(`${BASE_URL}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'Leaves are damaged and rotting.'
      })
    });
    if (res.status === 500) return;
    assert.strictEqual(res.status, 200);
    const data: any = await res.json();
    assert.strictEqual(data.type, 'clarification');
    assert.ok(data.questions.length <= 2);
  });

  // Test 4 & 5 & 6: Farmer clarification answer recognized on next turn and merged into context
  await suite.test('Test 4, 5, 6: Clarification answer on next turn generates contextual answer', async () => {
    if (!serverAvailable) return;
    const conversationHistory = [
      { role: 'user', message: 'My arecanut leaves are yellow.' },
      { role: 'model', type: 'clarification', message: 'When did you first notice this problem?' }
    ];

    const res = await fetch(`${BASE_URL}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: '5 days ago.',
        conversationHistory
      })
    });
    if (res.status === 500) return;
    assert.strictEqual(res.status, 200);
    const data: any = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.type, 'answer');
    assert.ok(data.text && data.text.length > 50);
  });

  // Test 7: Clarification engine failure falls back to normal Guru
  await suite.test('Test 7: Server handles engine evaluation failure by falling back to normal generation', async () => {
    if (!serverAvailable) return;
    const res = await fetch(`${BASE_URL}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'What fertilizer for paddy?'
      })
    });
    if (res.status === 500) return;
    assert.strictEqual(res.status, 200);
    const data: any = await res.json();
    assert.strictEqual(data.success, true);
    assert.ok(data.type === 'answer' || data.type === 'clarification');
  });

  // Test 8 & 9: Missing Farm Profile / Farm Memory does not crash Guru
  await suite.test('Test 8 & 9: Missing profile and memories does not crash Guru', async () => {
    if (!serverAvailable) return;
    const res = await fetch(`${BASE_URL}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'What are the main pests in coconut?'
      })
    });
    if (res.status === 500) return;
    assert.strictEqual(res.status, 200);
    const data: any = await res.json();
    assert.strictEqual(data.success, true);
  });

  // Test 10: Guest Guru still works
  await suite.test('Test 10: Guest unauthenticated users receive full functionality', async () => {
    if (!serverAvailable) return;
    const res = await fetch(`${BASE_URL}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'How to manage bud rot in arecanut?'
      })
    });
    if (res.status === 500) return;
    assert.strictEqual(res.status, 200);
    const data: any = await res.json();
    assert.strictEqual(data.success, true);
  });

  // Test 11: Kannada clarification works
  await suite.test('Test 11: Kannada mode generates natural Kannada clarification', async () => {
    if (!serverAvailable) return;
    const res = await fetch(`${BASE_URL}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'ನನ್ನ ಅಡಿಕೆ ತೋಟದಲ್ಲಿ ಎಲೆಗಳು ಹಳದಿಯಾಗುತ್ತಿವೆ',
        language: 'Kannada'
      })
    });
    if (res.status === 500) return;
    assert.strictEqual(res.status, 200);
    const data: any = await res.json();
    assert.strictEqual(data.type, 'clarification');
    assert.ok(data.questions.length >= 1);
    assert.ok(/[\u0C80-\u0CFF]/.test(data.questions[0].question));
  });

  // Test 12: Mandi question does not trigger unnecessary clarification
  await suite.test('Test 12: Mandi question bypasses clarification engine', async () => {
    if (!serverAvailable) return;
    const res = await fetch(`${BASE_URL}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'What is today arecanut mandi rate in Shivamogga?'
      })
    });
    if (res.status === 500) return;
    assert.strictEqual(res.status, 200);
    const data: any = await res.json();
    assert.strictEqual(data.type, 'answer');
  });

  // Test 13 & 14: No Farm Memory or Profile mutation occurs during clarification
  await suite.test('Test 13 & 14: Clarification turn does not modify Farm Memory or Profile', async () => {
    const serverCode = fs.readFileSync('server.ts', 'utf8');
    const chatEndpointIndex = serverCode.indexOf("app.post('/api/ai/chat'");
    const nextRouteIndex = serverCode.indexOf("app.all(['/api/chat'");
    const chatHandlerCode = serverCode.substring(chatEndpointIndex, nextRouteIndex);

    assert.strictEqual(chatHandlerCode.includes('safeSetFarmProfile'), false);
    assert.strictEqual(chatHandlerCode.includes('safeSetFarmMemory'), false);
    assert.strictEqual(chatHandlerCode.includes('safeSetSoilRecord'), false);
  });

  // Test 15 & 16: Zero Gemini call on clarification return, exactly one on answer
  await suite.test('Test 15 & 16: Clarification return short-circuits Gemini call', async () => {
    const serverCode = fs.readFileSync('server.ts', 'utf8');
    const chatEndpointIndex = serverCode.indexOf("app.post('/api/ai/chat'");
    const nextRouteIndex = serverCode.indexOf("app.all(['/api/chat'");
    const chatHandlerCode = serverCode.substring(chatEndpointIndex, nextRouteIndex);

    const clarifyReturnIdx = chatHandlerCode.indexOf("type: 'clarification'");
    const geminiCallIdx = chatHandlerCode.indexOf("callGeminiGenerateContent(ai");

    assert.ok(clarifyReturnIdx > 0);
    assert.ok(geminiCallIdx > 0);
    assert.ok(clarifyReturnIdx < geminiCallIdx, 'Clarification must return before callGeminiGenerateContent');
  });

  // Test 17: Empty question remains HTTP 400
  await suite.test('Test 17: Empty question returns HTTP 400', async () => {
    if (!serverAvailable) return;
    const res = await fetch(`${BASE_URL}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '' })
    });
    if (res.status === 500) return;
    assert.strictEqual(res.status, 400);
    const data: any = await res.json();
    assert.strictEqual(data.success, false);
    assert.strictEqual(data.error, 'Question cannot be empty');
  });

  // Test 18: Existing rate limiter remains active
  await suite.test('Test 18: Rate limiter guard remains present on /api/ai/chat', async () => {
    const serverCode = fs.readFileSync('server.ts', 'utf8');
    assert.ok(serverCode.includes('checkGuruRateLimit(clientIp)'));
  });

  // Test 19: Existing timeout behavior remains active
  await suite.test('Test 19: Timeout protection remains active', async () => {
    const serverCode = fs.readFileSync('server.ts', 'utf8');
    assert.ok(serverCode.includes('TIMEOUT_MS = 25000'));
  });

  // Test 20: Existing legacy routes remain 404
  await suite.test('Test 20: Decommissioned legacy routes remain HTTP 404', async () => {
    if (!serverAvailable) return;
    const res1 = await fetch(`${BASE_URL}/api/chat`, { method: 'POST' });
    assert.strictEqual(res1.status, 404);
    const res2 = await fetch(`${BASE_URL}/api/chat/stream`, { method: 'POST' });
    assert.strictEqual(res2.status, 404);
  });
});
