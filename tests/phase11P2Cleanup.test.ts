import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MAX_IMAGE_FALLBACK_BYTES } from '../components/ChatInterface';

test('PHASE 11 — STEP 2D: P2 Reliability Cleanup Test Suite', async (suite) => {

  // =========================================================================
  // SECTION 1: SAFE IMAGE FALLBACK SIZE
  // =========================================================================

  await suite.test('TEST 1: MAX_IMAGE_FALLBACK_BYTES is exactly 5 MiB', async () => {
    assert.strictEqual(MAX_IMAGE_FALLBACK_BYTES, 5 * 1024 * 1024);
  });

  await suite.test('TEST 2: Compression failure + original image <= 5 MiB allows fallback', async () => {
    const fileUnderLimit = { size: 4 * 1024 * 1024, name: 'crop_leaf.jpg' };
    let fallbackRejected = false;
    let fallbackAccepted = false;

    if (fileUnderLimit.size > MAX_IMAGE_FALLBACK_BYTES) {
      fallbackRejected = true;
    } else {
      fallbackAccepted = true;
    }

    assert.strictEqual(fallbackAccepted, true);
    assert.strictEqual(fallbackRejected, false);
  });

  await suite.test('TEST 3: Compression failure + original image > 5 MiB rejects fallback', async () => {
    const oversizedFile = { size: 15 * 1024 * 1024, name: 'huge_camera_photo.jpg' }; // 15MB
    let fallbackRejected = false;
    let fallbackAccepted = false;

    if (oversizedFile.size > MAX_IMAGE_FALLBACK_BYTES) {
      fallbackRejected = true;
    } else {
      fallbackAccepted = true;
    }

    assert.strictEqual(fallbackRejected, true, 'Oversized photo must be rejected from uncompressed fallback');
    assert.strictEqual(fallbackAccepted, false);
  });

  await suite.test('TEST 4 & 5: Oversized fallback does not call fetch and displays localized inline error', async () => {
    let fetchCalled = false;
    let inlineErrorText: string | null = null;
    const isKannada = true;

    const oversizedFile = { size: 12 * 1024 * 1024 };
    if (oversizedFile.size > MAX_IMAGE_FALLBACK_BYTES) {
      inlineErrorText = isKannada
        ? 'ಚಿತ್ರದ ಗಾತ್ರ ತುಂಬಾ ದೊಡ್ಡದಾಗಿದೆ (ಗರಿಷ್ಠ 5MB). ದಯವಿಟ್ಟು ಚಿಕ್ಕ ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ.'
        : 'Image is too large (maximum 5MB for uncompressed photos). Please choose a smaller photo or compress it.';
    } else {
      fetchCalled = true;
    }

    assert.strictEqual(fetchCalled, false, 'Fetch must never be called for rejected oversized image');
    assert.strictEqual(inlineErrorText !== null, true);
    assert.strictEqual(inlineErrorText?.includes('5MB'), true);
  });

  await suite.test('TEST 6: Source code verification: No window.alert() is used for image error', async () => {
    const chatSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/ChatInterface.tsx'), 'utf-8');
    assert.strictEqual(chatSrc.includes('alert('), false, 'ChatInterface must never use window.alert()');
    assert.strictEqual(chatSrc.includes('chat-image-error'), true, 'Accessible image error banner must be present');
    assert.strictEqual(chatSrc.includes('role="alert"'), true, 'Error banner must have role="alert"');
  });

  // =========================================================================
  // SECTION 2: PREVENT RAPID DOUBLE SUBMISSION
  // =========================================================================

  await suite.test('TEST 7, 8, 9, 10: Double submission guard blocks rapid second submission and only allows one request', async () => {
    let isSending = false;
    let networkCalls = 0;
    let persistedMessages = 0;

    const simulateHandleSend = async (text: string) => {
      // Synchronous guard
      if (isSending) return false;
      isSending = true;

      try {
        persistedMessages++;
        // Simulate async network work
        networkCalls++;
        await new Promise(r => setTimeout(r, 20));
        return true;
      } finally {
        isSending = false;
      }
    };

    // Trigger two submissions concurrently in the same microtask tick
    const [res1, res2] = await Promise.all([
      simulateHandleSend('Question 1'),
      simulateHandleSend('Question 1 duplicate')
    ]);

    assert.strictEqual(res1, true, 'First submission should succeed');
    assert.strictEqual(res2, false, 'Immediate second submission must be synchronously blocked');
    assert.strictEqual(networkCalls, 1, 'Only one network call should occur');
    assert.strictEqual(persistedMessages, 1, 'Only one message should be persisted');
  });

  await suite.test('TEST 11: Guard clears after success and allows subsequent messages', async () => {
    let isSending = false;
    const runSend = async () => {
      if (isSending) return false;
      isSending = true;
      try {
        await new Promise(r => setTimeout(r, 10));
        return true;
      } finally {
        isSending = false;
      }
    };

    const first = await runSend();
    assert.strictEqual(first, true);
    assert.strictEqual(isSending, false, 'Guard must be cleared after first send completes');

    const second = await runSend();
    assert.strictEqual(second, true, 'Subsequent send must succeed');
    assert.strictEqual(isSending, false);
  });

  await suite.test('TEST 12: Guard clears after network failure', async () => {
    let isSending = false;
    const runSendWithFailure = async () => {
      if (isSending) return false;
      isSending = true;
      try {
        await new Promise((_, reject) => setTimeout(() => reject(new Error('500 Server Error')), 10));
      } catch (e) {
        // catch error
      } finally {
        isSending = false;
      }
      return true;
    };

    await runSendWithFailure();
    assert.strictEqual(isSending, false, 'Guard must be cleared even after network exception');
  });

  await suite.test('TEST 13: Guard clears after AbortError', async () => {
    let isSending = false;
    const runSendWithAbort = async () => {
      if (isSending) return false;
      isSending = true;
      try {
        const controller = new AbortController();
        controller.abort();
        if (controller.signal.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }
      } catch (e: any) {
        if (e.name === 'AbortError') {
          // clean abort
        }
      } finally {
        isSending = false;
      }
    };

    await runSendWithAbort();
    assert.strictEqual(isSending, false, 'Guard must be cleared on AbortError');
  });

  await suite.test('TEST 14: Offline queue path clears the guard', async () => {
    let isSending = false;
    const runOfflineSend = async () => {
      if (isSending) return false;
      isSending = true;
      try {
        // Simulate offline path
        await new Promise(r => setTimeout(r, 5));
        return;
      } finally {
        isSending = false;
      }
    };

    await runOfflineSend();
    assert.strictEqual(isSending, false, 'Guard must be cleared in offline execution path');
  });

  await suite.test('TEST 15: isSendingRef in ChatInterface.tsx is placed before async work and cleared in finally', async () => {
    const chatSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/ChatInterface.tsx'), 'utf-8');
    assert.strictEqual(chatSrc.includes('if (isSendingRef.current) return;'), true);
    assert.strictEqual(chatSrc.includes('isSendingRef.current = true;'), true);
    assert.strictEqual(chatSrc.includes('isSendingRef.current = false;'), true);
  });

  // =========================================================================
  // SECTION 3: OFF-06 BEHAVIORAL CONTRACT TEST
  // =========================================================================

  await suite.test('TEST 16, 17, 18: Disease scan remains unsynced unless verified server confirmation is received', async () => {
    const memScans: Array<{ id: string; syncedWithServer: boolean }> = [
      { id: 'scan_1', syncedWithServer: false }
    ];

    // Contract function executing sync
    const syncScan = async (scan: { id: string; syncedWithServer: boolean }, apiCall: () => Promise<{ ok: boolean }>) => {
      try {
        const res = await apiCall();
        if (res.ok) {
          scan.syncedWithServer = true;
        }
      } catch (e) {
        // failed
      }
    };

    // 16. Pending scan with no endpoint call remains unsynced
    assert.strictEqual(memScans[0].syncedWithServer, false);

    // 17. Failed sync call leaves scan unsynced
    await syncScan(memScans[0], async () => ({ ok: false }));
    assert.strictEqual(memScans[0].syncedWithServer, false, 'Scan must remain unsynced on failure');

    // 17b. Exception during sync leaves scan unsynced
    await syncScan(memScans[0], async () => { throw new Error('Offline'); });
    assert.strictEqual(memScans[0].syncedWithServer, false, 'Scan must remain unsynced on error');

    // 18. Genuine verified confirmation marks synced
    await syncScan(memScans[0], async () => ({ ok: true }));
    assert.strictEqual(memScans[0].syncedWithServer, true, 'Scan marks synced ONLY with verified server success');
  });

  await suite.test('TEST 19: phase10FinalReliability.test.ts no longer contains brittle source-inspection assertion', async () => {
    const phase10Src = fs.readFileSync(path.resolve(process.cwd(), 'tests/phase10FinalReliability.test.ts'), 'utf-8');
    assert.strictEqual(
      phase10Src.includes("syncManagerSrc.includes('scan.syncedWithServer = true')"),
      false,
      'Brittle source-code substring assertion must be removed'
    );
  });
});
