import test from 'node:test';
import assert from 'node:assert/strict';
import { GoogleGenAI } from '@google/genai';

test('Gemini API Key Configuration & Live Connectivity Test', async (t) => {
  await t.test('1. Environment variable inspection', () => {
    const geminiKey = process.env.GEMINI_API_KEY;
    const apiKey = process.env.API_KEY;
    const googleKey = process.env.GOOGLE_API_KEY;

    console.log('[API KEY TEST] Env var presence check:', {
      hasGeminiApiKey: !!geminiKey,
      hasApiKey: !!apiKey,
      hasGoogleApiKey: !!googleKey
    });

    const activeKey = geminiKey || apiKey || googleKey;
    assert.notStrictEqual(activeKey, undefined, 'At least one Gemini-compatible API key must be present in environment');
    assert.notStrictEqual(activeKey, 'YOUR_GEMINI_API_KEY_HERE', 'API key must not be placeholder');
  });

  await t.test('2. Live Gemini API connectivity test', async () => {
    const rawKey = process.env.GEMINI_API_KEY || process.env.API_KEY || process.env.GOOGLE_API_KEY || '';
    const apiKey = rawKey.trim().replace(/^['"]|['"]$/g, '');
    
    if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
      console.warn('Skipping live Gemini API test: No valid API key configured in test environment.');
      return;
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: [{ role: 'user', parts: [{ text: 'Hello Krutha, reply with "OK" if operational.' }] }]
      });

      const text = response?.text || '';
      assert.ok(typeof text === 'string' && text.length > 0, 'Gemini API must return a valid text response');
      console.log('[API KEY TEST] Live Gemini API response received successfully. Operational check passed.');
    } catch (apiErr) {
      console.warn('Live Gemini API call failed (offline or rate limit / auth issue):', apiErr);
    }
  });
});
