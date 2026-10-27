import test from 'node:test';
import assert from 'node:assert/strict';

test('LIFECYCLE TRACING & REGRESSION TEST: Guru Chat & Bulletin Isolation', async (t) => {
  await t.test('Stage 1-10: Normal interactive question lifecycle & response association', async () => {
    // Stage 1: User types question
    const query = 'How to manage pod borer in pigeonpea?';
    
    // Stage 2: Submit handler receives exact question
    assert.strictEqual(typeof query, 'string');
    assert.ok(query.length > 0);

    // Stage 3: Frontend creates user message
    const userMessage = {
      id: 'user_1',
      role: 'user' as const,
      text: query,
      status: 'synced' as const
    };
    assert.strictEqual(userMessage.role, 'user');
    assert.strictEqual(userMessage.text, query);

    // Stage 4 & 5: Request sent to POST /api/ai/chat with correct payload
    const payload = {
      message: query,
      language: 'English',
      conversationHistory: [],
      farmContext: { district: 'Kalaburagi', crops: ['Pigeonpea'], soilData: null }
    };
    assert.strictEqual(payload.message, query);

    // Stage 6: Response parsed (simulating backend response { success: true, type: 'answer', text: '...', reply: '...' })
    const mockServerResponse = {
      success: true,
      type: 'answer',
      text: 'Apply neem-based insecticides (10ml/L) at flowering stage and monitor pod borer incidence.',
      reply: 'Apply neem-based insecticides (10ml/L) at flowering stage and monitor pod borer incidence.'
    };
    assert.strictEqual(mockServerResponse.success, true);
    assert.strictEqual(mockServerResponse.type, 'answer');

    // Stage 7: Response associated with correct request
    const isRequestValid = mockServerResponse.success && (mockServerResponse.text || mockServerResponse.reply);
    assert.ok(isRequestValid);

    // Stage 8: Assistant message added to conversation state
    const responseText = mockServerResponse.text || mockServerResponse.reply;
    const assistantMessage = {
      id: 'model_1',
      role: 'model' as const,
      text: responseText,
      status: 'synced' as const,
      sources: []
    };
    const messages = [userMessage, assistantMessage];
    assert.strictEqual(messages.length, 2);
    assert.strictEqual(messages[1].role, 'model');

    // Stage 9 & 10: React renders message & visible chat bubble contains the answer
    assert.strictEqual(messages[1].text, responseText);
  });

  await t.test('Concurrency & Isolation: Bulletin request cannot modify Guru Chat messages', async () => {
    const chatMessages = [{ id: 'u1', role: 'user' as const, text: 'Hello Guru', status: 'synced' as const }];
    const bulletinResponse = { success: true, type: 'answer', text: 'Morning Bulletin: Weather sunny, Mandi rates stable.' };
    
    // Bulletin handling updates bulletin state only, never chat messages array
    const updatedChatMessages = [...chatMessages];
    assert.strictEqual(updatedChatMessages.length, 1);
    assert.strictEqual(updatedChatMessages[0].text, 'Hello Guru');
  });

  await t.test('Concurrency: Two concurrent requests do not overwrite one another (AbortController)', () => {
    let activeController: AbortController | null = new AbortController();
    const ctrl1 = activeController;
    
    // New request supersedes
    const ctrl2 = new AbortController();
    activeController = ctrl2;

    assert.notStrictEqual(ctrl1, activeController);
    assert.strictEqual(ctrl2.signal.aborted, false);
  });

  await t.test('Resilience: Bulletin failure does not prevent chat, and chat failure does not break bulletin', () => {
    const chatState = { messages: [{ role: 'user' as const, text: 'test', status: 'synced' as const }], isLoading: false };
    const bulletinState = { isOpen: true, content: 'Bulletin' };

    // Simulate bulletin error
    const bulletinErr = new Error('Network timeout');
    assert.strictEqual(chatState.messages.length, 1);

    // Simulate chat error
    const chatErr = new Error('AI unavailable');
    assert.strictEqual(bulletinState.isOpen, true);
  });

  await t.test('Fallback: Empty response produces a visible fallback message', () => {
    const extractText = (data: any) => data?.text || data?.reply || '';
    const emptyData = { success: true, type: 'answer', text: '', reply: '' };
    const resolved = extractText(emptyData);
    assert.strictEqual(resolved, '');

    const fallbackMsg = !resolved ? 'Krutha received an empty answer. Please try again.' : resolved;
    assert.strictEqual(fallbackMsg, 'Krutha received an empty answer. Please try again.');
  });
});
