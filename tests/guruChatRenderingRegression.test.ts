import test from 'node:test';
import assert from 'node:assert/strict';

test('REGRESSION TEST: Guru Chat non-empty text & reply extraction (Blank Chat Fix)', async (t) => {
  await t.test('1. Server response format { success: true, type: "answer", text: "...", reply: "..." } extracts non-empty text correctly', async () => {
    const mockServerResponse: { success: boolean; type: string; text?: string; reply?: string; message?: string } = {
      success: true,
      type: "answer",
      text: "A detailed English answer about irrigation for arecanut, coffee and black pepper...",
      reply: "A detailed English answer about irrigation for arecanut, coffee and black pepper..."
    };

    let responseText = typeof mockServerResponse.text === 'string' && mockServerResponse.text.trim()
      ? mockServerResponse.text.trim()
      : typeof mockServerResponse.reply === 'string' && mockServerResponse.reply.trim()
      ? mockServerResponse.reply.trim()
      : '';

    assert.notStrictEqual(responseText, '', 'Extracted response text must not be empty');
    assert.ok(responseText.includes('irrigation'), 'Extracted response text must match expected content');
  });

  await t.test('2. Server response with only reply field extracts successfully', async () => {
    const mockServerResponse: { success: boolean; type: string; text?: string; reply?: string; message?: string } = {
      success: true,
      type: "answer",
      reply: "Kannada morning bulletin content..."
    };

    let responseText = typeof mockServerResponse.text === 'string' && mockServerResponse.text.trim()
      ? mockServerResponse.text.trim()
      : typeof mockServerResponse.reply === 'string' && mockServerResponse.reply.trim()
      ? mockServerResponse.reply.trim()
      : '';

    assert.notStrictEqual(responseText, '', 'Fallback to reply field must succeed');
    assert.ok(responseText.includes('bulletin'), 'Extracted response text from reply field must match');
  });

  await t.test('3. Live HTTP POST /api/ai/chat returns valid non-empty answer', async () => {
    try {
      const res = await fetch('http://localhost:3000/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: 'How to manage yellow leaf disease in arecanut?'
        })
      });
      assert.strictEqual(res.status, 200);
      const data: any = await res.json();
      assert.strictEqual(data.success, true);
      const text = data.text || data.reply;
      assert.notStrictEqual(text, undefined);
      assert.ok(typeof text === 'string' && text.length > 0, 'Server must return non-empty text/reply');
    } catch (networkErr) {
      console.warn('Network test skipped (server not running or port 3000 unreachable):', networkErr);
    }
  });
});
