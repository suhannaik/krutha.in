import test from 'node:test';
import assert from 'node:assert/strict';
import { extractApiResponseText } from '../components/ChatInterface';

test('LIFECYCLE TRACING & EXTRACT API RESPONSE TEXT UNIT TESTS', async (t) => {
  await t.test('extractApiResponseText handles text-only response', () => {
    const data = { text: 'Hello text answer' };
    assert.strictEqual(extractApiResponseText(data), 'Hello text answer');
  });

  await t.test('extractApiResponseText handles reply-only response', () => {
    const data = { reply: 'Hello reply answer' };
    assert.strictEqual(extractApiResponseText(data), 'Hello reply answer');
  });

  await t.test('extractApiResponseText handles message-only response', () => {
    const data = { message: 'Hello message answer' };
    assert.strictEqual(extractApiResponseText(data), 'Hello message answer');
  });

  await t.test('extractApiResponseText handles response-only response', () => {
    const data = { response: 'Hello response answer' };
    assert.strictEqual(extractApiResponseText(data), 'Hello response answer');
  });

  await t.test('extractApiResponseText handles priority ordering (text > reply > message > response)', () => {
    const data = { text: 'Primary Text', reply: 'Fallback Reply' };
    assert.strictEqual(extractApiResponseText(data), 'Primary Text');
  });

  await t.test('extractApiResponseText handles empty responses', () => {
    const data = { success: true, text: '', reply: '' };
    assert.strictEqual(extractApiResponseText(data), '');
  });

  await t.test('extractApiResponseText handles null, undefined, or non-object payloads safely', () => {
    assert.strictEqual(extractApiResponseText(null), '');
    assert.strictEqual(extractApiResponseText(undefined), '');
    assert.strictEqual(extractApiResponseText('string-payload' as any), '');
  });

  await t.test('Stage 1-10: Normal interactive question lifecycle & response association', async () => {
    const query = 'How to manage pod borer in pigeonpea?';
    assert.strictEqual(typeof query, 'string');
    assert.ok(query.length > 0);

    const userMessage = {
      id: 'user_1',
      role: 'user' as const,
      text: query,
      status: 'synced' as const
    };
    assert.strictEqual(userMessage.role, 'user');
    assert.strictEqual(userMessage.text, query);

    const mockServerResponse = {
      success: true,
      type: 'answer',
      text: 'Apply neem-based insecticides (10ml/L) at flowering stage and monitor pod borer incidence.',
      reply: 'Apply neem-based insecticides (10ml/L) at flowering stage and monitor pod borer incidence.'
    };
    
    const responseText = extractApiResponseText(mockServerResponse);
    assert.notStrictEqual(responseText, '');
    assert.ok(responseText.includes('neem-based'));
  });
});
